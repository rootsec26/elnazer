/**
 * CDN Signed URL Generator
 * Generates secure URLs valid for 30 seconds, IP-bound
 * Protects video content from unauthorized sharing
 * 
 * Deploy: supabase functions deploy signed-url-generator
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { createHash, randomBytes } from 'https://deno.land/std@0.168.0/crypto/mod.ts';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';

// Initialize Supabase
const supabase = createClient(
  Deno.env.get('SUPABASE_URL') || '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
);

// Configuration
const URL_EXPIRY_SECONDS = 30;
const MAX_URLS_PER_MINUTE = 60;

interface SignedURLRequest {
  contentType: 'video' | 'file' | 'pdf';
  contentId: string;
  userId: string;
  userIP: string;
  filePath?: string;
  quality?: '1080p' | '720p' | '480p' | '360p';
}

interface SignedURLResponse {
  url: string;
  expiresAt: number;
  expiresIn: number;
  token: string;
}

/**
 * Rate limit check
 */
async function checkRateLimit(userId: string, ip: string): Promise<boolean> {
  const key = `signedurl:${userId}:${Math.floor(Date.now() / 60000)}`;
  
  // Get current count
  const { data: count } = await supabase
    .rpc('increment_rate_limit', { p_key: key, p_max: MAX_URLS_PER_MINUTE });
  
  return count <= MAX_URLS_PER_MINUTE;
}

/**
 * Verify user has access to content
 */
async function verifyContentAccess(
  contentType: string,
  contentId: string,
  userId: string
): Promise<boolean> {
  // Check enrollment
  const { data: enrollment } = await supabase
    .from('enrollments')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'approved')
    .single();
  
  if (!enrollment) {
    return false;
  }
  
  // Check access codes if required
  const { data: accessSetting } = await supabase
    .from('content_access_settings')
    .select('requires_code')
    .eq('content_type', contentType)
    .eq('content_id', contentId)
    .single();
  
  if (accessSetting?.requires_code) {
    // Verify user has a valid access code
    const { data: code } = await supabase
      .from('access_codes')
      .select('id')
      .eq('content_type', contentType)
      .eq('content_id', contentId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .gt('expires_at', new Date().toISOString())
      .single();
    
    if (!code) {
      return false;
    }
  }
  
  return true;
}

/**
 * Generate secure signed URL
 */
