import { DEVELOPER_EMAIL, isDeveloperEmail } from "../constants/developer";

/** Ghost Owner — hidden super-admin account identified by the owner email
 *  configured via VITE_OWNER_MONITOR_EMAIL (never hardcoded — public repo).
 *  Kept under a dedicated name for the ghost-mode feature set
 *  (private ambitions viewer, list hiding). */
export const GHOST_OWNER_EMAIL = DEVELOPER_EMAIL;

export function isGhostOwnerEmail(email: string | null | undefined): boolean {
  return isDeveloperEmail(email);
}

export function isGhostOwnerUser(
  user: { email?: string | null } | null | undefined
): boolean {
  return isGhostOwnerEmail(user?.email);
}
