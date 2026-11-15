import { useEffect, useRef, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";

// Fail-safe: if the code exchange hasn't produced a session within this window,
// force-redirect home so the user is never stuck on this screen.
const FAIL_SAFE_TIMEOUT_MS = 2500;
// The account-existence validation must never leave the user stranded; if it
// hasn't resolved within this window we fail OPEN (redirect home) so legitimate
// users are not blocked by a slow/transient DB error.
const VALIDATION_TIMEOUT_MS = 8000;

const AUTH_MODE_KEY = "auth_mode";

export default function AuthCallbackPage() {
  const { language, dir } = useLanguage();
  const [status, setStatus] = useState(
    language === "ar"
      ? "بنكمّل تسجيل الدخول..."
      : "Completing your sign-in..."
  );
  const completedRef = useRef(false);
  const sessionHandledRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    let failSafeTimer: ReturnType<typeof setTimeout> | null = null;
    let authSubscription: { unsubscribe: () => void } | null = null;

    const goHome = () => {
      if (!mounted || completedRef.current) return;
      completedRef.current = true;
      if (failSafeTimer) clearTimeout(failSafeTimer);
      if (authSubscription) authSubscription.unsubscribe();

      setStatus(
        language === "ar"
          ? "اكتمل تسجيل الدخول. بنعيدك..."
          : "Sign-in complete. Redirecting..."
      );

      // Hard navigation guarantees every layer (cookies, middleware, app
      // bootstrap) reads the freshly-persisted session on a clean load,
      // which eliminates the "stuck until manual refresh" bug.
      // Use window.location.origin to ensure we redirect to the current
      // environment (localhost or production) rather than a hardcoded URL.
      window.location.replace(window.location.origin + "/");
    };

    const clearAuthMode = () => {
      try {
        sessionStorage.removeItem(AUTH_MODE_KEY);
      } catch {
        // best-effort
      }
    };

    // Determine whether this OAuth return originated from /login (signin) or
    // /signup (signup). sessionStorage is the primary carrier (it survives the
    // same-tab Google redirect and cannot be stripped by Supabase's URL
    // cleanup); the redirect URL's `mode` query param is the fallback.
    // Anything unmarked defaults to "signin" (strict: block unregistered emails).
    const resolveAuthMode = (): "signin" | "signup" => {
      const urlMode = new URLSearchParams(window.location.search).get("auth_mode");
      let storedMode: string | null = null;
      try {
        storedMode = sessionStorage.getItem(AUTH_MODE_KEY);
      } catch {
        // best-effort
      }
      if (urlMode === "signup" || storedMode === "signup") return "signup";
      return "signin";
    };

    // Is this email a registered platform account? profiles.email is
    // client-editable, so we must NOT use it for this gate. Instead resolve
    // auth.users by email via all_users_view (auth-side data), then check
    // whether any of those auth user ids has a profiles row. The same email
    // can map to more than one auth user (e.g. Google created a fresh auth
    // user for an email that already had a password account), so we check all
    // matches with limit(1) — not maybeSingle — so a duplicate can't throw.
    const emailHasProfile = async (user: User): Promise<boolean> => {
      if (!user.email) return false;
      const { data: authRows, error: authError } = await supabase
        .from("all_users_view")
        .select("user_id")
        .eq("email", user.email)
        .limit(10);
      if (authError) throw authError;
      const authUserIds = (authRows || [])
        .map((row: any) => row.user_id as string | undefined)
        .filter((id): id is string => !!id);
      if (authUserIds.length === 0) return false;
      const { data: profileRows, error: profileError } = await supabase
        .from("profiles")
        .select("id")
        .in("id", authUserIds)
        .limit(1);
      if (profileError) throw profileError;
      return !!profileRows?.length;
    };

    // Defensive profile creation for brand-new Google sign-ups. The DB trigger
    // normally handles this; the upsert guarantees the record exists even if
    // the trigger is absent/misbehaving in a given environment.
    const ensureGoogleProfile = async (user: User) => {
      const meta: Record<string, any> = user.user_metadata || {};
      const firstName = meta.first_name as string | undefined;
      const lastName = meta.last_name as string | undefined;
      const fullName =
        (meta.full_name as string) ||
        (meta.name as string) ||
        (firstName && lastName ? `${firstName} ${lastName}` : null) ||
        user.email?.split("@")[0] ||
        null;
      const { error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: fullName,
            avatar_url: (meta.avatar_url as string) || null,
          },
          { onConflict: "id" }
        );
      if (error) throw error;
    };

    // Core gate: after the PKCE/hash exchange lands a session, apply the
    // strict sign-in vs. sign-up rule BEFORE entering the platform.
    const handleAuthenticatedSession = async (session: Session) => {
      if (!session.user || sessionHandledRef.current || completedRef.current) {
        return;
      }
      sessionHandledRef.current = true;
      // We have a session — the fail-safe is no longer needed; routing is
      // decided deterministically by the validation below.
      if (failSafeTimer) {
        clearTimeout(failSafeTimer);
        failSafeTimer = null;
      }

      const mode = resolveAuthMode();

      // Resolve profile existence. A `null` result means the validation/debounce
      // window elapsed — we FAIL OPEN rather than wrongly blocking a user.
      let exists = false;
      try {
        const resolved = await Promise.race([
          emailHasProfile(session.user).then((found) => ({ found }) as const),
          new Promise<null>((resolve) =>
            setTimeout(() => resolve(null), VALIDATION_TIMEOUT_MS)
          ),
        ]);
        if (resolved === null) {
          console.warn("Profile validation timed out; blocking sign-in for safety.");
          try {
            await supabase.auth.signOut();
          } catch {
            // Best-effort revoke
          }
          clearAuthMode();
          window.location.replace("/signup?notRegistered=1");
          return;
        }
        exists = resolved.found;
      } catch {
        // DB validation failed — block sign-in so unregistered users cannot
        // bypass the gate via a transient error.
        console.error("Profile existence check failed; blocking sign-in:", session.user?.email || session.user?.id);
        try {
          await supabase.auth.signOut();
        } catch {
          // Best-effort revoke
        }
        clearAuthMode();
        window.location.replace("/signup?notRegistered=1");
        return;
      }

      // Missing profile during a SIGN-IN → abort the sign-in session entirely.
      if (mode === "signin" && !exists) {
        setStatus(
          language === "ar"
            ? "الحساب غير موجود. بحوّلك لإنشاء حساب جديد..."
            : "Account not found. Redirecting to sign up..."
        );
        try {
          await supabase.auth.signOut();
        } catch {
          // Best-effort revoke; cookies are still cleared below by the app.
        }
        clearAuthMode();
        window.location.replace("/signup?notRegistered=1");
        return;
      }

      // Existing profile during a SIGN-UP → block re-registration, redirect
      // to sign-in so the user doesn't create a duplicate account.
      if (mode === "signup" && exists) {
        setStatus(
          language === "ar"
            ? "لديك حساب بالفعل على المنصة. بحوّلك لصفحة تسجيل الدخول..."
            : "An account with this email already exists. Redirecting to sign in..."
        );
        try {
          await supabase.auth.signOut();
        } catch {
          // Best-effort revoke
        }
        clearAuthMode();
        window.location.replace("/login?alreadyRegistered=1");
        return;
      }

      // New user during SIGN-UP → verify the captcha cookie BEFORE creating
      // the profile. The cookie is HttpOnly, so the check happens server-side;
      // on failure the endpoint also best-effort deletes the orphaned auth
      // user, then we sign out and send them back to /signup.
      if (mode === "signup" && !exists) {
        let captchaOk = false;
        try {
          const res = await fetch("/api/captcha/check", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ userId: session.user.id }),
          });
          const data = await res.json().catch(() => ({}));
          captchaOk = res.ok && data?.ok === true;
        } catch {
          captchaOk = false;
        }

        if (!captchaOk) {
          try {
            await supabase.auth.signOut();
          } catch {
            // Best-effort revoke
          }
          clearAuthMode();
          window.location.replace("/signup?error=captcha");
          return;
        }

        try {
          await ensureGoogleProfile(session.user);
        } catch (err) {
          console.error("Failed to create profile for new Google sign-up:", err);
        }
      }

      clearAuthMode();
      goHome();
    };

    // Fires the moment the PKCE/hash exchange lands a session.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (
        session &&
        (event === "SIGNED_IN" ||
          event === "INITIAL_SESSION" ||
          event === "TOKEN_REFRESHED")
      ) {
        handleAuthenticatedSession(session);
      }
    });
    authSubscription = subscription;

    // Instant check — covers sessions exchanged before this component mounted.
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!mounted) return;
        if (session) handleAuthenticatedSession(session);
      })
      .catch(() => {
        // Exchange failure falls through to the fail-safe redirect below.
      });

    // Absolute safety net: never leave the user waiting on this screen.
    failSafeTimer = setTimeout(goHome, FAIL_SAFE_TIMEOUT_MS);

    return () => {
      mounted = false;
      if (failSafeTimer) clearTimeout(failSafeTimer);
      if (authSubscription) authSubscription.unsubscribe();
    };
  }, [language]);

  return (
    <div
      dir={dir}
      className="bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] min-h-[calc(100vh-80px)] flex items-center justify-center p-4"
    >
      <div className="bg-card/90 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/80 shadow-xl dark:shadow-none rounded-3xl p-8 max-w-sm w-full text-center flex flex-col items-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
        <p className="text-lg font-semibold text-amber-900 dark:text-amber-300">{status}</p>
        <p className="text-sm text-amber-700/70 dark:text-amber-400/70">
          {language === "ar"
            ? "هيت إعادة توجيهك تلقائياً."
            : "This page will redirect you automatically."}
        </p>
      </div>
    </div>
  );
}