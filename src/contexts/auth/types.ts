import type { User, Session } from "@supabase/supabase-js";

export const ADMIN_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes for admins
export const USER_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours for regular users
export const SESSION_WARNING_BEFORE_MS = 5 * 60 * 1000; // warn 5 minutes before expiry
export const IDLE_CHECK_INTERVAL_MS = 60 * 1000; // check every 1 minute
export const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart"];

export interface BanStatus {
  is_banned: boolean;
  ban_type: string | null;
  ban_reason: string | null;
  ban_expires_at: string | null;
  days_remaining: number | null;
  requires_admin: boolean;
}

export const ROOT_OWNER_ID = "1c87ba98-0e81-4cea-b327-d5a6ab426f54";

export type AdminRole = "super_admin" | "admin" | "doctor" | "viewer" | null;

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  adminRole: AdminRole;
  // Student Moderator (student_mod): profiles.is_moderator — community
  // chat moderation + summary uploads only, never admin powers.
  isStudentModerator: boolean;
  isRoot: boolean;
  displayName: string | null;
  avatarUrl: string | null;
  // Server-verified academic level (from profiles table via RPC — NOT tamperable client-side)
  academicLevelVerified: string | null;
  // Server-verified unique username from profiles (source of truth for onboarding)
  username: string | null;
  usernameLoaded: boolean;
  updateUsername: (username: string) => Promise<string>;
  // Ban System
  banStatus: BanStatus | null;
  checkBanStatus: () => Promise<BanStatus | null>;
  updateDisplayName: (name: string) => Promise<void>;
  updateAvatar: (file: File) => Promise<void>;
  refreshAdminStatus: () => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<{ requires2FA: false; banStatus?: BanStatus }>;
  signUp: (email: string, password: string, metadata?: { first_name?: string; last_name?: string; student_phone?: string; parent_phone?: string; academic_level?: string; full_name?: string; username?: string }) => Promise<any>;
  // Google OAuth flow originator. "signin" originates from LoginPage and, after
  // the OAuth round-trip, AuthCallbackPage enforces that a platform profile
  // exists (blocking brand-new emails). "signup" originates from SignUpPage and
  // allows account/profile creation for brand-new emails.
  signInWithGoogle: (mode?: "signin" | "signup") => Promise<void>;
  signOut: () => Promise<void>;
  // Session security
  showSessionWarning: boolean;
  dismissSessionWarning: () => void;
  // Dev-only impersonation (localhost only)
  impersonatedUser: User | null;
  isImpersonating: boolean;
  impersonateUser: (target: { id: string; email?: string | null; full_name?: string | null; academic_level?: string | null }) => void;
  stopImpersonating: () => void;
  // Dev role override (ADMIN ↔ STUDENT toggle)
  devRoleOverride: "admin" | "student" | null;
  toggleDevRole: () => void;
}
