// POST /api/auth/desktop/complete
// Body: { challenge: string, session: { access_token, refresh_token, ... } }
//
// Called by AuthCallbackPage at the end of a successful Google OAuth flow
// when the `desktop_auth` flag is present in sessionStorage (i.e. the flow
// was started by the Windows app via /auth/desktop). Stores the Supabase
// session server-side under a random one-time code bound to the app's PKCE
// challenge, and returns that code. The browser is then redirected to
// al-nazir://auth?code=...&state=... — the app redeems it at /exchange.
//
// Self-contained on purpose — Vercel's Node runtime does not resolve
// extensionless TS imports between api/ files (ERR_MODULE_NOT_FOUND).

import { randomBytes } from "crypto";

const CODE_TTL_MS = 60_000; // one-time code lives 60 seconds
const MAX_BODY_BYTES = 32 * 1024;

// ---- Rate limiting (in-memory; same pattern as api/signup.ts) ----
const rateLimitStore = new Map<string, { count: number; resetAt: number; blockedUntil?: number }>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAttempts = 10;
  const blockMinutes = 10;

  const record = rateLimitStore.get(ip);
  if (record?.blockedUntil && now < record.blockedUntil) {
    return { allowed: false, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
  }
  if (!record || now > record.resetAt) {
    rateLimitStore.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  record.count++;
  if (record.count > maxAttempts) {
    record.blockedUntil = now + blockMinutes * 60 * 1000;
    return { allowed: false, retryAfter: blockMinutes * 60 };
  }
  return { allowed: true };
}

function clientIp(req: any): string {
  const fwd = req.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length) return fwd.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

// PKCE S256 challenge: base64url(SHA256(verifier)), 43 chars unpadded.
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;

function readBody(req: any): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("payload_too_large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

// Whitelist the session fields we persist — never store arbitrary client JSON.
function sanitizeSession(session: any): Record<string, any> | null {
  if (!session || typeof session !== "object") return null;
  const { access_token, refresh_token, expires_in, expires_at, token_type, user } = session;
  if (typeof access_token !== "string" || !access_token) return null;
  if (typeof refresh_token !== "string" || !refresh_token) return null;
  return {
    access_token,
    refresh_token,
    expires_in: typeof expires_in === "number" ? expires_in : undefined,
    expires_at: typeof expires_at === "number" ? expires_at : undefined,
    token_type: typeof token_type === "string" ? token_type : "bearer",
    user: user && typeof user === "object" ? user : undefined,
  };
}

// Verify the access token against Supabase Auth so we never persist a
// forged/garbage session blob. Returns the auth user id on success.
async function verifyAccessToken(supabaseUrl: string, anonKey: string, accessToken: string): Promise<string | null> {
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data?.id === "string" ? data.id : null;
  } catch {
    return null;
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const rl = checkRateLimit(clientIp(req));
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfter));
    return res.status(429).json({ ok: false, error: "rate_limited" });
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !serviceKey || !anonKey) {
    return res.status(500).json({ ok: false, error: "server_misconfigured" });
  }

  let body: any;
  try {
    body = await readBody(req);
  } catch {
    return res.status(413).json({ ok: false, error: "payload_too_large" });
  }

  const challenge = typeof body?.challenge === "string" ? body.challenge : "";
  if (!CHALLENGE_RE.test(challenge)) {
    return res.status(400).json({ ok: false, error: "invalid_challenge" });
  }

  const session = sanitizeSession(body?.session);
  if (!session) {
    return res.status(400).json({ ok: false, error: "invalid_session" });
  }

  const userId = await verifyAccessToken(supabaseUrl, anonKey, session.access_token);
  if (!userId) {
    return res.status(401).json({ ok: false, error: "invalid_token" });
  }

  const code = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();

  try {
    const insertRes = await fetch(`${supabaseUrl}/rest/v1/desktop_auth_codes`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        code,
        code_challenge: challenge,
        session_data: session,
        user_id: userId,
        expires_at: expiresAt,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!insertRes.ok) {
      return res.status(502).json({ ok: false, error: "store_failed" });
    }
  } catch {
    return res.status(502).json({ ok: false, error: "store_failed" });
  }

  return res.status(200).json({ ok: true, code });
}
