// POST /api/auth/desktop/exchange
// Body: { code: string, code_verifier: string }
//
// Called by the Windows (Electron) app after it receives the al-nazir://
// deep link. Verifies the PKCE pair (base64url(SHA256(code_verifier)) must
// equal the challenge the code was issued for) and atomically consumes the
// one-time code via the consume_desktop_auth_code RPC — a code can be
// redeemed exactly once and only within its 60-second TTL.
//
// Self-contained on purpose — Vercel's Node runtime does not resolve
// extensionless TS imports between api/ files (ERR_MODULE_NOT_FOUND).

import { createHash, createHmac, timingSafeEqual } from "crypto";

const MAX_BODY_BYTES = 8 * 1024;
// A just-created auth user (Google OAuth round-trip lands seconds later)
// must prove a captcha was solved — same 5-minute window the web callback
// uses to detect brand-new accounts.
const FRESH_AUTH_WINDOW_MS = 5 * 60 * 1000;
const CAPTCHA_COOKIE_MAX_AGE_SECONDS = 20 * 60;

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

const CODE_RE = /^[A-Za-z0-9_-]{32,128}$/;
const VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;

function pkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier, "utf8").digest("base64url");
}

// ---- Captcha gate for fresh sign-ups -------------------------------------
// The captcha_ok cookie is issued by /api/recaptcha/verify inside the
// Electron app's session partition, so the system browser running
// AuthCallbackPage never sees it. The desktop app forwards the raw cookie
// value here at exchange time; we validate the HMAC signature + expiry and
// consume the server-side nonce atomically (single-use), exactly like
// /api/captcha/check does for the browser flow.
// Cookie format: "<exp>.<nonce>.<hmac(exp.nonce)>" — see api/recaptcha/verify.ts.
function parseCaptchaCookieValue(raw: unknown): { nonce: string } | null {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret || typeof raw !== "string" || !raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now() || !nonce) return null;
  const expected = createHmac("sha256", secret).update(`${expStr}.${nonce}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { nonce };
}

async function consumeCaptchaNonce(supabaseUrl: string, nonce: string): Promise<boolean> {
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
      body: JSON.stringify({ p_nonce: nonce, p_max_age_seconds: CAPTCHA_COOKIE_MAX_AGE_SECONDS }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return false;
    return (await res.json()) === true;
  } catch {
    return false;
  }
}

// Peek at the pending code's session WITHOUT consuming it, so a captcha
// failure doesn't burn the one-time code. Returns the stored session_data.
async function peekSessionData(supabaseUrl: string, serviceKey: string, code: string, challenge: string): Promise<any | null> {
  try {
    const url =
      `${supabaseUrl}/rest/v1/desktop_auth_codes` +
      `?select=session_data&code=eq.${encodeURIComponent(code)}` +
      `&code_challenge=eq.${encodeURIComponent(challenge)}` +
      `&consumed_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&limit=1`;
    const res = await fetch(url, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length ? rows[0].session_data : null;
  } catch {
    return null;
  }
}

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
  if (!supabaseUrl || !serviceKey) {
    return res.status(500).json({ ok: false, error: "server_misconfigured" });
  }

  let body: any;
  try {
    body = await readBody(req);
  } catch {
    return res.status(413).json({ ok: false, error: "payload_too_large" });
  }

  const code = typeof body?.code === "string" ? body.code : "";
  const verifier = typeof body?.code_verifier === "string" ? body.code_verifier : "";
  const captchaCookie = typeof body?.captcha_cookie === "string" ? body.captcha_cookie : "";
  if (!CODE_RE.test(code) || !VERIFIER_RE.test(verifier)) {
    return res.status(400).json({ ok: false, error: "invalid_request" });
  }

  const challenge = pkceChallenge(verifier);

  // Fresh sign-ups must present a valid captcha_ok cookie (forwarded by the
  // desktop app, which is where reCAPTCHA was solved). Peek at the stored
  // session first so a captcha failure does not burn the one-time code.
  const pendingSession = await peekSessionData(supabaseUrl, serviceKey, code, challenge);
  if (pendingSession) {
    const createdAt = Date.parse(pendingSession?.user?.created_at || "");
    const isFreshSignup = Number.isFinite(createdAt) && Date.now() - createdAt < FRESH_AUTH_WINDOW_MS;
    if (isFreshSignup) {
      const captcha = parseCaptchaCookieValue(captchaCookie);
      if (!captcha || !(await consumeCaptchaNonce(supabaseUrl, captcha.nonce))) {
        return res.status(403).json({ ok: false, error: "captcha_required" });
      }
    }
  }

  try {
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/consume_desktop_auth_code`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_code: code, p_code_challenge: challenge }),
      signal: AbortSignal.timeout(5000),
    });
    if (!rpcRes.ok) {
      return res.status(502).json({ ok: false, error: "store_failed" });
    }
    const rawSession = await rpcRes.json();
    const session = Array.isArray(rawSession) ? rawSession[0] : rawSession;
    if (!session || typeof session !== "object" || !session.access_token) {
      // Unknown code, expired code, already-used code, or PKCE mismatch —
      // all collapse to the same response so callers can't probe which.
      return res.status(401).json({ ok: false, error: "invalid_or_expired_code" });
    }
    return res.status(200).json({ ok: true, session });
  } catch {
    return res.status(502).json({ ok: false, error: "store_failed" });
  }
}