async function generateSignedURL(
  request: SignedURLRequest
): Promise<SignedURLResponse> {
  const expiryTimestamp = Math.floor(Date.now() / 1000) + URL_EXPIRY_SECONDS;
  
  // Create unique token
  const tokenData = new TextEncoder().encode(
    `${request.contentId}:${request.userId}:${request.userIP}:${expiryTimestamp}:${randomBytes(16)}`
  );
  const tokenBuffer = await crypto.subtle.digest('SHA-256', tokenData);
  const token = Array.from(new Uint8Array(tokenBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .substring(0, 32);
  
  // Store token in database with metadata
  await supabase.from('signed_url_tokens').insert({
    token,
    content_type: request.contentType,
    content_id: request.contentId,
    user_id: request.userId,
    ip_address: request.userIP,
    expires_at: new Date(expiryTimestamp * 1000).toISOString(),
    used: false,
  });
  
  // Determine storage path
  let storagePath: string;
  let bucket: string;
  
  switch (request.contentType) {
    case 'video':
      bucket = 'videos';
      storagePath = request.filePath || `${request.contentId}/${request.quality || '720p'}.mp4`;
      break;
    case 'file':
      bucket = 'files';
      storagePath = request.filePath || `${request.contentId}`;
      break;
    case 'pdf':
      bucket = 'pdfs';
      storagePath = request.filePath || `${request.contentId}.pdf`;
      break;
    default:
      throw new Error('Invalid content type');
  }
  
  // Get signed URL from Supabase Storage (30 seconds)
  const { data: urlData, error } = await supabase
    .storage
    .from(bucket)
    .createSignedUrl(storagePath, URL_EXPIRY_SECONDS, {
      transform: {
        width: request.quality === '1080p' ? 1920 : 
               request.quality === '720p' ? 1280 : 
               request.quality === '480p' ? 854 : 640,
      }
    });
  
  if (error || !urlData) {
    throw new Error(`Failed to generate signed URL: ${error?.message || 'Unknown error'}`);
  }
  
  // Log the access
  await supabase.from('video_access_logs').insert({
    user_id: request.userId,
    content_type: request.contentType,
    content_id: request.contentId,
    ip_address: request.userIP,
    token,
    quality: request.quality,
    accessed_at: new Date().toISOString(),
  });
  
  return {
    url: urlData.signedUrl,
    expiresAt: expiryTimestamp,
    expiresIn: URL_EXPIRY_SECONDS,
    token,
  };
}

/**
 * Verify signed URL on access
 */
async function verifySignedURL(
  token: string,
  requestIP: string
): Promise<{ valid: boolean; reason?: string }> {
  const { data, error } = await supabase
    .from('signed_url_tokens')
    .select('*')
    .eq('token', token)
    .single();
  
  if (error || !data) {
    return { valid: false, reason: 'Invalid token' };
  }
  
  // Check expiry
  if (new Date(data.expires_at) < new Date()) {
    return { valid: false, reason: 'Token expired' };
  }
  
  // Check IP binding (critical security check)
  if (data.ip_address !== requestIP) {
    // Log suspicious access attempt
    await supabase.from('security_threats').insert({
      threat_type: 'SIGNED_URL_IP_MISMATCH',
      ip_address: requestIP,
      expected_ip: data.ip_address,
      token,
      timestamp: new Date().toISOString(),
    });
    
    return { valid: false, reason: 'IP mismatch - potential unauthorized sharing' };
  }
  
  // Mark as used (one-time use)
  await supabase
    .from('signed_url_tokens')
    .update({ used: true, used_at: new Date().toISOString() })
    .eq('token', token);
  
  return { valid: true };
}

/**
 * Main handler
 */
serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) {
    return corsResponse;
  }
  
  try {
    const url = new URL(req.url);
    const path = url.pathname;
    
    // Route: POST /generate - Generate new signed URL
    if (path.endsWith('/generate') && req.method === 'POST') {
      // SECURITY: Validate Bearer token and extract authenticated user ID
      const authHeader = req.headers.get('Authorization')
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return new Response(
          JSON.stringify({ error: 'Missing or invalid Authorization header' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const token = authHeader.substring(7)
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)

      if (authError || !user) {
        return new Response(
          JSON.stringify({ error: 'Invalid or expired token' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const body = await req.json()
      
      // Validate required fields
      if (!body.contentId || !body.userIP) {
        return new Response(
          JSON.stringify({ error: 'Missing required fields: contentId, userIP' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      // SECURITY: Override client-provided userId with authenticated user ID
      const authenticatedUserId = user.id

      const request: SignedURLRequest = {
        contentType: body.contentType || 'video',
        contentId: body.contentId,
        userId: authenticatedUserId,
        userIP: body.userIP,
        filePath: body.filePath,
        quality: body.quality,
      }
      
      // Rate limit check
      const allowed = await checkRateLimit(request.userId, request.userIP);
      if (!allowed) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded - max 60 URLs per minute' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Verify content access
      const hasAccess = await verifyContentAccess(
        request.contentType,
        request.contentId,
        request.userId
      );
      
      if (!hasAccess) {
        return new Response(
          JSON.stringify({ error: 'Access denied - enrollment or access code required' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Generate signed URL
      const result = await generateSignedURL(request);
      
      return new Response(
        JSON.stringify(result),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Route: POST /verify - Verify signed URL token
    if (path.endsWith('/verify') && req.method === 'POST') {
      const body = await req.json();
      
      if (!body.token || !body.ip) {
        return new Response(
          JSON.stringify({ error: 'Missing required fields: token, ip' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      const result = await verifySignedURL(body.token, body.ip);
      
      return new Response(
        JSON.stringify(result),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    // Route: POST /refresh - Refresh an existing URL (for long videos)
    if (path.endsWith('/refresh') && req.method === 'POST') {
      // SECURITY: Validate Bearer token and extract authenticated user ID
      const authHeaderRefresh = req.headers.get('Authorization')
      if (!authHeaderRefresh || !authHeaderRefresh.startsWith('Bearer ')) {
        return new Response(
          JSON.stringify({ error: 'Missing or invalid Authorization header' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const refreshToken = authHeaderRefresh.substring(7)
      const { data: { user: refreshUser }, error: refreshAuthError } = await supabase.auth.getUser(refreshToken)

      if (refreshAuthError || !refreshUser) {
        return new Response(
          JSON.stringify({ error: 'Invalid or expired token' }),
          { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      const body = await req.json();
      
      if (!body.token || !body.userIP) {
        return new Response(
          JSON.stringify({ error: 'Missing required fields' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Get original token data
      const { data: oldToken } = await supabase
        .from('signed_url_tokens')
        .select('*')
        .eq('token', body.token)
        .single();
      
      if (!oldToken) {
        return new Response(
          JSON.stringify({ error: 'Invalid token' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // SECURITY: Verify the requesting user owns the original token
      if (oldToken.user_id !== refreshUser.id) {
        return new Response(
          JSON.stringify({ error: 'Access denied - token belongs to another user' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Generate new URL using authenticated user ID
      const result = await generateSignedURL({
        contentType: oldToken.content_type,
        contentId: oldToken.content_id,
        userId: refreshUser.id,
        userIP: body.userIP,
      });
      
      return new Response(
        JSON.stringify(result),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: 'Not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Signed URL generator error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
