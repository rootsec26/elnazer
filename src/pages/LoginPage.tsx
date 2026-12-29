import { useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { ShieldAlert, GraduationCap, LineChart, ShieldCheck } from "lucide-react";
import { Logo } from "../components/Logo";
import { AUTH_SURFACE as A } from "../lib/authSurface";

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
  const { t, language } = useLanguage();
  const ar = language === "ar";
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

  const features = ar
    ? [
        { icon: GraduationCap, text: "مسارات دراسية تفاعلية لكل المراحل" },
        { icon: LineChart, text: "تابع تقدمك ونتائجك لحظة بلحظة" },
        { icon: ShieldCheck, text: "حساب آمن ومفعّل بعد التحقق" },
      ]
    : [
        { icon: GraduationCap, text: "Interactive tracks for every stage" },
        { icon: LineChart, text: "Track your progress and results live" },
        { icon: ShieldCheck, text: "Secure account activated after verification" },
      ];

  return (
    <div className={A.page}>
      <div className={A.glowAmber} />
      <div className={A.glowAmber2} />
      <div className={A.glowBlue} />

      <div className={A.splitShell}>
        {/* Brand panel — desktop only */}
        <aside className={A.brandPanel}>
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white/70 backdrop-blur dark:border-white/10 dark:bg-white/[0.04]">
            <Logo size={44} alt="Al-Nazir" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {ar ? "منصة " : ""}
              <span className="bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent dark:from-amber-300 dark:to-orange-400">
                {ar ? "الناظر" : "Al-Nazir"}
              </span>
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
              {ar
                ? "رفيقك الذكي في الرحلة الدراسية — دروس، ملخصات، واختبارات في مكان واحد."
                : "Your smart study companion — lessons, summaries and quizzes in one place."}
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10">
                  <Icon className="h-[18px] w-[18px] text-amber-500 dark:text-amber-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>

        {/* Form card */}
        <div className={A.card}>
          <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white/70 lg:hidden dark:border-white/10 dark:bg-white/[0.04]">
            <Logo size={38} alt="Al-Nazir" />
          </div>

          <h2 className="text-center text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
            {t("auth.signInTitle")}
          </h2>
          <p className="mt-1.5 mb-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("auth.signInMessage")}
          </p>

          {notRegistered && (
            <div data-testid="not-registered-flash" className={A.warnBox}>
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <span>{t("auth.notRegistered")}</span>
            </div>
          )}

          {alreadyRegistered && (
            <div data-testid="already-registered-flash" className={A.warnBox}>
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <span>{t("auth.alreadyRegistered")}</span>
            </div>
          )}

          {flashMessage && (
            <div className={`${A.warnBox} mb-5`}>
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <span>{flashMessage}</span>
            </div>
          )}

          {error && <div className={`${A.errorBox} mb-5`}>{error}</div>}

          {/* Google Sign-In */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-3.5 text-sm font-black text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:hover:border-white/20 dark:hover:bg-white/[0.1]"
          >
            {googleLoading ? (
              <span className="flex items-center gap-2">
                <span className="h-5 w-5 animate-spin rounded-full border-b-2 border-amber-400" />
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
          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {t("auth.dontHaveAccount")}{" "}
            <button
              type="button"
              onClick={() => onNavigate("signup")}
              className="font-bold text-amber-600 underline underline-offset-4 transition-colors hover:text-amber-500 dark:text-amber-300 dark:hover:text-amber-200"
            >
              {t("auth.signUpLink")}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
