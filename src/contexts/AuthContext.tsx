import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
  useRef,
  useMemo,
} from "react";
import { useNavigate } from "react-router-dom";
import { User, Session, AuthChangeEvent } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { chatHelpers } from "../lib/supabase";
import { getCurrentUser, clearCurrentUserCache } from "../lib/currentUser";
import { getDetailedFingerprint } from "../utils/deviceFingerprint";
import { checkRateLimit, resetRateLimit } from "../utils/rateLimiter";
import { isDeveloperEmail } from "../constants/developer";
import { setMyUsername } from "../lib/usernameApi";

const ADMIN_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes for admins
const USER_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2 hours for regular users
const SESSION_WARNING_BEFORE_MS = 5 * 60 * 1000; // warn 5 minutes before expiry
const IDLE_CHECK_INTERVAL_MS = 60 * 1000; // check every 1 minute
const ACTIVITY_EVENTS = ["mousedown", "keydown", "scroll", "touchstart"];

interface BanStatus {
  is_banned: boolean;
  ban_type: string | null;
  ban_reason: string | null;
  ban_expires_at: string | null;
  days_remaining: number | null;
  requires_admin: boolean;
}

const ROOT_OWNER_ID = "1c87ba98-0e81-4cea-b327-d5a6ab426f54";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  adminRole: "super_admin" | "admin" | "doctor" | "viewer" | null;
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

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminLoading, setIsAdminLoading] = useState(false);
  const [adminRole, setAdminRole] = useState<"super_admin" | "admin" | "doctor" | "viewer" | null>(null);
  const [isStudentModerator, setIsStudentModerator] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  // Server-verified academic level from profiles (source of truth for onboarding)
  const [academicLevelVerified, setAcademicLevelVerified] = useState<string | null>(null);
  // Server-verified username from profiles (source of truth for username onboarding)
  const [username, setUsername] = useState<string | null>(null);
  const [usernameLoaded, setUsernameLoaded] = useState(false);
  const [isRoot, setIsRoot] = useState(false);
  // Dev-only impersonation (localhost)
  const [impersonatedUser, setImpersonatedUser] = useState<User | null>(null);
  // Dev role override (ADMIN ↔ STUDENT toggle)
  const [devRoleOverride, setDevRoleOverride] = useState<"admin" | "student" | null>(null);
  // Ban status
  const [banStatus, setBanStatus] = useState<BanStatus | null>(null);
  // Session expiry warning
  const [showSessionWarning, setShowSessionWarning] = useState(false);

  // Helper to extract display name from user metadata or email
  const getDisplayName = useCallback((u: User) => {
    return (
      u.user_metadata?.display_name ||
      u.user_metadata?.name ||
      u.email?.split("@")[0] ||
      "User"
    );
  }, []);

  // Cache for admin status to avoid repeated checks
  const [adminCache, setAdminCache] = useState<{ [userId: string]: { isAdmin: boolean, role: "super_admin" | "admin" | "doctor" | "viewer" | null } }>(
    {}
  );

  // Clear all session storage, local storage tokens, and memory references
  const clearAllSessionData = useCallback(() => {
    try {
      // Clear Supabase auth tokens from localStorage
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('sb-') || key.includes('supabase') || key.includes('auth') || key.startsWith('rate_limit_'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));

      // Clear sessionStorage entirely on logout
      sessionStorage.clear();

      // Clear any Supabase cookies (best-effort)
      document.cookie.split(';').forEach((cookie) => {
        const eqPos = cookie.indexOf('=');
        const name = eqPos > -1 ? cookie.substring(0, eqPos).trim() : cookie.trim();
        if (name.startsWith('sb-') || name.includes('supabase') || name.includes('auth')) {
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
        }
      });
    } catch {
      // Storage clearing is best-effort
    }
  }, []);

  const dismissSessionWarning = useCallback(() => {
    setShowSessionWarning(false);
  }, []);

  type VerifyAdminResult = { isAdmin: boolean; banStatus: BanStatus | null };
  type VerifyAdminFn = ((u: User | null, forceRefresh?: boolean) => Promise<VerifyAdminResult>) & {
    currentPromise: Promise<VerifyAdminResult> | null;
  };

  // Centralized function to verify admin status with caching
  // Uses a single batched RPC call instead of 4+ separate queries
  const verifyAdminStatus = useCallback(
    (async (u: User | null, forceRefresh = false): Promise<VerifyAdminResult> => {
      if (!u) {
        setIsAdmin(false);
        setIsAdminLoading(false);
        setIsStudentModerator(false);
        setAcademicLevelVerified(null);
        setUsername(null);
        setUsernameLoaded(false);
        return { isAdmin: false, banStatus: null };
      }

      // Guard against concurrent verifications
      if (verifyAdminStatus.currentPromise) {
        return verifyAdminStatus.currentPromise;
      }
      
      const promise = (async () => {
        // SECURITY: Admin status is ONLY determined by server-side RPC.
        // Never trust client-modifiable user_metadata for authorization.
        setIsAdminLoading(true);
        setUsernameLoaded(false);

        // Single batched RPC call (replaces 4+ separate queries)
        // Fetches profile, role, and ban status in ONE database trip
        try {
          const { data: initialData, error: rpcError } = await supabase.rpc(
            "get_user_initial_data",
            { p_user_id: u.id }
          );

          if (rpcError) {
            // On RPC failure, deny admin access — never fall back to client metadata
            setIsAdmin(false);
            setAdminRole(null);
            setIsStudentModerator(false);
            // Fail closed on onboarding too — without DB verification we can't trust the client
            setAcademicLevelVerified(null);
            setUsername(null);
            setUsernameLoaded(true);
            return { isAdmin: false, banStatus: null };
          }

          // Parse the batched response
          const role = initialData?.role as "super_admin" | "admin" | "doctor" | "viewer" | null || null;
          const isDbAdmin = !!role && ["super_admin", "admin", "doctor", "viewer"].includes(role);
          const banStatusData = initialData?.ban_status;
          const profile = initialData?.profile;

          // Build ban status object
          let detectedBanStatus: BanStatus | null = null;
          if (banStatusData?.is_banned) {
            detectedBanStatus = {
              is_banned: banStatusData.is_banned,
              ban_type: banStatusData.ban_type,
              ban_reason: banStatusData.ban_reason,
              ban_expires_at: banStatusData.ban_expires_at,
              days_remaining: banStatusData.days_remaining,
              requires_admin: banStatusData.requires_admin,
            };
            setBanStatus(detectedBanStatus);
          }

          // Update admin state — ONLY from DB RPC result
          setIsAdmin(isDbAdmin);
          if (role) setAdminRole(role);

          // Update profile-derived state
          if (profile?.display_name) setDisplayName(profile.display_name);
          if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);
          // Server-verified academic_level — source of truth for onboarding.
          // Read from profiles table via RPC (SECURITY DEFINER) so it can't be
          // spoofed by editing user_metadata in localStorage.
          setAcademicLevelVerified(
            (profile?.academic_level as string) || null
          );
          setUsername((profile?.username as string) || null);
          setUsernameLoaded(true);
          setIsStudentModerator(profile?.is_moderator === true);

          // Cache the result
          setAdminCache((prev) => ({ ...prev, [u.id]: { isAdmin: isDbAdmin, role } }));

          return { isAdmin: isDbAdmin, banStatus: detectedBanStatus };
        } catch {
          // On exception, deny admin access — never fall back to client metadata
          setIsAdmin(false);
          setAdminRole(null);
          setIsStudentModerator(false);
          // Fail closed on onboarding too
          setAcademicLevelVerified(null);
          setUsername(null);
          setUsernameLoaded(true);
          return { isAdmin: false, banStatus: null };
        } finally {
          setIsAdminLoading(false);
        }
      })();

      verifyAdminStatus.currentPromise = promise;
      const result = await promise;
      verifyAdminStatus.currentPromise = null;
      return result;
    }) as VerifyAdminFn,
    [adminCache]
  );

  // Public function to force refresh admin status
  const refreshAdminStatus = useCallback(async () => {
    const freshUser = await getCurrentUser();
    if (freshUser) setUser(freshUser);
    // Clear memory cache to force fresh DB lookup
    setAdminCache((prev) => {
      const next = { ...prev };
      if (freshUser?.id) delete next[freshUser.id];
      return next;
    });
    const result = await verifyAdminStatus(freshUser, true); // Force refresh
    return result.isAdmin;
  }, [verifyAdminStatus]);

  const updateUsername = useCallback(async (nextUsername: string) => {
    const savedUsername = await setMyUsername(nextUsername);
    setUsername(savedUsername);
    setUsernameLoaded(true);
    return savedUsername;
  }, []);

  // Refs to avoid unnecessary effect re-runs when functions or state change
  const verifyAdminStatusRef = useRef(verifyAdminStatus);
  const getDisplayNameRef = useRef(getDisplayName);
  const lastUserRef = useRef<User | null>(null);

  // Keep references fresh
  useEffect(() => {
    verifyAdminStatusRef.current = verifyAdminStatus;
    getDisplayNameRef.current = getDisplayName;
  }, [verifyAdminStatus, getDisplayName]);

  useEffect(() => {
    lastUserRef.current = user;
  }, [user]);

  // Initialize and listen to auth changes
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!mounted) return;

        const currentUser = session?.user ?? null;
        setUser(currentUser);
        setSession(session);
        setDisplayName(currentUser ? getDisplayNameRef.current(currentUser) : null);

        // Start admin check but don't block initial loading
        if (currentUser) {
          verifyAdminStatusRef.current(currentUser);
        }
      } catch {
        /* noop */
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initializeAuth();

    // The persistent, stable onAuthStateChange trap that handles Google/OAuth return and local login
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      async (event: AuthChangeEvent, session: Session | null) => {
        if (!mounted) return;

        const currentUser = session?.user ?? null;
        setUser(currentUser);
        setSession(session);
        setDisplayName(currentUser ? getDisplayNameRef.current(currentUser) : null);

        // Set loading to false immediately - don't block on avatar loading
        setLoading(false);

        // Load avatar URL from metadata first (instant, no network)
        // The batched RPC in verifyAdminStatus will update from DB if needed
        if (currentUser) {
          setAvatarUrl(currentUser.user_metadata?.avatar_url ?? null);
        } else {
          setAvatarUrl(null);
          setAcademicLevelVerified(null);
        }

        if (currentUser) {
          clearCurrentUserCache();

          // Verify admin status on sign-in events, the initial session load
          // (INITIAL_SESSION fires when the user returns from an OAuth redirect),
          // and token refreshes — but not on noisy focus-change events.
          if (
            event === "SIGNED_IN" ||
            event === "INITIAL_SESSION" ||
            event === "TOKEN_REFRESHED"
          ) {
            // verifyAdminStatus now includes ban check via batched RPC.
            // Banned users are NOT signed out here — they keep their session
            // and useBanGuard/AuthGuard redirect them to /banned.
            await verifyAdminStatusRef.current(currentUser);

            // SAFETY NET: Verify profile exists for sign-in events.
            // Catches edge cases where a Supabase auth user exists but no
            // platform profile was created (e.g. failed trigger, orphaned auth).
            // Only on SIGNED_IN/INITIAL_SESSION — not on TOKEN_REFRESHED.
            if (event !== "TOKEN_REFRESHED") {
              const hasProfile = await checkProfileExists(currentUser.id);
              if (!hasProfile) {
                console.warn("No profile found for user on", event, "- signing out:", currentUser.email || currentUser.id);
                await supabase.auth.signOut({ scope: "local" });
                clearAllSessionData();
                setUser(null);
                setSession(null);
                setDisplayName(null);
                setAvatarUrl(null);
                setAcademicLevelVerified(null);
                setUsername(null);
                setUsernameLoaded(false);
                setIsAdmin(false);
                setIsAdminLoading(false);
                setAdminRole(null);
                return;
              }
            }
          }

          // Stamp forensic-grade device fingerprint in background
          if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(() => {
              const fp = getDetailedFingerprint();
              const meta = currentUser.user_metadata || {};
              const needsFpUpdate =
                meta.os !== fp.os ||
                meta.browser !== fp.browser ||
                meta.device_type !== fp.deviceType ||
                meta.user_agent !== fp.userAgent ||
                meta.cpu_cores !== fp.cpuCores ||
                meta.device_memory !== fp.deviceMemory ||
                meta.gpu_renderer !== fp.gpuRenderer ||
                meta.screen_resolution !== fp.screenResolution ||
                meta.available_resolution !== fp.availableResolution ||
                meta.device_pixel_ratio !== fp.devicePixelRatio ||
                meta.color_depth !== fp.colorDepth ||
                meta.network_effective_type !== fp.networkEffectiveType ||
                meta.client_lang !== fp.language ||
                meta.timezone !== fp.timezone;
              if (needsFpUpdate) {
                supabase.auth.updateUser({
                  data: {
                    os: fp.os,
                    browser: fp.browser,
                    device_type: fp.deviceType,
                    user_agent: fp.userAgent,
                    cpu_cores: fp.cpuCores,
                    device_memory: fp.deviceMemory,
                    gpu_renderer: fp.gpuRenderer,
                    screen_resolution: fp.screenResolution,
                    available_resolution: fp.availableResolution,
                    device_pixel_ratio: fp.devicePixelRatio,
                    color_depth: fp.colorDepth,
                    network_effective_type: fp.networkEffectiveType,
                    client_lang: fp.language,
                    timezone: fp.timezone,
                  },
                }).catch(() => {});
              }
            }, { timeout: 2000 });
          }

          // Only redirect to home on SIGNED_IN if the user is on an auth page.
          // This prevents tab-focus session refresh from hijacking deep routes.
          if (event === "SIGNED_IN") {
            const authRoutes = ["/login", "/signup"];
            if (authRoutes.includes(window.location.pathname)) {
              window.location.href = "/";
            }
          }
        } else {
          clearCurrentUserCache();
          clearAllSessionData();
          // Clear admin cache on sign out
          setIsAdmin(false);
          setIsAdminLoading(false);
          setAdminRole(null);
          setIsStudentModerator(false);
          setUsername(null);
          setUsernameLoaded(false);
          setAcademicLevelVerified(null);
        }

        // Analytics for sign in
        if (event === "SIGNED_IN" && currentUser) {
          chatHelpers
            .recordAnalytics({
              userId: currentUser.id,
              actionType: "view", // Valid: 'view', 'click', 'download', 'share', 'enroll', 'quiz_attempt'
              contentType: "course", // Valid: 'summary', 'quiz', 'course', 'video', 'file', 'news'
              metadata: {
                provider: currentUser.app_metadata?.provider || "email",
                event: "user_login",
              },
            })
            .catch(() => {});
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // ============================================
  // IDLE SESSION TIMEOUT (15 min admins, 2 hours users) with soft warning
  // ============================================
  useEffect(() => {
    if (!user) {
      setShowSessionWarning(false);
      return;
    }

    const timeoutMs = isAdmin ? ADMIN_IDLE_TIMEOUT_MS : USER_IDLE_TIMEOUT_MS;
    const warningMs = timeoutMs - SESSION_WARNING_BEFORE_MS;
    let lastActivityTime = Date.now();
    let warningShown = false;

    const resetActivityTimer = () => {
      lastActivityTime = Date.now();
      // Reset warning state when user becomes active again
      if (warningShown) {
        warningShown = false;
        setShowSessionWarning(false);
      }
    };

    const performLogout = async (reason: string) => {
      try {
        await supabase.auth.signOut({ scope: "local" });
        clearAllSessionData();
        setUser(null);
        setSession(null);
        setDisplayName(null);
        setAvatarUrl(null);
        setAcademicLevelVerified(null);
        setIsAdmin(false);
        setIsAdminLoading(false);
        setAdminRole(null);
        setIsStudentModerator(false);
        setBanStatus(null);
        setShowSessionWarning(false);
        clearCurrentUserCache();
        navigate("/login", {
          replace: true,
          state: { flashMessage: reason },
        });
      } catch {
        // Sign out failed silently
      }
    };

    const checkIdleTimeout = () => {
      const elapsed = Date.now() - lastActivityTime;

      // Show warning 5 minutes before timeout
      if (!warningShown && elapsed >= warningMs) {
        warningShown = true;
        setShowSessionWarning(true);
      }

      // Force logout at timeout
      if (elapsed >= timeoutMs) {
        performLogout("Session expired due to inactivity");
      }
    };

    // Register activity listeners
    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, resetActivityTimer, { passive: true });
    });

    // Check every minute
    const checkInterval = setInterval(checkIdleTimeout, IDLE_CHECK_INTERVAL_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, resetActivityTimer);
      });
      clearInterval(checkInterval);
    };
  }, [user, isAdmin, navigate, clearAllSessionData]);

  const updateDisplayName = useCallback(async (name: string) => {
    if (!user) throw new Error("No user logged in");
    
    // Sanitize display name: strip HTML, limit length
    const sanitizedName = name
      .replace(/<[^>]*>/g, '')
      .replace(/[<>"'&]/g, '')
      .trim()
      .slice(0, 100);
    
    if (sanitizedName.length < 1) {
      throw new Error("Display name cannot be empty");
    }
    
    const { error } = await supabase.auth.updateUser({
      data: { display_name: sanitizedName },
    });
    if (error) throw error;
    // Also update the profiles table to keep in sync
    await supabase
      .from("profiles")
      .upsert({ id: user.id, display_name: sanitizedName }, { onConflict: "id" });
    setDisplayName(sanitizedName);
  }, [user]);

  // Helper function to convert file to base64
  const fileToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = reader.result as string;
        // Remove the data URL prefix
        const base64Data = base64.split(",")[1];
        resolve(base64Data);
      };
      reader.onerror = (error) => reject(error);
    });
  }, []);

  const updateAvatar = useCallback(async (file: File) => {
    if (!user) throw new Error("No user logged in");

    // Convert file to base64
    const base64 = await fileToBase64(file);

    // Call upload-avatar Edge Function which updates both Cloudinary and database
    const { data, error } = await supabase.functions.invoke("upload-avatar", {
      body: {
        file: base64,
        fileName: file.name,
        contentType: file.type,
        folder: "avatars",
        resourceType: "image",
      },
    });

    if (error) {
      throw new Error(`Upload failed: ${error.message}`);
    }

    if (data.success && data.url) {
      // Update local state - the Edge Function already updated the database
      setAvatarUrl(data.url);
    } else {
      throw new Error("Upload failed");
    }
  }, [user, fileToBase64]);

  // Check if a user has a profile in the profiles table.
  // Used to prevent login for users who don't have a registered account.
  const checkProfileExists = useCallback(async (userId: string): Promise<boolean> => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", userId)
        .limit(1);
      if (error) throw error;
      return !!data?.length;
    } catch {
      // On error, deny login (fail closed) to prevent unauthorized access
      return false;
    }
  }, []);

  const checkBanStatus = useCallback(async (): Promise<BanStatus | null> => {
    try {
      const currentUser = await getCurrentUser();
      const { data, error } = await supabase.rpc('check_student_ban_status', {
        p_student_id: currentUser?.id || null
      });
      
      if (error || !data || data.length === 0) {
        setBanStatus(null);
        return null;
      }
      
      const status: BanStatus = {
        is_banned: data[0].is_banned,
        ban_type: data[0].ban_type,
        ban_reason: data[0].ban_reason,
        ban_expires_at: data[0].ban_expires_at,
        days_remaining: data[0].days_remaining,
        requires_admin: data[0].requires_admin_intervention
      };
      
      setBanStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<{ requires2FA: false; banStatus?: BanStatus }> => {
    // Client-side rate limit: 5 attempts per minute
    const rateCheck = checkRateLimit('login', 5, 60 * 1000);
    if (!rateCheck.allowed) {
      throw new Error(`Too many login attempts. Please try again in ${rateCheck.retryAfterSeconds} seconds.`);
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) throw error;

    // Clear rate limit on successful login
    resetRateLimit('login');
    
    if (data.user) {
      // CRITICAL: Verify that a profile exists for this user before allowing login.
      // This prevents users who only have a Supabase auth record (e.g. from a
      // failed OAuth auto-signup or orphaned auth user) from accessing the platform.
      const hasProfile = await checkProfileExists(data.user.id);
      if (!hasProfile) {
        await supabase.auth.signOut({ scope: 'local' });
        clearAllSessionData();
        throw new Error("الحساب غير موجود. يرجى إنشاء حساب جديد أولاً / No account found. Please sign up first.");
      }

      // Check if user is banned
      const { data: banData, error: banError } = await supabase.rpc('check_student_ban_status', {
        p_student_id: data.user.id
      });
      
      if (!banError && banData && banData.length > 0 && banData[0].is_banned) {
        const status: BanStatus = {
          is_banned: banData[0].is_banned,
          ban_type: banData[0].ban_type,
          ban_reason: banData[0].ban_reason,
          ban_expires_at: banData[0].ban_expires_at,
          days_remaining: banData[0].days_remaining,
          requires_admin: banData[0].requires_admin_intervention
        };

        // Keep the session — the global ban guard redirects to /banned
        // where the student can read the reason and submit an appeal.
        setBanStatus(status);
        setUser(data.user);
        setDisplayName(data.user ? getDisplayName(data.user) : null);
        return { requires2FA: false, banStatus: status };
      }
    }
    
    // Clear ban status on successful login
    setBanStatus(null);
    
    // Normal login flow
    setUser(data.user);
    setDisplayName(data.user ? getDisplayName(data.user) : null);

    // Stamp forensic-grade device fingerprint metadata (fire-and-forget, deferred)
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => {
        const fp = getDetailedFingerprint();
        supabase.auth.updateUser({
          data: {
            os: fp.os,
            browser: fp.browser,
            device_type: fp.deviceType,
            user_agent: fp.userAgent,
            cpu_cores: fp.cpuCores,
            device_memory: fp.deviceMemory,
            gpu_renderer: fp.gpuRenderer,
            screen_resolution: fp.screenResolution,
            available_resolution: fp.availableResolution,
            device_pixel_ratio: fp.devicePixelRatio,
            color_depth: fp.colorDepth,
            network_effective_type: fp.networkEffectiveType,
            client_lang: fp.language,
            timezone: fp.timezone,
          },
        }).catch(() => {});
      }, { timeout: 2000 });
    }

    return { requires2FA: false };
  }, [checkProfileExists, getDisplayName, clearAllSessionData]);

  const signUp = useCallback(async (email: string, password: string, metadata?: { full_name?: string, academic_level?: string, username?: string }) => {
    try {
      // Client-side rate limit: 3 attempts per 5 minutes
      const rateCheck = checkRateLimit('signup', 3, 5 * 60 * 1000);
      if (!rateCheck.allowed) {
        throw new Error(`Too many registration attempts. Please try again in ${rateCheck.retryAfterSeconds} seconds.`);
      }

      let res: Response;
      try {
        res = await fetch('/api/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            password,
            full_name: metadata?.full_name || '',
            academic_year: metadata?.academic_level || '',
          }),
        });
      } catch {
        throw new Error('NETWORK_ERROR');
      }

      if (!res.ok) {
        let errorMsg: string;
        try {
          const data = await res.json();
          errorMsg = data.error || 'Registration failed';
          if (data.hint) errorMsg += `\n\n${data.hint}`;
        } catch {
          errorMsg = 'API route not available locally. Try the live Vercel URL.';
        }
        throw new Error(errorMsg);
      }

      let data: any;
      try {
        data = await res.json();
      } catch {
        throw new Error('Invalid response from server.');
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw new Error('Account created but login failed. Please try signing in.');
      }

      // Stamp forensic-grade device fingerprint metadata on first login after signup (deferred)
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => {
          const fp = getDetailedFingerprint();
          supabase.auth.updateUser({
            data: {
              os: fp.os,
              browser: fp.browser,
              device_type: fp.deviceType,
              user_agent: fp.userAgent,
              cpu_cores: fp.cpuCores,
              device_memory: fp.deviceMemory,
              gpu_renderer: fp.gpuRenderer,
              screen_resolution: fp.screenResolution,
              available_resolution: fp.availableResolution,
              device_pixel_ratio: fp.devicePixelRatio,
              color_depth: fp.colorDepth,
              network_effective_type: fp.networkEffectiveType,
              client_lang: fp.language,
              timezone: fp.timezone,
            },
          }).catch(() => {});
        }, { timeout: 2000 });
      }

      return signInData;
    } catch (err: any) {
      if (err.message === 'NETWORK_ERROR') {
        throw new Error("Cannot connect to registration server. Make sure you're on the live Vercel URL (not localhost), or check your internet connection.");
      }
      if (err.message?.includes("JWT")) {
        throw new Error("Database authentication failed (JWT). Please contact support.");
      }
      throw err;
    }
  }, []);

  const signInWithGoogle = useCallback(async (mode?: "signin" | "signup") => {
    const desktopBridge = (window as any).alNazirDesktop;
    if (desktopBridge?.startAuth) {
      const authMode: "signin" | "signup" = mode === "signin" ? "signin" : "signup";
      try {
        sessionStorage.setItem("auth_mode", authMode);
      } catch { /* noop */ }
      await desktopBridge.startAuth();
      return;
    }
    // Redirect to the dedicated callback page (handles PKCE code exchange).
    const authMode: "signin" | "signup" = mode === "signin" ? "signin" : "signup";

    // Stamp the originating flow (login vs signup) so AuthCallbackPage can
    // enforce the strict account-existence rule after the OAuth round-trip.
    // sessionStorage survives the same-tab Google redirect; the redirect URL
    // mode query param is a redundant fallback in case the OAuth dance ever
    // lands in a fresh tab/context.
    const redirectUrl = new URL(`${window.location.origin}/auth/v1/callback`);
    redirectUrl.searchParams.set("auth_mode", authMode);
    if (new URLSearchParams(window.location.search).has("desktop") || sessionStorage.getItem("desktop_auth")) {
      redirectUrl.searchParams.set("desktop", "1");
    }
    try {
      sessionStorage.setItem("auth_mode", authMode);
    } catch {
      // sessionStorage unavailable (e.g. hardened private browsing) — the URL
      // query param still carries the flow through the redirect.
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: redirectUrl.toString(),
        skipBrowserRedirect: false,
        queryParams: {
          access_type: "offline",
          prompt: "select_account",
        },
      },
    });

    if (error) throw error;

    if (data?.url) {
      window.location.assign(data.url);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (user) {
      chatHelpers
        .recordAnalytics({
          userId: user.id,
          actionType: "view",
          contentType: "course",
          metadata: { event: "user_logout" },
        })
        .catch(console.error);
    }
    const { error } = await supabase.auth.signOut();
    clearAllSessionData();
    setShowSessionWarning(false);
    if (error) throw error;
  }, [user, clearAllSessionData]);

  const impersonateUser = useCallback((target: { id: string; email?: string | null; full_name?: string | null; academic_level?: string | null }) => {
    const fakeUser = {
      id: target.id,
      email: target.email || undefined,
      user_metadata: {
        full_name: target.full_name || '',
        academic_level: target.academic_level || '',
      },
      app_metadata: {},
      aud: 'authenticated',
      created_at: new Date().toISOString(),
      role: 'authenticated',
    } as unknown as User;
    setImpersonatedUser(fakeUser);
  }, []);

  const stopImpersonating = useCallback(() => {
    setImpersonatedUser(null);
  }, []);

  const toggleDevRole = useCallback(() => {
    setDevRoleOverride((prev) => {
      if (prev === null) return "student"; // default to student when first toggling
      if (prev === "student") return "admin";
      return null; // back to real role
    });
  }, []);

  const isImpersonating = !!impersonatedUser;
  const effectiveUser = import.meta.env.DEV && impersonatedUser ? impersonatedUser : user;

  // Dev role override logic: when devRoleOverride is set, it takes precedence over impersonation
  const effectiveIsAdmin = import.meta.env.DEV
    ? devRoleOverride === "admin"
      ? true
      : devRoleOverride === "student"
        ? false
        : impersonatedUser
          ? false
          : isAdmin
    : isAdmin;

  const effectiveAdminRole = import.meta.env.DEV
    ? devRoleOverride === "admin"
      ? adminRole
      : devRoleOverride === "student"
        ? null
        : impersonatedUser
          ? null
          : adminRole
    : adminRole;

  const effectiveIsStudentModerator = import.meta.env.DEV
    ? devRoleOverride === "student" || impersonatedUser
      ? false
      : isStudentModerator
    : isStudentModerator;
  const effectiveIsRoot = (effectiveUser?.id === ROOT_OWNER_ID) || isDeveloperEmail(effectiveUser?.email);
  const effectiveDisplayName = import.meta.env.DEV && impersonatedUser
    ? (impersonatedUser.user_metadata?.full_name as string) || impersonatedUser.email?.split('@')[0] || 'Impersonated User'
    : displayName;
  const effectiveUsername = import.meta.env.DEV && impersonatedUser
    ? ((impersonatedUser.user_metadata?.username as string) || null)
    : username;

  const contextValue = useMemo(
    () => ({
      user: effectiveUser,
      session: import.meta.env.DEV && impersonatedUser ? null : session,
      loading,
      isAdmin: effectiveIsAdmin,
      isAdminLoading,
      adminRole: effectiveAdminRole,
      isStudentModerator: effectiveIsStudentModerator,
      isRoot: effectiveIsRoot,
      displayName: effectiveDisplayName,
      avatarUrl,
      academicLevelVerified,
      username: effectiveUsername,
      usernameLoaded,
      updateUsername,
      // Ban System
      banStatus,
      checkBanStatus,
      updateDisplayName,
      updateAvatar,
      refreshAdminStatus,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      // Session security
      showSessionWarning,
      dismissSessionWarning,
      // Dev-only impersonation
      impersonatedUser,
      isImpersonating,
      impersonateUser,
      stopImpersonating,
      // Dev role override
      devRoleOverride,
      toggleDevRole,
    }),
    [
      effectiveUser, session, impersonatedUser, loading, effectiveIsAdmin,
      isAdminLoading, effectiveAdminRole, effectiveIsStudentModerator, effectiveIsRoot, effectiveDisplayName,
      avatarUrl, academicLevelVerified, effectiveUsername, usernameLoaded,
      updateUsername, banStatus, checkBanStatus, updateDisplayName, updateAvatar,
      refreshAdminStatus, signIn, signUp, signInWithGoogle, signOut,
      showSessionWarning, dismissSessionWarning, isImpersonating,
      impersonateUser, stopImpersonating, devRoleOverride, toggleDevRole,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
