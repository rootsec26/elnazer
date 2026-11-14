// Server-side reCAPTCHA v2 verification. Never import this from client code —
// it reads RECAPTCHA_SECRET_KEY which must stay server-only.

const VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";
const VERIFY_TIMEOUT_MS = 5000;
const ALLOWED_HOSTNAMES = new Set([
  "elnazer.vercel.app",
  "localhost",
  "127.0.0.1",
]);

export interface RecaptchaVerifyResult {
  ok: boolean;
  hostname?: string;
  errorCodes?: string[];
}

/**
 * Verifies a reCAPTCHA v2 token against Google's siteverify endpoint.
 * Fails closed: any network/parse/config error returns ok:false.
 */
export async function verifyRecaptchaToken(token: string): Promise<RecaptchaVerifyResult> {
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
