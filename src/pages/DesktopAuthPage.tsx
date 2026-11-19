import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";

const DESKTOP_AUTH_KEY = "desktop_auth";
// PKCE S256 challenge: base64url(SHA256(verifier)) — always 43 chars.
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;

// Entry point for the Windows desktop app sign-in flow. The app opens
// `${site}/auth/desktop?challenge=..&state=..` in the SYSTEM browser (Google
// blocks OAuth inside embedded webviews). This page stashes the app's PKCE
// challenge, then either reuses an existing browser session or starts the
// normal Google OAuth dance. AuthCallbackPage picks the flow back up via
// the `desktop_auth` sessionStorage flag and finishes by redirecting to
// al-nazir://auth?code=...&state=...
export default function DesktopAuthPage() {
  const { language, dir } = useLanguage();
  const { signInWithGoogle } = useAuth();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const ar = language === "ar";

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const challenge = searchParams.get("challenge") || "";
    const state = searchParams.get("state") || "";

    if (!CHALLENGE_RE.test(challenge) || !state || state.length > 256) {
      setError(
        ar
          ? "رابط غير صالح. ارجع لتطبيق الناظر وجرّب تسجيل الدخول من جديد."
          : "Invalid link. Go back to the Al-Nazir app and try signing in again."
      );
      return;
    }

    try {
      sessionStorage.setItem(
        DESKTOP_AUTH_KEY,
        JSON.stringify({ challenge, state })
      );
      // Same key AuthCallbackPage reads to enforce the strict sign-in gate.
      sessionStorage.setItem("auth_mode", "signin");
    } catch {
      setError(
        ar
          ? "المتصفح لا يسمح بالتخزين المؤقت. فعّل cookies للموقع وحاول مرة أخرى."
          : "Browser storage is unavailable. Enable cookies for this site and try again."
      );
      return;
    }

    const resume = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session) {
          // Already signed in on the web — hand straight to the callback
          // page which will mint the one-time code and deep-link back.
          window.location.replace(
            `${window.location.origin}/auth/v1/callback?auth_mode=signin`
          );
          return;
        }
        await signInWithGoogle("signin");
      } catch {
        setError(
          ar
            ? "تعذّر بدء تسجيل الدخول بجوجل. تأكد من اتصالك بالإنترنت وحاول مرة أخرى."
            : "Could not start Google sign-in. Check your connection and try again."
        );
      }
    };

    resume();
  }, [ar, searchParams, signInWithGoogle]);

  return (
    <div
      dir={dir}
      className="bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] min-h-[calc(100vh-80px)] flex items-center justify-center p-4"
    >
      <div className="bg-card/90 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/80 shadow-xl dark:shadow-none rounded-3xl p-8 max-w-sm w-full text-center flex flex-col items-center gap-4">
        {error ? (
          <>
            <p className="text-lg font-semibold text-red-700 dark:text-red-300">
              {ar ? "حصلت مشكلة" : "Something went wrong"}
            </p>
            <p className="text-sm text-amber-700/80 dark:text-amber-400/80">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-2.5 text-sm font-black text-white shadow-[0_8px_20px_rgba(37,99,235,0.4)] transition-transform hover:scale-[1.03] active:scale-95"
            >
              {ar ? "إعادة المحاولة" : "Retry"}
            </button>
          </>
        ) : (
          <>
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
            <p className="text-lg font-semibold text-amber-900 dark:text-amber-300">
              {ar
                ? "بنحوّلك لتسجيل الدخول بجوجل..."
                : "Redirecting you to Google sign-in..."}
            </p>
            <p className="text-sm text-amber-700/70 dark:text-amber-400/70">
              {ar
                ? "هيتم فتح حساب Google في المتصفح، وبعد الموافقة هترجع لتطبيق الناظر تلقائياً."
                : "Google sign-in will open in your browser — you'll be sent back to the app automatically."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
