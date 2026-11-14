import {
  isCaptchaCookieValid,
  clearCaptchaCookieString,
} from "../lib/captchaCookie";

// POST /api/captcha/check
// Body: { userId: string }
// Header: Authorization: Bearer <supabase access_token>
//
// Called by AuthCallbackPage for NEW Google sign-ups only. The cookie is
// HttpOnly so the client cannot read it — this endpoint is the only reader.
// The cookie is ALWAYS cleared (single-use). When it is missing/invalid we
// verify the caller's identity from the bearer token and best-effort delete
// the just-created auth user so a captcha bypass cannot leave an account.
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
