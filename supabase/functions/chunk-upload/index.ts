/**
 * Chunk Upload Edge Function
 * Handles resumable file upload chunks
 * 
 * Deploy: supabase functions deploy chunk-upload
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';
import { enforceRateLimit } from '../_shared/sanitization.ts';

serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  const corsResponse = handleCors(req);
  if (corsResponse) {
    return corsResponse;
  }

  // Rate limit: 10 requests per minute per IP
  const rateLimitResponse = enforceRateLimit(req, 10, 60000);
  if (rateLimitResponse) {
    return rateLimitResponse;
  }

  // JWT verification — reject unauthenticated requests
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return new Response(
      JSON.stringify({ error: 'Authentication required' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const token = authHeader.replace('Bearer ', '');
  const supabaseClient = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);
  if (authError || !user) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Parse form data
    const formData = await req.formData();
    
    const file = formData.get('file') as File;
    const chunkIndex = parseInt(formData.get('chunkIndex') as string);
    const totalChunks = parseInt(formData.get('totalChunks') as string);
    const uploadId = formData.get('uploadId') as string;
    const bucket = formData.get('bucket') as string;
    const path = formData.get('path') as string;

    if (!file || isNaN(chunkIndex) || isNaN(totalChunks) || !uploadId) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') || '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    );

    // Store chunk temporarily
    const chunkPath = `chunks/${uploadId}/${chunkIndex}`;
    const { error: uploadError } = await supabase.storage
      .from('uploads')
      .upload(chunkPath, file, {
        upsert: true,
        contentType: 'application/octet-stream',
      });

    if (uploadError) {
      throw new Error(`Failed to upload chunk: ${uploadError.message}`);
    }

    // If this is the last chunk, combine all chunks
    if (chunkIndex === totalChunks - 1) {
      // In production, this would be done by a background worker
      // For now, we return success and let the client call finalize-upload
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        chunkIndex,
        totalChunks,
        received: true
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Chunk upload error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to upload chunk'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
