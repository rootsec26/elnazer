// POST /api/captcha/check
// Body: { userId: string }
// Header: Authorization: Bearer <supabase access_token>
//
// Called by AuthCallbackPage for NEW Google sign-ups only. The cookie is
// HttpOnly so the client cannot read it — this endpoint is the only reader.
// The cookie is ALWAYS cleared (single-use). When it is missing/invalid we
// verify the caller's identity from the bearer token and best-effort delete
// the just-created auth user so a captcha bypass cannot leave an account.
// NOTE: self-contained on purpose — Vercel's Node runtime does not resolve
// extensionless TS imports between api/ files (ERR_MODULE_NOT_FOUND).

import { createHmac, timingSafeEqual } from "crypto";

const COOKIE_NAME = "captcha_ok";

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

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

function isCaptchaCookieValid(cookieHeader: string | undefined): boolean {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return false;
  const raw = parseCookies(cookieHeader)[COOKIE_NAME];
  if (!raw) return false;
  const dot = raw.lastIndexOf(".");
  if (dot === -1) return false;
  const expStr = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;

  const expected = sign(expStr, secret);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(sig, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

function clearCaptchaCookieString(): string {
  const secure = process.env.VERCEL_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false });
  }

  // Single-use: clear the cookie on every call, pass or fail.
  res.setHeader("Set-Cookie", clearCaptchaCookieString());

  const cookieHeader = req.headers?.cookie as string | undefined;
  if (isCaptchaCookieValid(cookieHeader)) {
    return res.status(200).json({ ok: true });
  }

  // Captcha missing/invalid → try to remove the orphaned auth user.
  const userId = req.body?.userId;
  const authHeader = req.headers?.authorization || "";
  const accessToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : null;

  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (userId && accessToken && supabaseUrl && anonKey && serviceKey) {
    try {
      // Confirm the bearer token really belongs to userId before deleting.
      const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
        headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
      });
      if (userRes.ok) {
        const userData = await userRes.json();
        if (userData?.id === userId) {
          await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
            method: "DELETE",
            headers: {
              apikey: serviceKey,
              Authorization: `Bearer ${serviceKey}`,
            },
          });
        }
      }
    } catch {
      // Best-effort cleanup; the client still gets ok:false and signs out.
    }
  }

  return res.status(403).json({ ok: false });
}
