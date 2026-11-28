import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ReCAPTCHA from "react-google-recaptcha";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { ShieldAlert } from "lucide-react";
import { Logo } from "../components/Logo";
import { checkRateLimit } from "../utils/rateLimiter";
import { isValidEgyptianPhone, phonesAreDifferent } from "../lib/egyptianPhone";

interface SignUpPageProps {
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

function SignUpPage({ onNavigate }: SignUpPageProps) {
  const { signInWithGoogle } = useAuth();
  const { t, language } = useLanguage();
  const ar = language === "ar";
  const [searchParams] = useSearchParams();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [parentPhone, setParentPhone] = useState("");

  // Set by AuthCallbackPage when a Google sign-in attempt used an email that
  // has no account in the platform yet (blocked before entering).
  const notRegistered = searchParams.get("notRegistered") === "1";
  const captchaFailed = searchParams.get("error") === "captcha";

  const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as
    | string
    | undefined;
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const captchaRef = useRef<ReCAPTCHA>(null);

  const resetCaptcha = () => {
    setCaptchaToken(null);
    setCaptchaVerified(false);
    captchaRef.current?.reset();
  };

  // Navigation after signup is handled by the auth state listener.
  const handleGoogleSignIn = async () => {
    if (!captchaVerified) {
      setError(t("auth.captchaRequired"));
      return;
    }
    if (!isValidEgyptianPhone(studentPhone) || !isValidEgyptianPhone(parentPhone)) {
      setError(ar ? "أدخل رقم موبايل مصري صحيح للطالب وولي الأمر" : "Enter a valid Egyptian mobile number for student and parent");
      return;
    }
    if (!phonesAreDifferent(studentPhone, parentPhone)) {
      setError(ar ? "رقم الطالب لازم يكون مختلف عن رقم ولي الأمر" : "Student phone must differ from parent phone");
      return;
    }
    const rate = checkRateLimit("signup", 3, 5 * 60 * 1000);
    if (!rate.allowed) {
      setError(ar ? `محاولات تسجيل كثيرة. حاول بعد ${rate.retryAfterSeconds} ثانية` : `Too many signup attempts. Try again in ${rate.retryAfterSeconds}s`);
      return;
    }
    try {
      sessionStorage.setItem(
        "pending_signup_phones",
        JSON.stringify({ student_phone: studentPhone, parent_phone: parentPhone })
      );
    } catch {
      // sessionStorage unavailable — verification page can collect phones later.
    }
    try {
      setError("");
      setGoogleLoading(true);
      await signInWithGoogle("signup");
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setError(t("auth.googleError"));
    } finally {
      setGoogleLoading(false);
    }
  };

  // Widget solved → ask our server to verify the token. The button stays
  // disabled until the server confirms (signed HttpOnly cookie is set).
  const handleCaptchaChange = async (token: string | null) => {
    setCaptchaToken(token);
    setCaptchaVerified(false);
    if (!token) return;
    try {
      setCaptchaLoading(true);
      const res = await fetch("/api/recaptcha/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      const ok = res.ok && data?.ok === true;
      setCaptchaVerified(ok);
      if (!ok) {
        // Tokens are single-use — always reset the widget after a failure so
        // the user gets a fresh challenge instead of a stale green check.
        resetCaptcha();
        const reason = typeof data?.reason === "string" ? data.reason : "";
        setError(
          reason === "timeout-or-duplicate" || reason === "invalid-input-response"
            ? t("auth.captchaExpired")
            : t("auth.captchaError")
        );
      }
    } catch {
      resetCaptcha();
      setError(t("auth.captchaError"));
    } finally {
      setCaptchaLoading(false);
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
        <div className="mx-auto w-16 h-16 rounded-2xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 shadow-lg dark:shadow-none shadow-blue-500/10 flex items-center justify-center">
          <Logo size={44} alt="Al-Nazir" />
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-foreground tracking-tight text-center mt-4">
          {t("auth.signUpTitle")}
        </h1>
        <p className="text-sm text-muted-foreground text-center mb-6 mt-2">
          {t("auth.joinMessage")}
        </p>

        {notRegistered && (
          <div data-testid="not-registered-flash" className="mb-5 flex items-start gap-2 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-3 text-sm font-medium text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
            {t("auth.notRegistered")}
          </div>
        )}

        {captchaFailed && (
          <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-3 text-sm font-medium text-red-700 dark:text-red-400">
            <ShieldAlert className="h-5 w-5 flex-shrink-0 mt-0.5" />
            {t("auth.captchaError")}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400 text-center whitespace-pre-line">
            {error}
          </div>
        )}

        {/* Student + parent phones (required for WhatsApp activation) */}
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              {ar ? "رقم الطالب" : "Student phone"}
            </label>
            <input
              value={studentPhone}
              onChange={(e) => setStudentPhone(e.target.value)}
              inputMode="tel"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-300">
              {ar ? "رقم ولي الأمر" : "Parent phone"}
            </label>
            <input
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              inputMode="tel"
              dir="ltr"
              placeholder="01xxxxxxxxx"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {/* reCAPTCHA v2 — must be solved before Google sign-up is allowed */}
        {RECAPTCHA_SITE_KEY && (
          <div className="mb-4 flex justify-center" dir="ltr">
            <ReCAPTCHA
              ref={captchaRef}
              sitekey={RECAPTCHA_SITE_KEY}
              onChange={handleCaptchaChange}
              onExpired={() => {
                resetCaptcha();
                setError(t("auth.captchaExpired"));
              }}
            />
          </div>
        )}
        {captchaLoading && (
          <p className="mb-3 text-center text-xs text-muted-foreground">
            {t("auth.connecting")}
          </p>
        )}

        {/* Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading || !captchaVerified}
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
          {t("auth.alreadyHaveAccount")}{" "}
          <button
            type="button"
            onClick={() => onNavigate("login")}
            className="text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 font-bold underline underline-offset-4 transition-colors"
          >
            {t("auth.signInLink")}
          </button>
        </p>
      </div>
    </div>
  );
}

export default SignUpPage;
