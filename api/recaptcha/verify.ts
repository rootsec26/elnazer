import { verifyRecaptchaToken } from "../lib/verifyRecaptcha";
import {
  buildCaptchaCookieValue,
  captchaCookieString,
  COOKIE_TTL_SECONDS,
} from "../lib/captchaCookie";

// POST /api/recaptcha/verify  { token: string }
// Verifies the reCAPTCHA v2 token server-side and, on success, sets a signed
// HttpOnly `captcha_ok` cookie (10 min) that the OAuth callback gate checks.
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
  const value = buildCaptchaCookieValue(exp, secret);

  res.setHeader("Set-Cookie", captchaCookieString(value, COOKIE_TTL_SECONDS));
  return res.status(200).json({ ok: true });
}
