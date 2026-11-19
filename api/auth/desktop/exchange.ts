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

import { createHash } from "crypto";

const MAX_BODY_BYTES = 8 * 1024;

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
  if (!CODE_RE.test(code) || !VERIFIER_RE.test(verifier)) {
    return res.status(400).json({ ok: false, error: "invalid_request" });
  }

  const challenge = pkceChallenge(verifier);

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
