import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import { useNavigate } from "react-router-dom";
import { User, Session, AuthChangeEvent } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { chatHelpers } from "../lib/supabase";
import { getCurrentUser, clearCurrentUserCache } from "../lib/currentUser";
import { getDetailedFingerprint, fetchGeoIp } from "../utils/deviceFingerprint";

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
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

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isAdminLoading: boolean;
  adminRole: "super_admin" | "admin" | "doctor" | "viewer" | null;
  displayName: string | null;
  avatarUrl: string | null;
  // Ban System
  banStatus: BanStatus | null;
  checkBanStatus: () => Promise<BanStatus | null>;
  updateDisplayName: (name: string) => Promise<void>;
  updateAvatar: (file: File) => Promise<void>;
  refreshAdminStatus: () => Promise<boolean>;
  signIn: (email: string, password: string) => Promise<{ requires2FA: false; banStatus?: BanStatus }>;
  signUp: (email: string, password: string, metadata?: { first_name?: string, last_name?: string, student_phone?: string, parent_phone?: string, academic_level?: string, full_name?: string }) => Promise<any>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  // Dev-only impersonation (localhost only)
  impersonatedUser: User | null;
  isImpersonating: boolean;
  impersonateUser: (target: { id: string; email?: string | null; full_name?: string | null; academic_level?: string | null }) => void;
  stopImpersonating: () => void;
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
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  // Dev-only impersonation (localhost)
  const [impersonatedUser, setImpersonatedUser] = useState<User | null>(null);
  // Ban status
  const [banStatus, setBanStatus] = useState<BanStatus | null>(null);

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

  // Centralized function to verify admin status with caching
  // Uses a single batched RPC call instead of 4+ separate queries
  const verifyAdminStatus = useCallback(
    async (u: User | null, forceRefresh = false): Promise<{ isAdmin: boolean; banStatus: BanStatus | null }> => {
      if (!u) {
        setIsAdmin(false);
        setIsAdminLoading(false);
        return { isAdmin: false, banStatus: null };
      }

      // Guard against concurrent verifications
      if (verifyAdminStatus.currentPromise) {
        return verifyAdminStatus.currentPromise;
      }
      
      const promise = (async () => {
        // 1. Immediate check from metadata (Fastest - no network)
        const userMetadataRole = u.user_metadata?.admin_role || u.user_metadata?.role;
        const appMetadataRole = u.app_metadata?.admin_role || u.app_metadata?.role;
        
        const checkRole = (role: any) => {
          if (!role) return false;
          if (Array.isArray(role)) {
            return role.some(r => r === "admin" || r === "super_admin" || r === "doctor" || r === "viewer");
          }
          return role === "admin" || role === "super_admin" || role === "doctor" || role === "viewer";
        };

        const isAdminInMetadata = checkRole(userMetadataRole) || checkRole(appMetadataRole);

        // Check memory cache first for instant response
        // Only use cache for non-admin users (admin role may change, always verify from DB)
        if (!forceRefresh && adminCache[u.id] !== undefined) {
          const cached = adminCache[u.id];
          // If cached as non-admin and metadata doesn't contradict, trust the cache
          if (!cached.isAdmin && !isAdminInMetadata) {
            setIsAdmin(false);
            setAdminRole(null);
            setIsAdminLoading(false);
            return { isAdmin: false, banStatus: null };
          }
          // If cached as admin, still proceed to RPC to get the LATEST role
          // (role may have been upgraded, e.g., admin -> super_admin)
        }

        if (isAdminInMetadata) {
          setIsAdmin(true);
          const roles = Array.isArray(userMetadataRole) ? userMetadataRole : [userMetadataRole];
          if (roles.includes("super_admin")) setAdminRole("super_admin");
          else if (roles.includes("admin")) setAdminRole("admin");
          else if (roles.includes("doctor")) setAdminRole("doctor");
          else if (roles.includes("viewer")) setAdminRole("viewer");
        }

        // 2. Single batched RPC call (replaces 4+ separate queries)
        // Fetches profile, role, and ban status in ONE database trip
        setIsAdminLoading(true);

        try {
          const { data: initialData, error: rpcError } = await supabase.rpc(
            "get_user_initial_data",
            { p_user_id: u.id }
          );

          if (rpcError) {
            console.error("AuthContext: RPC call failed, falling back to metadata-only:", rpcError);
            // Graceful fallback: rely on metadata if RPC fails
            setIsAdmin(isAdminInMetadata);
            setAdminRole(isAdminInMetadata ? (userMetadataRole as any) : null);
            return { isAdmin: isAdminInMetadata, banStatus: null };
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

          // Update admin state
          setIsAdmin(isDbAdmin || isAdminInMetadata);
          if (role) setAdminRole(role);
          else if (isAdminInMetadata) {
            const roles = Array.isArray(userMetadataRole) ? userMetadataRole : [userMetadataRole];
            if (roles.includes("super_admin")) setAdminRole("super_admin");
            else if (roles.includes("admin")) setAdminRole("admin");
            else if (roles.includes("doctor")) setAdminRole("doctor");
            else if (roles.includes("viewer")) setAdminRole("viewer");
          }

          // Update profile-derived state
          if (profile?.display_name) setDisplayName(profile.display_name);
          if (profile?.avatar_url) setAvatarUrl(profile.avatar_url);

          // Cache the result
          const finalIsAdmin = isDbAdmin || isAdminInMetadata;
          setAdminCache((prev) => ({ ...prev, [u.id]: { isAdmin: finalIsAdmin, role } }));

          return { isAdmin: finalIsAdmin, banStatus: detectedBanStatus };
        } catch (err) {
          console.error("AuthContext: Database check failed, defaulting to metadata:", err);
          setIsAdmin(isAdminInMetadata);
          setAdminRole(isAdminInMetadata ? (userMetadataRole as any) : null);
          return { isAdmin: isAdminInMetadata, banStatus: null };
        } finally {
          setIsAdminLoading(false);
        }
      })();

      verifyAdminStatus.currentPromise = promise;
      const result = await promise;
      verifyAdminStatus.currentPromise = null;
      return result;
    },
    [adminCache]
  );
  (verifyAdminStatus as any).currentPromise = null;

  // Public function to force refresh admin status
  const refreshAdminStatus = async () => {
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
  };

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
      } catch (err) {
        const isAbortError = err instanceof Error && err.name === 'AbortError';
        if (!isAbortError) {
          console.error("AuthContext: Initialization failed", err);
        }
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
            // verifyAdminStatus now includes ban check via batched RPC
            const result = await verifyAdminStatusRef.current(currentUser);
            
            // If user is banned (detected by verifyAdminStatus), force sign out
            if (result.banStatus?.is_banned) {
              await supabase.auth.signOut({ scope: "local" });
              setUser(null);
              setDisplayName(null);
              setAvatarUrl(null);
              setIsAdmin(false);
              setIsAdminLoading(false);
              setAdminRole(null);
              return;
            }
          }

          // Stamp forensic-grade device fingerprint on every session init.
          // Diffs every metric against stored raw_user_meta_data so any
          // missing or drifted value is corrected immediately.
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

          // Background Geo-IP stamping — never blocks the UI.
          // Only fires if IP metadata is missing or stale.
          if (!meta.ip_address || !meta.ip_city || !meta.ip_region || !meta.ip_isp) {
            fetchGeoIp().then((geoIp) => {
              if (geoIp?.ipAddress) {
                supabase.auth.updateUser({
                  data: {
                    ip_address: geoIp.ipAddress,
                    ip_city: geoIp.ipCity,
                    ip_region: geoIp.ipRegion,
                    ip_isp: geoIp.ipIsp,
                  },
                }).catch(() => {});
              }
            }).catch(() => {});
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
          // Clear admin cache on sign out
          setIsAdmin(false);
          setIsAdminLoading(false);
          setAdminRole(null);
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
            .catch(console.error);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // ============================================
  // IDLE SESSION TIMEOUT (15 minutes for admins)
  // ============================================
  useEffect(() => {
    if (!isAdmin || !user) return;

    let lastActivityTime = Date.now();
    let checkInterval: ReturnType<typeof setInterval>;

    const resetActivityTimer = () => {
      lastActivityTime = Date.now();
    };

    const checkIdleTimeout = () => {
      const elapsed = Date.now() - lastActivityTime;
      if (elapsed >= IDLE_TIMEOUT_MS) {
        // Admin has been idle for 15 minutes — force sign out
        (async () => {
          try {
            await supabase.auth.signOut({ scope: "local" });
            setUser(null);
            setDisplayName(null);
            setAvatarUrl(null);
            setIsAdmin(false);
            setIsAdminLoading(false);
            setAdminRole(null);
            setBanStatus(null);
            clearCurrentUserCache();
            navigate("/login", {
              replace: true,
              state: { flashMessage: "Session expired for security" },
            });
          } catch {
            // Sign out failed silently
          }
        })();
        return;
      }
    };

    // Register activity listeners
    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, resetActivityTimer, { passive: true });
    });

    // Check every minute
    checkInterval = setInterval(checkIdleTimeout, IDLE_CHECK_INTERVAL_MS);

    return () => {
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, resetActivityTimer);
      });
      clearInterval(checkInterval);
    };
  }, [isAdmin, user, navigate]);

  const updateDisplayName = async (name: string) => {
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
  };

  const updateAvatar = async (file: File) => {
    if (!user) throw new Error("No user logged in");

    try {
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
    } catch (error) {
      console.error("Error updating avatar:", error);
      throw error;
    }
  };

  // Helper function to convert file to base64
  const fileToBase64 = (file: File): Promise<string> => {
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
  };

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
    } catch (err) {
      console.error('Error checking ban status:', err);
      return null;
    }
  }, []);

  const signIn = async (email: string, password: string): Promise<{ requires2FA: false; banStatus?: BanStatus }> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    
    if (error) throw error;
    
    // Check if user is banned (before 2FA check)
    if (data.user) {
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
        
        setBanStatus(status);
        
        // Sign out immediately - don't allow login
        await supabase.auth.signOut({ scope: 'local' });
        
        // Return ban status to show error message
        return { requires2FA: false, banStatus: status };
      }
    }
    
    // Clear ban status on successful login
    setBanStatus(null);
    
    // Normal login flow
    setUser(data.user);
    setDisplayName(data.user ? getDisplayName(data.user) : null);

    // Stamp forensic-grade device fingerprint metadata (fire-and-forget)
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

    // Background Geo-IP stamping on login (fire-and-forget)
    fetchGeoIp().then((geoIp) => {
      if (geoIp?.ipAddress) {
        supabase.auth.updateUser({
          data: {
            ip_address: geoIp.ipAddress,
            ip_city: geoIp.ipCity,
            ip_region: geoIp.ipRegion,
            ip_isp: geoIp.ipIsp,
          },
        }).catch(() => {});
      }
    }).catch(() => {});

    return { requires2FA: false };
  };

  const signUp = async (email: string, password: string, metadata?: { full_name?: string, academic_level?: string }) => {
    try {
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

      // Stamp forensic-grade device fingerprint metadata on first login after signup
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

      // Background Geo-IP stamping on first login after signup (fire-and-forget)
      fetchGeoIp().then((geoIp) => {
        if (geoIp?.ipAddress) {
          supabase.auth.updateUser({
            data: {
              ip_address: geoIp.ipAddress,
              ip_city: geoIp.ipCity,
              ip_region: geoIp.ipRegion,
              ip_isp: geoIp.ipIsp,
            },
          }).catch(() => {});
        }
      }).catch(() => {});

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
  };

  const signInWithGoogle = async () => {
    // Redirect to the dedicated callback page (handles PKCE code exchange)
    const redirectTo = `${window.location.origin}/auth/v1/callback`;
    const fp = getDetailedFingerprint();

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: false,
        queryParams: {
          access_type: "offline",
          prompt: "select_account",
        },
        // The OAuth redirect loses this data, so the onAuthStateChange listener
        // will stamp fresh metadata after the callback completes.
      },
    });

    if (error) throw error;

    if (data?.url) {
      window.location.assign(data.url);
    }
  };

  const signOut = async () => {
    if (user) {
      chatHelpers
        .recordAnalytics({
          userId: user.id,
          actionType: "view", // Valid: 'view', 'click', 'download', 'share', 'enroll', 'quiz_attempt'
          contentType: "course", // Valid: 'summary', 'quiz', 'course', 'video', 'file', 'news'
          metadata: { event: "user_logout" },
        })
        .catch(console.error);
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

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

  const isImpersonating = !!impersonatedUser;
  const effectiveUser = import.meta.env.DEV && impersonatedUser ? impersonatedUser : user;
  const effectiveIsAdmin = import.meta.env.DEV && impersonatedUser ? false : isAdmin;
  const effectiveAdminRole = import.meta.env.DEV && impersonatedUser ? null : adminRole;
  const effectiveDisplayName = import.meta.env.DEV && impersonatedUser
    ? (impersonatedUser.user_metadata?.full_name as string) || impersonatedUser.email?.split('@')[0] || 'Impersonated User'
    : displayName;

  return (
    <AuthContext.Provider
      value={{
        user: effectiveUser,
        session: import.meta.env.DEV && impersonatedUser ? null : session,
        loading,
        isAdmin: effectiveIsAdmin,
        isAdminLoading,
        adminRole: effectiveAdminRole,
        displayName: effectiveDisplayName,
        avatarUrl,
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
        // Dev-only impersonation
        impersonatedUser,
        isImpersonating,
        impersonateUser,
        stopImpersonating,
      }}
    >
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
