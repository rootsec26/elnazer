// POST /api/recaptcha/verify  { token: string }
// Verifies the reCAPTCHA v2 token server-side and, on success, sets a signed
// HttpOnly `captcha_ok` cookie (10 min) that the OAuth callback gate checks.
// NOTE: self-contained on purpose — Vercel's Node runtime does not resolve
// extensionless TS imports between api/ files (ERR_MODULE_NOT_FOUND).

import { createHmac, randomUUID } from "crypto";

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";
const VERIFY_TIMEOUT_MS = 5000;
const COOKIE_NAME = "captcha_ok";
// Shared issuance TTL = 20 minutes (covers the slowest legit flow:
// Google OAuth). The EFFECTIVE per-flow TTL is enforced server-side by
// consume_captcha_nonce(p_max_age_seconds): signup=300s, oauth=1200s.
const COOKIE_TTL_SECONDS = 20 * 60;
const NONCE_TTL_SECONDS = 20 * 60;
const ALLOWED_HOSTNAMES = new Set([
  "elnazer.vercel.app",
  "localhost",
  "127.0.0.1",
]);

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

// Cookie format: "<exp>.<nonce>.<hmac(exp.nonce)>" — the nonce is stored
// server-side (captcha_nonces) and consumed atomically on first use, so
// the cookie is single-use even though it is stateless-looking.
function buildCaptchaCookieValue(exp: number, nonce: string, secret: string): string {
  return `${exp}.${nonce}.${sign(`${exp}.${nonce}`, secret)}`;
}

async function storeNonce(nonce: string, expiresAt: Date): Promise<boolean> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    console.error("[recaptcha] missing VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY for nonce store");
    return false;
  }
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/captcha_nonces`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ nonce, expires_at: expiresAt.toISOString() }),
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function captchaCookieString(value: string, maxAgeSeconds: number): string {
  const secure = process.env.VERCEL_ENV === "production" ? "; Secure" : "";
  return (
    `${COOKIE_NAME}=${encodeURIComponent(value)}` +
    `; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
  );
}

async function verifyRecaptchaToken(
  token: string
): Promise<{ ok: boolean; hostname?: string; errorCodes?: string[] }> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret || !token || typeof token !== "string") {
    return { ok: false, errorCodes: ["missing-input"] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS);

  try {
    const body = new URLSearchParams({ secret, response: token });
    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, errorCodes: [`http-${res.status}`] };
    }
    const data = (await res.json()) as {
      success?: boolean;
      hostname?: string;
      "error-codes"?: string[];
    };

    if (!data.success) {
      return { ok: false, errorCodes: data["error-codes"] || ["verification-failed"] };
    }

    // Only accept tokens solved on our own domains.
    const hostname = (data.hostname || "").toLowerCase();
    const hostAllowed =
      ALLOWED_HOSTNAMES.has(hostname) || hostname.endsWith(".elnazer.vercel.app");
    if (!hostAllowed) {
      return { ok: false, hostname, errorCodes: ["hostname-mismatch"] };
    }

    return { ok: true, hostname };
  } catch {
    return { ok: false, errorCodes: ["request-failed"] };
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) {
    console.error("[recaptcha] RECAPTCHA_SECRET_KEY is not configured");
    return res.status(500).json({ ok: false });
  }

  const token = req.body?.token;
  if (!token || typeof token !== "string") {
    return res.status(400).json({ ok: false });
  }

  const result = await verifyRecaptchaToken(token);
  if (!result.ok) {
    // Server log — check `vercel dev` / Vercel function logs for these codes.
    console.warn(
      "[recaptcha] verification failed:",
      JSON.stringify({ errorCodes: result.errorCodes, hostname: result.hostname })
    );
    return res.status(403).json({ ok: false, reason: result.errorCodes?.[0] || "failed" });
  }

  const exp = Math.floor(Date.now() / 1000) + COOKIE_TTL_SECONDS;
  const nonce = randomUUID();
  const nonceStored = await storeNonce(nonce, new Date(Date.now() + NONCE_TTL_SECONDS * 1000));
  if (!nonceStored) {
    // Fail closed: without the nonce the cookie could never be consumed.
    console.error("[recaptcha] failed to store nonce — refusing to issue cookie");
    return res.status(500).json({ ok: false });
  }
  const value = buildCaptchaCookieValue(exp, nonce, secret);

  res.setHeader("Set-Cookie", captchaCookieString(value, COOKIE_TTL_SECONDS));
  return res.status(200).json({ ok: true });
}
