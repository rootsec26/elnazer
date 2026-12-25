import { useCallback, useEffect, useRef, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import {
  ensureMyActivationProfile,
  submitStudentVerification,
} from "../lib/accountActivation";
import { isValidEgyptianPhone, phonesAreDifferent } from "../lib/egyptianPhone";
import { setMyUsername } from "../lib/usernameApi";
import { isUsernameInputValid, sanitizeUsernameInput } from "../lib/username";

// Fail-safe: if the code exchange hasn't produced a session within this window,
// force-redirect home so the user is never stuck on this screen.
const FAIL_SAFE_TIMEOUT_MS = 2500;
// The account-existence validation must never leave the user stranded; if it
// hasn't resolved within this window we fail OPEN (redirect home) so legitimate
// users are not blocked by a slow/transient DB error.
const VALIDATION_TIMEOUT_MS = 8000;
// auth.users.created_at is set when the account is first created. A Google
// OAuth round-trip lands seconds later, so a "fresh" auth user means this is
// a brand-new sign-up rather than a returning account.
const FRESH_AUTH_WINDOW_MS = 5 * 60 * 1000;

const AUTH_MODE_KEY = "auth_mode";
const PENDING_SIGNUP_USERNAME_KEY = "pending_signup_username";
// Set by /auth/desktop when the Windows app initiates sign-in in the system
// browser. Holds the app's PKCE challenge + state for the final handoff.
const DESKTOP_AUTH_KEY = "desktop_auth";
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;

interface DesktopAuthPending {
  challenge: string;
  state: string;
}

function readDesktopAuthPending(): DesktopAuthPending | null {
  try {
    const raw = sessionStorage.getItem(DESKTOP_AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.challenge === "string" &&
      CHALLENGE_RE.test(parsed.challenge) &&
      typeof parsed.state === "string" &&
      parsed.state.length > 0 &&
      parsed.state.length <= 256
    ) {
      return { challenge: parsed.challenge, state: parsed.state };
    }
    return null;
  } catch {
    return null;
  }
}

export default function AuthCallbackPage() {
  const { language, dir } = useLanguage();
  const [status, setStatus] = useState(
    language === "ar"
      ? "بنكمّل تسجيل الدخول..."
      : "Completing your sign-in..."
  );
  const completedRef = useRef(false);
  const sessionHandledRef = useRef(false);
  // Windows desktop handoff state — set when the `desktop_auth` flag was
  // stashed by /auth/desktop. desktopLink holds the al-nazir:// URL so the
  // fallback "open app" button works even if the auto-redirect is blocked.
  const [desktopLink, setDesktopLink] = useState<string | null>(null);
  const [desktopError, setDesktopError] = useState<string | null>(null);
  const [desktopBusy, setDesktopBusy] = useState(false);
  const desktopPendingRef = useRef<DesktopAuthPending | null>(null);
  const desktopSessionRef = useRef<Session | null>(null);

  // Mint a one-time code server-side and bounce to al-nazir://auth?code=..
  const completeDesktopSignIn = useCallback(
    async (session: Session, pending: DesktopAuthPending) => {
      desktopPendingRef.current = pending;
      desktopSessionRef.current = session;
      setDesktopBusy(true);
      setDesktopError(null);
      setStatus(
        language === "ar"
          ? "بنربط جلستك بتطبيق الناظر..."
          : "Linking your session to the Al-Nazir app..."
      );
      try {
        const res = await fetch("/api/auth/desktop/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ challenge: pending.challenge, session }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.code) {
          throw new Error(data?.error || "complete_failed");
        }
        const deepLink = `al-nazir://auth?code=${encodeURIComponent(
          data.code
        )}&state=${encodeURIComponent(pending.state)}`;
        setDesktopLink(deepLink);
        setDesktopBusy(false);
        // Hand off to the OS protocol handler. If the app isn't installed or
        // the browser blocks the redirect, the fallback UI below takes over.
        window.location.href = deepLink;
      } catch {
        setDesktopBusy(false);
        setDesktopError(
          language === "ar"
            ? "تعذّر إكمال تسجيل الدخول في التطبيق. تأكد إن التطبيق مثبّت ومفتوح، ثم حاول مرة أخرى."
            : "Could not finish signing in to the app. Make sure the app is installed and try again."
        );
      }
    },
    [language]
  );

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
        sessionStorage.removeItem(DESKTOP_AUTH_KEY);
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

    // Was this auth account created moments ago by the OAuth round-trip we are
    // currently handling? Returning users have an older auth.users.created_at.
    const isFreshAuthUser = (user: User): boolean => {
      const created = user.created_at ? new Date(user.created_at).getTime() : NaN;
      return Number.isFinite(created) && Date.now() - created < FRESH_AUTH_WINDOW_MS;
    };

    // Does this email already belong to a DIFFERENT auth account that has a
    // profile? profiles.email is client-editable, so we must NOT use it for
    // this gate. Instead resolve auth.users by email via the
    // find_user_ids_by_email RPC (self-email or admin only), then check whether any OTHER auth user id has a
    // profiles row. The on_auth_user_created trigger auto-creates a profiles
    // row for the user who just signed in, so we MUST exclude session.user.id
    // — otherwise every brand-new sign-up looks "already registered".
    const emailHasOtherProfile = async (user: User): Promise<boolean> => {
      if (!user.email) return false;
      const { data: authRows, error: authError } = await supabase.rpc(
        "find_user_ids_by_email",
        { p_email: user.email }
      );
      if (authError) throw authError;
      const otherIds = Array.from(
        new Set(
          (authRows || [])
            .map((row: any) => row.user_id as string | undefined)
            .filter((id): id is string => !!id && id !== user.id)
        )
      );
      if (otherIds.length === 0) return false;
      const { data: profileRows, error: profileError } = await supabase.rpc(
        "profile_ids_exist",
        { p_ids: otherIds }
      );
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
      let postSignupVerification = false;
      const freshAuthUser = isFreshAuthUser(session.user);
      // Read once up-front: for the Windows desktop handoff the captcha_ok
      // cookie lives in the app's session, not this browser — the captcha
      // gate is enforced server-side at /api/auth/desktop/exchange instead.
      const desktopPending = readDesktopAuthPending();

      // A just-created auth user is ALWAYS a new account, no matter which page
      // started the OAuth round-trip — the auth_mode flag can be lost across
      // the Google redirect, so we must not depend on it here. The only
      // question is whether this email is already tied to a DIFFERENT auth
      // account that has a profile. We run this duplicate check only for fresh
      // users so a slow/transient DB error can never lock out a returning
      // sign-in. A `null` result means the validation window elapsed — we fail
      // closed so unregistered users cannot slip through.
      let preExistingAccount = false;
      if (freshAuthUser) {
        try {
          const resolved = await Promise.race([
            emailHasOtherProfile(session.user).then((found) => ({ found }) as const),
            new Promise<null>((resolve) =>
              setTimeout(() => resolve(null), VALIDATION_TIMEOUT_MS)
            ),
          ]);
          if (resolved === null) {
            console.warn("Profile validation timed out; blocking sign-up for safety.");
            try {
              await supabase.auth.signOut();
            } catch {
              // Best-effort revoke
            }
            clearAuthMode();
            window.location.replace("/signup?notRegistered=1");
            return;
          }
          preExistingAccount = resolved.found;
        } catch {
          // DB validation failed — block sign-up so duplicates cannot be
          // created via a transient error.
          console.error("Profile existence check failed; blocking sign-up:", session.user?.email || session.user?.id);
          try {
            await supabase.auth.signOut();
          } catch {
            // Best-effort revoke
          }
          clearAuthMode();
          window.location.replace("/signup?notRegistered=1");
          return;
        }
      }

      // Reject re-registration: either a fresh account whose email is already
      // tied to another profile, or an established account re-using /signup.
      if ((freshAuthUser && preExistingAccount) || (!freshAuthUser && mode === "signup")) {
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

      // Brand-new account → verify the captcha cookie BEFORE creating the
      // profile. The cookie is HttpOnly, so the check happens server-side; on
      // failure the endpoint also best-effort deletes the orphaned auth user,
      // then we sign out and send them back to /signup.
      if (freshAuthUser && !preExistingAccount) {
        // Desktop handoff skips the cookie-based check here — the app forwards
        // its own captcha_ok cookie to /api/auth/desktop/exchange, which
        // validates it server-side before installing the session.
        if (!desktopPending) {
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
        }

        try {
          await ensureGoogleProfile(session.user);
        } catch (err) {
          console.error("Failed to create profile for new Google sign-up:", err);
        }

        // Apply the username chosen on /signup. If it was taken between the
        // availability check and the OAuth round-trip, the student can pick
        // another one later from Profile or the community page (username is
        // optional — there is no forced onboarding modal).
        try {
          const pendingUsername = sanitizeUsernameInput(
            sessionStorage.getItem(PENDING_SIGNUP_USERNAME_KEY) || ""
          );
          if (pendingUsername && isUsernameInputValid(pendingUsername)) {
            await setMyUsername(pendingUsername);
          }
        } catch (err) {
          console.error("Failed to apply pending signup username:", err);
        } finally {
          try {
            sessionStorage.removeItem(PENDING_SIGNUP_USERNAME_KEY);
          } catch {
            // best-effort
          }
        }

        // New student accounts start as pending and must complete WhatsApp
        // verification before accessing protected content.
        try {
          await ensureMyActivationProfile();
          let phones: { student_phone?: string; parent_phone?: string } | null = null;
          try {
            const raw = sessionStorage.getItem("pending_signup_phones");
            phones = raw ? JSON.parse(raw) : null;
          } catch {
            phones = null;
          }
          if (
            phones?.student_phone &&
            phones?.parent_phone &&
            isValidEgyptianPhone(phones.student_phone) &&
            isValidEgyptianPhone(phones.parent_phone) &&
            phonesAreDifferent(phones.student_phone, phones.parent_phone)
          ) {
            await submitStudentVerification(phones.student_phone, phones.parent_phone);
          }
        } catch (err) {
          console.error("Activation profile setup failed:", err);
        } finally {
          try {
            sessionStorage.removeItem("pending_signup_phones");
          } catch {
            // best-effort
          }
        }
        postSignupVerification = true;
      }

      // Windows desktop handoff: if /auth/desktop stashed a pending PKCE
      // challenge, hand the verified session to the app instead of going home.
      clearAuthMode();
      if (desktopPending) {
        await completeDesktopSignIn(session, desktopPending);
        return;
      }
      if (postSignupVerification) {
        // Signup is now a wizard at /signup — it resumes at the right step
        // for a signed-in user (draft in localStorage + activation row).
        window.location.replace("/signup");
        return;
      }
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
  }, [language, completeDesktopSignIn]);

  const retryDesktop = () => {
    if (desktopSessionRef.current && desktopPendingRef.current) {
      completeDesktopSignIn(desktopSessionRef.current, desktopPendingRef.current);
    }
  };

  // Desktop handoff UI: shown while minting the one-time code, after the
  // al-nazir:// redirect fires (fallback button), or on failure (retry).
  if (desktopLink || desktopError || desktopBusy) {
    return (
      <div
        dir={dir}
        className="bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] min-h-[calc(100vh-80px)] flex items-center justify-center p-4"
      >
        <div className="bg-card/90 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/80 shadow-xl dark:shadow-none rounded-3xl p-8 max-w-sm w-full text-center flex flex-col items-center gap-4">
          {desktopBusy ? (
            <>
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
              <p className="text-lg font-semibold text-amber-900 dark:text-amber-300">{status}</p>
            </>
          ) : desktopError ? (
            <>
              <p className="text-lg font-semibold text-red-700 dark:text-red-300">
                {language === "ar" ? "حصلت مشكلة" : "Something went wrong"}
              </p>
              <p className="text-sm text-amber-700/80 dark:text-amber-400/80">{desktopError}</p>
              <button
                onClick={retryDesktop}
                className="mt-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-2.5 text-sm font-black text-white shadow-[0_8px_20px_rgba(37,99,235,0.4)] transition-transform hover:scale-[1.03] active:scale-95"
              >
                {language === "ar" ? "إعادة المحاولة" : "Retry"}
              </button>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold text-amber-900 dark:text-amber-300">
                {language === "ar"
                  ? "تم تسجيل الدخول بنجاح!"
                  : "Signed in successfully!"}
              </p>
              <p className="text-sm text-amber-700/80 dark:text-amber-400/80">
                {language === "ar"
                  ? "لو التطبيق مفتوح المفروض يكون اتسجل دخولك تلقائياً. لو لسه، اضغط الزر ده:"
                  : "If the app is open you should already be signed in. Otherwise, tap the button below:"}
              </p>
              <a
                href={desktopLink || "#"}
                className="mt-2 inline-flex items-center justify-center rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-2.5 text-sm font-black text-white shadow-[0_8px_20px_rgba(37,99,235,0.4)] transition-transform hover:scale-[1.03] active:scale-95"
              >
                {language === "ar" ? "فتح تطبيق الناظر" : "Open Al-Nazir app"}
              </a>
              <p className="text-xs text-amber-700/60 dark:text-amber-400/60">
                {language === "ar"
                  ? "تقدر تقفل التبويب ده بعد ما التطبيق يفتح."
                  : "You can close this tab once the app opens."}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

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