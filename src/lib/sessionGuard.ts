import { supabase } from "./supabase";

/**
 * Session-expiry handling shared by sensitive flows (quiz submit, etc.).
 *
 * When any Supabase call is rejected because the JWT is invalid/expired:
 *   1. try refreshSession() ONCE (deduplicated across concurrent callers)
 *   2. if refresh fails -> signOut({ scope: 'local' }) and redirect to
 *      /login?reason=session_expired (guarded against redirect loops)
 *   3. if refresh succeeds -> caller retries the request exactly once
 */

export function isSessionAuthError(error: any): boolean {
  if (!error) return false;
  const status = Number(error.status ?? error.statusCode ?? 0);
  const code = String(error.code ?? error.error_code ?? "");
  const msg = `${error.message ?? ""} ${error.details ?? ""} ${error.hint ?? ""}`;

  if (status === 401) return true;
  // 403 is ambiguous (RLS / forbidden). Only treat it as a session problem
  // when the payload actually complains about the JWT/session.
  if (status === 403) {
    return /jwt|token|session|unauthorized|not authenticated/i.test(msg);
  }
  return /jwt expired|invalid jwt|bad_jwt|session_not_found|session expired/i.test(
    `${code} ${msg}`
  );
}

let refreshInFlight: Promise<boolean> | null = null;

/** Refresh the session once; concurrent callers share the same attempt. */
export function tryRefreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = supabase.auth
      .refreshSession()
      .then(({ data, error }) => !error && !!data.session)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

let redirecting = false;

/** Local sign-out + one-time redirect to login. Never loops. */
export async function handleExpiredSession(): Promise<void> {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // ignore — local sign-out is best effort
  }
  if (typeof window === "undefined" || redirecting) return;
  if (window.location.pathname.startsWith("/login")) return;
  redirecting = true;
  const params = new URLSearchParams(window.location.search);
  params.set("reason", "session_expired");
  window.location.href = `/login?${params.toString()}`;
}

/**
 * Run `op` (which must THROW the Supabase error on failure). On a session
 * auth error: refresh once, retry once, else sign out + redirect.
 */
export async function withSessionRecovery<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (err) {
    if (!isSessionAuthError(err)) throw err;
    const refreshed = await tryRefreshSession();
    if (!refreshed) {
      await handleExpiredSession();
      throw err;
    }
    return await op(); // single retry — errors propagate to caller
  }
}

/** Structured console output for Supabase/PostgREST errors. */
export function logSupabaseError(context: string, error: any): void {
  console.error(`[${context}]`, {
    code: error?.code ?? error?.error_code ?? null,
    message: error?.message ?? String(error),
    details: error?.details ?? null,
    hint: error?.hint ?? null,
    status: error?.status ?? error?.statusCode ?? null,
  });
}
