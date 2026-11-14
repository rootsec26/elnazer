import { createHmac, timingSafeEqual } from "crypto";

// Cookie value format: "<expiryEpochSeconds>.<hmac-sha256-hex>"
// Signed with RECAPTCHA_SECRET_KEY so a client cannot forge it.
const COOKIE_NAME = "captcha_ok";
const COOKIE_TTL_SECONDS = 10 * 60; // 10 minutes

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function buildCaptchaCookieValue(exp: number, secret: string): string {
  return `${exp}.${sign(String(exp), secret)}`;
}

export function parseCookies(header: string | undefined): Record<string, string> {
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

/**
 * Validates the captcha_ok cookie. Returns true only for a correctly signed,
 * unexpired value.
 */
export function isCaptchaCookieValid(cookieHeader: string | undefined): boolean {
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

export function captchaCookieString(value: string, maxAgeSeconds: number): string {
  const secure = process.env.VERCEL_ENV === "production" ? "; Secure" : "";
  return (
    `${COOKIE_NAME}=${encodeURIComponent(value)}` +
    `; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
  );
}

export function clearCaptchaCookieString(): string {
  const secure = process.env.VERCEL_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export { COOKIE_NAME, COOKIE_TTL_SECONDS };
