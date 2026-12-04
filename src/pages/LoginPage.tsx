import { useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { ShieldAlert } from "lucide-react";
import { Logo } from "../components/Logo";

interface LoginPageProps {
  onNavigate: (page: string) => void;
}

const GoogleIcon = ({ light = false }: { light?: boolean }) => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    {!light && (
      <>
        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z" />
        <path fill="#FBBC05" d="M5.27 14.28A7.19 7.19 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.29a11.97 11.97 0 0 0 0 10.74l3.98-3.09z" />
        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.63l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
      </>
    )}
    {light && (
      <path
        fill="currentColor"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82zM12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24zM5.27 14.28A7.19 7.19 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.29a11.97 11.97 0 0 0 0 10.74l3.98-3.09zM12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.63l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    )}
  </svg>
);

function LoginPage({ onNavigate }: LoginPageProps) {
  const { signInWithGoogle } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [flashMessage] = useState<string | null>(
    (location.state as any)?.flashMessage || null
  );
  // Set by AuthCallbackPage when a Google sign-in attempt used an email
  // that never created an account (blocked before entering the platform).
  // AuthCallbackPage currently routes those users to /signup?notRegistered=1;
  // this banner remains here as a defensive safety net for any legacy/edge
  // redirects that still land on /login.
  const notRegistered = searchParams.get("notRegistered") === "1";
  const alreadyRegistered = searchParams.get("alreadyRegistered") === "1";

  // Navigation on login is handled by the auth state listener (hard reload via window.location.href)
  // to ensure a clean application mount and avoid stale state.

  const handleGoogleSignIn = async () => {
    try {
      setError("");
      setGoogleLoading(true);
      await signInWithGoogle("signin");
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setError(t("auth.googleError"));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] min-h-[calc(100vh-80px)] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background glow blobs */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 bg-amber-200/40 dark:bg-amber-500/40 blur-3xl rounded-full"></div>
      <div className="pointer-events-none absolute -bottom-32 -right-16 w-[28rem] h-[28rem] bg-orange-200/30 dark:bg-orange-500/30 blur-3xl rounded-full"></div>
      <div className="pointer-events-none absolute top-1/3 right-1/4 w-72 h-72 bg-yellow-100/50 dark:bg-yellow-500/50 blur-3xl rounded-full hidden sm:block"></div>

      {/* Glass card */}
      <div className="bg-card/95 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/80 shadow-2xl dark:shadow-none rounded-3xl p-8 max-w-md w-full relative z-10 transition-all duration-300 hover:shadow-amber-500/10">
        {/* Logo badge */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 shadow-lg dark:shadow-none shadow-blue-500/10 flex items-center justify-center">
          <Logo size={44} alt="Al-Nazir" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-foreground tracking-tight text-center mt-4">
          {t("auth.signInTitle")}
        </h1>
        <p className="text-sm text-muted-foreground text-center mb-6 mt-2">
          {t("auth.signInMessage")}
        </p>

        {notRegistered && (
          <div data-testid="not-registered-flash" className="mb-5 flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
            {t("auth.notRegistered")}
          </div>
        )}

        {alreadyRegistered && (
          <div data-testid="already-registered-flash" className="mb-5 flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
            {t("auth.alreadyRegistered")}
          </div>
        )}

        {flashMessage && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
            {flashMessage}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400 text-center">
            {error}
          </div>
        )}

        {/* Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading}
          className="w-full py-4 px-6 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold rounded-2xl shadow-lg dark:shadow-none shadow-amber-500/25 flex items-center justify-center gap-3 transition-all transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
        >
          {googleLoading ? (
            <span className="flex items-center gap-2">
              <span className="h-5 w-5 animate-spin rounded-full border-b-2 border-white" />
              {t("auth.connecting")}
            </span>
          ) : (
            <>
              <GoogleIcon light />
              <span>{t("auth.continueGoogle")}</span>
            </>
          )}
        </button>

        {/* Footer toggle link */}
        <p className="mt-6 text-center text-muted-foreground text-sm">
          {t("auth.dontHaveAccount")}{" "}
          <button
            type="button"
            onClick={() => onNavigate("signup")}
            className="text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 font-bold underline underline-offset-4 transition-colors"
          >
            {t("auth.signUpLink")}
          </button>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
