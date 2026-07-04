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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminLoading, setIsAdminLoading] = useState(false);
  const [adminRole, setAdminRole] = useState<"super_admin" | "admin" | "doctor" | "viewer" | null>(null);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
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
  const verifyAdminStatus = useCallback(
    async (u: User | null, forceRefresh = false) => {
      if (!u) {
        setIsAdmin(false);
        setIsAdminLoading(false);
        return false;
      }

      // Guard against concurrent verifications
      if (verifyAdminStatus.currentPromise) {
        return verifyAdminStatus.currentPromise;
      }
      
      const promise = (async () => {
        const cacheKey = `admin_status_${u.id}`;
        const cacheExpiry = 1000 * 60 * 50; // 50 minutes

        // 1. Immediate check from metadata (Fastest)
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
        if (!forceRefresh && adminCache[u.id] !== undefined) {
          const cached = adminCache[u.id];
          if (isAdminInMetadata && !cached.isAdmin) {
            // Metadata says admin but cache says no, proceeding to verify
          } else {
            setIsAdmin(cached.isAdmin);
            setAdminRole(cached.role);
            setIsAdminLoading(false);
            return cached.isAdmin;
          }
        }



        if (isAdminInMetadata) {
          setIsAdmin(true);
          const roles = Array.isArray(userMetadataRole) ? userMetadataRole : [userMetadataRole];
          if (roles.includes("super_admin")) setAdminRole("super_admin");
          else if (roles.includes("admin")) setAdminRole("admin");
          else if (roles.includes("doctor")) setAdminRole("doctor");
          else if (roles.includes("viewer")) setAdminRole("viewer");
        }

        // 2. Background check from database (Reliable)
        // Each query is isolated so a failure (e.g. 500 on user_roles) doesn't
        // cascade and crash the entire admin check or trigger a page reload.
        setIsAdminLoading(true);

        try {
          let adminData: { role: string } | null = null;
          let adminError: any = null;
          let profileData: { role: string } | null = null;
          let profileError: any = null;
          let userRoleData: { role: string } | null = null;
          let userRoleError: any = null;

          try {
            const result = await supabase
              .from("admins")
              .select("role")
              .eq("user_id", u.id)
              .maybeSingle();
            adminData = result.data;
            adminError = result.error;
          } catch {
            // Silently skip
          }

          try {
            const result = await supabase
              .from("profiles")
              .select("role")
              .eq("id", u.id)
              .maybeSingle();
            profileData = result.data;
            profileError = result.error;
          } catch {
            // Silently skip
          }

          try {
            const result = await supabase
              .from("user_roles")
              .select("role")
              .eq("user_id", u.id)
              .maybeSingle();
            userRoleData = result.data;
            userRoleError = result.error;
          } catch (err) {
            console.error("AuthContext: Failed to fetch user_roles, defaulting to 'user' role:", err);
            userRoleData = null;
            userRoleError = null;
          }

          // Priority: user_roles > admins > profiles
          const roleFromUserRoles = userRoleData?.role as "super_admin" | "admin" | "doctor" | "viewer" | null || null;
          const isInUserRoles = !!userRoleData && !userRoleError;
          const isInAdminsTable = !!adminData && !adminError;
          const isAdminInProfile = profileData?.role === "admin" && !profileError;
          const isDbAdmin = isInUserRoles || isInAdminsTable || isAdminInProfile;
          const role = roleFromUserRoles || adminData?.role as "super_admin" | "admin" | "doctor" | "viewer" | null || null;

          setIsAdmin(isDbAdmin);
          setAdminRole(role);

          setAdminCache((prev) => ({ ...prev, [u.id]: { isAdmin: isDbAdmin, role } }));

          return isDbAdmin;
        } catch (err) {
          console.error("AuthContext: Database admin check failed, defaulting to non-admin:", err);
          setIsAdmin(false);
          setAdminRole(null);
          return false;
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
    return await verifyAdminStatus(freshUser, true); // Force refresh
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
        setDisplayName(currentUser ? getDisplayNameRef.current(currentUser) : null);

        // Set loading to false immediately - don't block on avatar loading
        setLoading(false);

        // Load avatar URL in background (non-blocking)
        if (currentUser) {
          // Set initial avatar from metadata first (instant)
          setAvatarUrl(currentUser.user_metadata?.avatar_url ?? null);

          // Then try to get from database in background
          supabase
            .from("profiles")
            .select("avatar_url")
            .eq("id", currentUser.id)
            .maybeSingle()
            .then(
              ({
                data: profileData,
                error,
              }: {
                data: { avatar_url: string | null } | null;
                error: unknown;
              }) => {
                if (!error && profileData?.avatar_url) {
                  setAvatarUrl(profileData.avatar_url);
                }
              }
            )
            .catch((err: unknown) => {
              console.warn("Failed to load avatar from database:", err);
            });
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
            verifyAdminStatusRef.current(currentUser);
          }

          // Redirect to home on SIGNED_IN, unless already on the auth callback page
          // (AuthCallbackPage handles its own redirect after code exchange).
          if (event === "SIGNED_IN" && !window.location.pathname.startsWith("/auth/callback") && !window.location.pathname.startsWith("/auth/v1/callback")) {
            navigate("/", { replace: true });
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

  const updateDisplayName = async (name: string) => {
    if (!user) throw new Error("No user logged in");
    const { error } = await supabase.auth.updateUser({
      data: { display_name: name },
    });
    if (error) throw error;
    setDisplayName(name);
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

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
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

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isAdminLoading,
        adminRole,
        displayName,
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
