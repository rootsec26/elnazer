const envEmail = (import.meta.env.VITE_OWNER_MONITOR_EMAIL as string | undefined)?.trim();

export const DEVELOPER_EMAIL = (envEmail ?? "").toLowerCase();

export function isDeveloperEmail(email: string | null | undefined): boolean {
  return !!DEVELOPER_EMAIL && email?.toLowerCase() === DEVELOPER_EMAIL;
}
