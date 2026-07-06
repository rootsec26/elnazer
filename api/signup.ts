// ============================================
// Rate Limiting (in-memory for Vercel serverless)
// 5 attempts per minute per IP, 30-minute blacklist
// ============================================
const rateLimitStore = new Map<string, { count: number; resetAt: number; blockedUntil?: number }>();

function checkSignupRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const maxAttempts = 5;
  const blockMinutes = 30;

  const record = rateLimitStore.get(ip);

  // Check if IP is blacklisted
  if (record?.blockedUntil && now < record.blockedUntil) {
    return {
      allowed: false,
      retryAfter: Math.ceil((record.blockedUntil - now) / 1000),
    };
  }

  // Reset window if expired
  if (!record || now > record.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  // Increment count
  record.count++;

  // Check if exceeded
  if (record.count > maxAttempts) {
    record.blockedUntil = now + blockMinutes * 60 * 1000;
    return {
      allowed: false,
      retryAfter: blockMinutes * 60,
    };
  }

  return { allowed: true };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Rate limiting: 5 attempts per minute per IP, 30-minute blacklist
  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
                   req.headers['x-real-ip'] ||
                   req.socket?.remoteAddress ||
                   'unknown';

  const rateLimit = checkSignupRateLimit(clientIp);
  if (!rateLimit.allowed) {
    // Log the blocked attempt
    console.warn(`[RATE LIMIT] Signup blocked for IP: ${clientIp}, retry after: ${rateLimit.retryAfter}s`);
    return res.status(429).json({
      error: 'Too many signup attempts. Please try again later.',
      retryAfter: rateLimit.retryAfter,
    });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error: 'SUPABASE_SERVICE_ROLE_KEY not set in Vercel environment variables.',
      hint: 'Go to Vercel Dashboard → Project Settings → Environment Variables and add SUPABASE_SERVICE_ROLE_KEY with the value from Supabase Dashboard → Settings → API → service_role key.',
    });
  }

  try {
    const { email, password, full_name, academic_year } = req.body;

    if (!email || !password || !full_name || !academic_year) {
      return res.status(400).json({
        error: 'Missing required fields: email, password, full_name, academic_year',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    // Sanitize inputs: strip HTML, script tags, and dangerous characters
    const sanitize = (s: string) => s.replace(/<[^>]*>/g, '').replace(/[<>"'&]/g, '').trim().slice(0, 200);
    const safeFullName = sanitize(full_name);
    const safeEmail = email.trim().toLowerCase().slice(0, 254);

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(safeEmail)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Validate full_name contains only letters, spaces, hyphens
    const nameRegex = /^[a-zA-Z\u0600-\u06FF\s\-']+$/;
    if (!nameRegex.test(safeFullName) || safeFullName.length < 2) {
      return res.status(400).json({ error: 'Full name must contain only letters, spaces, or hyphens (min 2 characters)' });
    }

    const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: safeEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: safeFullName, academic_year },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({ error: data.msg || data.error || data.message || 'Failed to create user via Admin API' });
    }

    return res.status(200).json({ user: data });
  } catch (err: any) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
