const envEmail = (import.meta.env.VITE_OWNER_MONITOR_EMAIL as string | undefined)?.trim();

export const DEVELOPER_EMAIL = (envEmail ?? "").toLowerCase();

/**
 * Local Owner Monitor master switch — ALL of these must hold:
 *   1. Vite dev server (import.meta.env.DEV) — stripped from prod builds.
 *   2. VITE_ENABLE_LOCAL_MONITOR === 'true' in .env.local.
 *   3. Signed-in user's email matches VITE_OWNER_MONITOR_EMAIL
 *      (checked per-user via isDeveloperEmail — never hardcoded).
 */
export const LOCAL_MONITOR_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_LOCAL_MONITOR === "true";

export function isDeveloperEmail(email: string | null | undefined): boolean {
  return !!DEVELOPER_EMAIL && email?.toLowerCase() === DEVELOPER_EMAIL;
}
