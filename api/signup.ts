// ============================================
// Rate Limiting (in-memory for Vercel serverless)
// 5 attempts per minute per IP, 30-minute blacklist
// ============================================
import { createHmac, timingSafeEqual } from "crypto";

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

// ============================================
// reCAPTCHA gate: the signup form solves reCAPTCHA v2 → /api/recaptcha/verify
// verifies it with Google and sets a signed HttpOnly `captcha_ok` cookie.
// Here we only validate that cookie (single-use, cleared on success).
// Self-contained on purpose: Vercel's Node runtime does not resolve
// extensionless TS imports between api/ files.
// FAIL-CLOSED: if RECAPTCHA_SECRET_KEY is missing we reject — a missing
// secret must never silently disable bot protection.
// ============================================
const CAPTCHA_COOKIE = "captcha_ok";

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (name) out[name] = decodeURIComponent(value);
  }
  return out;
}

// Cookie format: "<exp>.<nonce>.<hmac(exp.nonce)>" — see
// api/recaptcha/verify.ts. The nonce is consumed atomically via
// consume_captcha_nonce() so the cookie is single-use.
function parseCaptchaCookie(cookieHeader: string | undefined): { exp: number; nonce: string; sig: string } | null {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return null;
  const raw = parseCookies(cookieHeader)[CAPTCHA_COOKIE];
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now() || !nonce) return null;
  const expected = createHmac("sha256", secret).update(`${expStr}.${nonce}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { exp, nonce, sig };
}

async function consumeNonce(nonce: string): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return false;
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_captcha_nonce`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      // signup flow: nonce must be ≤ 5 minutes old
      body: JSON.stringify({ p_nonce: nonce, p_max_age_seconds: 300 }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    return (await res.json()) === true;
  } catch {
    return false;
  }
}

function clearCaptchaCookieString(): string {
  const secure = process.env.VERCEL_ENV === "production" ? "; Secure" : "";
  return `${CAPTCHA_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

// ============================================
// DB-backed rate limit (atomic, shared across serverless instances).
// Requires migration 92 (check_ip_rate_limit RPC) to be applied.
// FAIL-OPEN: if the RPC is unreachable we log and continue to the
// in-memory limiter — signup must never hard-depend on the DB check.
// ============================================
async function checkDbRateLimit(ip: string): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return true; // not configured → skip

  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/check_ip_rate_limit`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_key: `signup:${ip}`,
        p_max: 5,
        p_window_seconds: 60,
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[RATE LIMIT] DB check returned ${res.status} — failing open`);
      return true;
    }
    const data = await res.json();
    return data?.allowed !== false;
  } catch (err) {
    console.warn('[RATE LIMIT] DB check failed — failing open:', err);
    return true;
  }
}

export default async function handler(req: any, res: any) {
  // Email/password signup is disabled — registration is Google-only.
  // No UI path calls this endpoint anymore.
  return res.status(410).json({
    error: 'Email signup is disabled. Please sign up with Google.',
  });

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Client IP: prefer Vercel's trusted headers. NOTE: the FIRST value of
  // x-forwarded-for can be client-spoofed on some platforms; Vercel sets
  // x-vercel-forwarded-for / x-real-ip from the actual connection.
  const fwd = (req.headers['x-forwarded-for'] as string) || '';
  const clientIp =
    (req.headers['x-vercel-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    (req.headers['x-real-ip'] as string)?.trim() ||
    fwd.split(',').pop()?.trim() ||                       // last hop = closest proxy
    req.socket?.remoteAddress ||
    'unknown';

  // DB-backed limit first (shared across instances), then in-memory.
  const dbAllowed = await checkDbRateLimit(clientIp);
  if (!dbAllowed) {
    console.warn(`[RATE LIMIT] Signup blocked by DB limiter for IP: ${clientIp}`);
    return res.status(429).json({
      error: 'Too many signup attempts. Please try again later.',
      retryAfter: 60,
    });
  }

  // Rate limiting: 5 attempts per minute per IP, 30-minute blacklist
  const rateLimit = checkSignupRateLimit(clientIp);
  if (!rateLimit.allowed) {
    // Log the blocked attempt
    console.warn(`[RATE LIMIT] Signup blocked for IP: ${clientIp}, retry after: ${rateLimit.retryAfter}s`);
    return res.status(429).json({
      error: 'Too many signup attempts. Please try again later.',
      retryAfter: rateLimit.retryAfter,
    });
  }

  // reCAPTCHA gate (after rate limits, before any account creation).
  if (!process.env.RECAPTCHA_SECRET_KEY) {
    console.error("[signup] RECAPTCHA_SECRET_KEY is not configured — refusing signup");
    return res.status(500).json({
      error: "Registration is temporarily unavailable. Please try again later.",
    });
  }
  const captcha = parseCaptchaCookie(req.headers?.cookie as string | undefined);
  if (!captcha) {
    console.warn(`[CAPTCHA] Signup rejected — missing/invalid captcha_ok cookie (IP: ${clientIp})`);
    return res.status(403).json({
      error: "Please complete the security check before registering.",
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

    // Burn the captcha nonce now — validation passed, account creation is
    // about to be attempted. Consumed on success AND on createUser failure
    // (per spec: not burned on ordinary validation errors above).
    const consumed = await consumeNonce(captcha.nonce);
    if (!consumed) {
      console.warn(`[CAPTCHA] Signup rejected — nonce replay/expired (IP: ${clientIp})`);
      return res.status(403).json({
        error: "Security check expired. Please solve it again.",
      });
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
      return res.status(response.status).json({ error: 'Registration failed. Please try again.' });
    }

    // Single-use: burn the captcha cookie so it cannot be replayed.
    res.setHeader("Set-Cookie", clearCaptchaCookieString());
    return res.status(200).json({ user: data });
  } catch (err: any) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
