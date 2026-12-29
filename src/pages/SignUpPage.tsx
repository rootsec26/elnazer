import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ReCAPTCHA from "react-google-recaptcha";
import {
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  LineChart,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { Logo } from "../components/Logo";
import { checkRateLimit } from "../utils/rateLimiter";
import {
  formatEgyptianPhoneForDisplay,
  isValidEgyptianPhone,
  normalizeEgyptianPhone,
  phonesAreDifferent,
} from "../lib/egyptianPhone";
import {
  ensureMyActivationProfile,
  fetchMyActivationStatus,
  submitStudentVerification,
} from "../lib/accountActivation";
import { checkUsernameAvailability, setMyUsername } from "../lib/usernameApi";
import { normalizeUsername, isUsernameInputValid } from "../lib/username";
import { supabase } from "../lib/supabase";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { AUTH_SURFACE as A } from "../lib/authSurface";

interface SignUpPageProps {
  onNavigate: (page: string) => void;
}

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.27 14.28A7.19 7.19 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.63H1.29a11.97 11.97 0 0 0 0 10.74l3.98-3.09z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.69 1.29 6.63l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z" />
  </svg>
);

// Wizard draft persisted in localStorage so a refresh / desktop handoff
// resumes at the same step. The DB (save_signup_draft) is the real store.
interface WizardDraft {
  step: number;
  fullName: string;
  academicLevel: string;
  username: string;
  studentPhone: string;
  parentPhone: string;
}
const DRAFT_KEY = "signup_wizard_draft";
const TOTAL_STEPS = 4;

function loadDraft(): WizardDraft {
  const empty: WizardDraft = { step: 1, fullName: "", academicLevel: "", username: "", studentPhone: "", parentPhone: "" };
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return { ...empty, ...(parsed as Partial<WizardDraft>), step: Math.min(Math.max(1, Number(parsed.step) || 1), TOTAL_STEPS) };
  } catch {
    return empty;
  }
}

function saveDraft(d: WizardDraft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch { /* best-effort */ }
}

async function saveSignupDraftRpc(d: WizardDraft): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("save_signup_draft", {
    p_full_name: d.fullName || null,
    p_academic_level: d.academicLevel || null,
    p_student_phone: d.studentPhone ? normalizeEgyptianPhone(d.studentPhone) : null,
    p_parent_phone: d.parentPhone ? normalizeEgyptianPhone(d.parentPhone) : null,
  });
  if (error) return { ok: false, error: error.message };
  const obj = data as { success?: boolean; error?: string } | null;
  if (obj && obj.success === false) return { ok: false, error: String(obj.error ?? "unknown") };
  return { ok: true };
}

function Stepper({ step, ar }: { step: number; ar: boolean }) {
  const labels = ar ? ["حساب جوجل", "البيانات الدراسية", "أرقام التواصل", "المراجعة"] : ["Google", "Academics", "Phones", "Review"];
  return (
    <div className="mb-6">
      <div className="flex items-center">
        {labels.map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const active = n === step;
          return (
            <div key={n} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black transition-all ${
                    done
                      ? "bg-emerald-500 text-white"
                      : active
                        ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/30"
                        : "border border-slate-200 bg-slate-50 text-slate-400 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-500"
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : n}
                </div>
                <span className={`mt-1.5 hidden text-[10px] font-bold sm:block ${active ? "text-amber-600 dark:text-amber-300" : "text-slate-400 dark:text-slate-500"}`}>
                  {label}
                </span>
              </div>
              {n < labels.length && (
                <div className={`mx-1 mb-4 h-1 flex-1 rounded-full transition-all ${n < step ? "bg-emerald-400/70" : "bg-slate-200 dark:bg-white/10"}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SignUpPage({ onNavigate }: SignUpPageProps) {
  const { signInWithGoogle, user } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";
  const [searchParams] = useSearchParams();

  const notRegistered = searchParams.get("notRegistered") === "1";
  const captchaFailed = searchParams.get("error") === "captcha";

  const RECAPTCHA_SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const captchaRef = useRef<ReCAPTCHA>(null);

  const [draft, setDraft] = useState<WizardDraft>(loadDraft);
  const [step, setStep] = useState(draft.step);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const { levelOptions } = useAcademicSystems();

  const update = useCallback((patch: Partial<WizardDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveDraft(next);
      return next;
    });
  }, []);

  // Resume: signed-in user -> pick up where the draft left off. If no draft
  // but activation row already has phones, jump to review.
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const status = await fetchMyActivationStatus();
        if (status.has_activation_row && status.student_phone && status.parent_phone) {
          update({
            studentPhone: status.student_phone,
            parentPhone: status.parent_phone,
          });
          setDraft((prev) => {
            const next = { ...prev, studentPhone: status.student_phone ?? prev.studentPhone, parentPhone: status.parent_phone ?? prev.parentPhone, step: Math.max(prev.step, 4) };
            saveDraft(next);
            return next;
          });
          setStep((s) => Math.max(s, 4));
        }
      } catch { /* best-effort */ }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Username availability check (debounced)
  useEffect(() => {
    const normalized = normalizeUsername(draft.username);
    if (!normalized || normalized.length < 3) {
      setUsernameStatus(draft.username ? "invalid" : "idle");
      return;
    }
    if (!isUsernameInputValid(normalized)) {
      setUsernameStatus("invalid");
      return;
    }
    setUsernameStatus("checking");
    const timer = window.setTimeout(() => {
      checkUsernameAvailability(normalized)
        .then((ok) => setUsernameStatus(ok ? "available" : "taken"))
        .catch(() => setUsernameStatus("idle"));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [draft.username]);

  const resetCaptcha = () => {
    setCaptchaVerified(false);
    captchaRef.current?.reset();
  };

  const handleGoogleSignIn = async () => {
    if (!captchaVerified) {
      setError(ar ? "حل كابتشا التحقق الأول" : "Please complete the captcha first");
      return;
    }
    const rate = checkRateLimit("signup", 3, 5 * 60 * 1000);
    if (!rate.allowed) {
      setError(ar ? `محاولات تسجيل كثيرة. حاول بعد ${rate.retryAfterSeconds} ثانية` : `Too many signup attempts. Try again in ${rate.retryAfterSeconds}s`);
      return;
    }
    try {
      sessionStorage.setItem("pending_signup_phones", JSON.stringify({
        student_phone: draft.studentPhone,
        parent_phone: draft.parentPhone,
      }));
      sessionStorage.setItem("pending_signup_username", draft.username);
    } catch { /* best-effort */ }
    try {
      setError("");
      setGoogleLoading(true);
      await signInWithGoogle("signup");
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setError(ar ? "تعذر تسجيل الدخول، حاول مرة أخرى" : "Sign-in failed, please try again");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleCaptchaChange = async (token: string | null) => {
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
        resetCaptcha();
        setError(ar ? "انتهت صلاحية الكابتشا — حلها تاني" : "Captcha expired — please solve again");
      }
    } catch {
      resetCaptcha();
      setError(ar ? "تعذر التحقق من الكابتشا" : "Captcha verification failed");
    } finally {
      setCaptchaLoading(false);
    }
  };

  // ---------- step validation ----------
  const step2Valid =
    draft.fullName.trim().length >= 3 &&
    !!draft.academicLevel &&
    usernameStatus === "available";

  const step3Valid =
    isValidEgyptianPhone(draft.studentPhone) &&
    isValidEgyptianPhone(draft.parentPhone) &&
    phonesAreDifferent(draft.studentPhone, draft.parentPhone);

  const goNext = async () => {
    setError("");
    if (step === 1 && !user) return; // must complete Google first
    if (step === 2) {
      if (!step2Valid) {
        setError(
          !draft.fullName.trim() ? (ar ? "اكتب اسمك الكامل" : "Enter your full name")
          : !draft.academicLevel ? (ar ? "اختار الصف الدراسي" : "Select your grade")
          : usernameStatus === "taken" ? (ar ? "اسم المستخدم ده محجوز — جرّب غيره" : "Username is taken — try another")
          : (ar ? "تأكد إن اسم المستخدم بالإنجليزي/أرقام ومتاح" : "Username must be english/numbers and available")
        );
        return;
      }
      setBusy(true);
      try {
        const res = await saveSignupDraftRpc(draft);
        if (!res.ok) throw new Error(res.error);
        if (draft.username) {
          try { await setMyUsername(normalizeUsername(draft.username)); } catch (e) { console.error("username apply failed", e); }
        }
        update({ step: 3 });
        setStep(3);
      } catch (e) {
        setError(ar ? `تعذر حفظ البيانات: ${(e as Error).message}` : `Failed to save: ${(e as Error).message}`);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 3) {
      if (!step3Valid) {
        setError(ar ? "أدخل رقم موبايل مصري صحيح ومختلف للطالب وولي الأمر" : "Enter valid, different Egyptian mobile numbers");
        return;
      }
      setBusy(true);
      try {
        await ensureMyActivationProfile();
        const res = await saveSignupDraftRpc(draft);
        if (!res.ok) throw new Error(res.error);
        update({ step: 4 });
        setStep(4);
      } catch (e) {
        setError(ar ? `تعذر حفظ الأرقام: ${(e as Error).message}` : `Failed to save phones: ${(e as Error).message}`);
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step === 4) {
      await submitRequest();
    }
  };

  const submitRequest = async () => {
    setBusy(true);
    setError("");
    try {
      const s = normalizeEgyptianPhone(draft.studentPhone)!;
      const p = normalizeEgyptianPhone(draft.parentPhone)!;
      await submitStudentVerification(s, p);
      try { localStorage.removeItem(DRAFT_KEY); } catch { /* best-effort */ }
      window.location.assign("/verify-account");
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? "";
      setError(
        msg.includes("student_phone_taken")
          ? (ar ? "رقم الطالب مستخدم في حساب آخر" : "Student phone already used")
          : msg.includes("phones_must_differ")
            ? (ar ? "رقم الطالب لازم يكون مختلف عن رقم ولي الأمر" : "Phones must differ")
            : ar ? `فشل إرسال الطلب: ${msg || "خطأ غير معروف"}` : `Submit failed: ${msg || "unknown error"}`
      );
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    if (step <= 1) return;
    const next = step - 1;
    update({ step: next });
    setStep(next);
    setError("");
  };

  const levelLabel = (key: string) => {
    const opt = levelOptions.find((o) => o.value === key);
    return opt ? (ar ? opt.ar : opt.en) : key;
  };

  const email = user?.email ?? "";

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

  const backBtn =
    "flex-1 rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]";
  const nextBtn = `${A.primaryBtnSm} flex-[2]`;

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
              {ar ? "ابدأ رحلتك في " : "Start your journey on "}
              <span className="bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent dark:from-amber-300 dark:to-orange-400">
                {ar ? "الناظر" : "Al-Nazir"}
              </span>
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
              {ar
                ? "سجّل حسابك في دقائق — وكمّل تفعيلك بواتساب عشان تفتح كل مميزات المنصة."
                : "Create your account in minutes — then verify via WhatsApp to unlock everything."}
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

        {/* Wizard card */}
        <div className={A.card}>
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white/70 lg:hidden dark:border-white/10 dark:bg-white/[0.04]">
            <Logo size={38} alt="Al-Nazir" />
          </div>

          <Stepper step={step} ar={ar} />

          {notRegistered && step === 1 && (
            <div className={`${A.warnBox} mb-4`}>
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <span>{ar ? "الحساب ده مش مسجل في المنصة — سجّل حساب جديد" : "This account is not registered — sign up below"}</span>
            </div>
          )}
          {captchaFailed && step === 1 && (
            <div className={`${A.errorBox} mb-4 flex items-start gap-2 text-right`}>
              <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0" />
              <span>{ar ? "فشل التحقق — حاول تاني" : "Verification failed — try again"}</span>
            </div>
          )}
          {error && <div className={`${A.errorBox} mb-4 whitespace-pre-line`}>{error}</div>}

          {/* STEP 1 — Google account */}
          {step === 1 && !user && (
            <div className="space-y-4">
              <div className="text-center">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  {ar ? "أنشئ حسابك" : "Create your account"}
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  {ar
                    ? "سجّل بحساب جوجل حقيقي ومفعّل — ده حسابك الأساسي في المنصة"
                    : "Sign in with a real, active Google account — it's your main platform account"}
                </p>
              </div>

              {RECAPTCHA_SITE_KEY && (
                <div className="flex justify-center" dir="ltr">
                  <ReCAPTCHA
                    ref={captchaRef}
                    sitekey={RECAPTCHA_SITE_KEY}
                    onChange={handleCaptchaChange}
                    onExpired={() => { resetCaptcha(); setError(ar ? "انتهت صلاحية الكابتشا" : "Captcha expired"); }}
                  />
                </div>
              )}
              {captchaLoading && <p className="text-center text-xs text-slate-500 dark:text-slate-400">{ar ? "جاري التحقق..." : "Verifying..."}</p>}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || !captchaVerified}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-3.5 text-sm font-black text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.06] dark:text-white dark:hover:border-white/20 dark:hover:bg-white/[0.1]"
              >
                {googleLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-5 w-5 animate-spin rounded-full border-b-2 border-amber-400" />
                    {ar ? "جاري الاتصال..." : "Connecting..."}
                  </span>
                ) : (
                  <>
                    <GoogleIcon />
                    <span>{ar ? "المتابعة بحساب Google" : "Continue with Google"}</span>
                  </>
                )}
              </button>

              <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                {ar ? "عندك حساب بالفعل؟ " : "Already have an account? "}
                <button type="button" onClick={() => onNavigate("login")} className="font-bold text-amber-600 underline underline-offset-4 transition-colors hover:text-amber-500 dark:text-amber-300 dark:hover:text-amber-200">
                  {ar ? "سجّل دخول" : "Sign in"}
                </button>
              </p>
            </div>
          )}

          {/* STEP 1 done / signed in */}
          {step === 1 && user && (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200" dir="ltr">{email}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{ar ? "تم ربط حساب جوجل بنجاح" : "Google account linked"}</p>
              <button type="button" onClick={goNext} className={A.primaryBtn}>
                {ar ? "التالي" : "Next"} <ArrowLeft className="inline h-4 w-4" />
              </button>
            </div>
          )}

          {/* STEP 2 — academic data */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className={A.label}>
                  {ar ? "الاسم الكامل" : "Full name"}
                </label>
                <input
                  value={draft.fullName}
                  onChange={(e) => update({ fullName: e.target.value })}
                  placeholder={ar ? "مثال: أحمد محمد علي" : "e.g. Ahmed Mohamed Ali"}
                  className={A.input}
                />
              </div>
              <div>
                <label className={A.label}>
                  {ar ? "الصف الدراسي / الدفعة" : "Grade / Batch"}
                </label>
                <select
                  value={draft.academicLevel}
                  onChange={(e) => update({ academicLevel: e.target.value })}
                  className={A.input}
                >
                  <option value="">{ar ? "— اختار —" : "— Select —"}</option>
                  {levelOptions.map((o) => (
                    <option key={o.value} value={o.value}>{ar ? o.ar : o.en}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={A.label}>
                  {ar ? "اسم المستخدم (@username)" : "Username (@username)"}
                </label>
                <div className="relative" dir="ltr">
                  <span className="absolute start-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">@</span>
                  <input
                    value={draft.username}
                    onChange={(e) => update({ username: e.target.value.replace(/\s/g, "") })}
                    placeholder="username_123"
                    className="w-full rounded-xl border border-slate-200 bg-white py-3 ps-8 pe-11 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-amber-400/60 dark:focus:ring-amber-400/20"
                  />
                  <span className="absolute end-4 top-1/2 -translate-y-1/2">
                    {usernameStatus === "checking" && <Loader2 className="h-4 w-4 animate-spin text-slate-400 dark:text-slate-500" />}
                    {usernameStatus === "available" && <CheckCircle2 className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                    {usernameStatus === "taken" && <ShieldAlert className="h-4 w-4 text-red-500 dark:text-red-400" />}
                    {usernameStatus === "invalid" && <ShieldAlert className="h-4 w-4 text-amber-500 dark:text-amber-400" />}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {ar ? "إنجليزي/أرقام و _ بس — من غير مسافات" : "English/numbers and _ only — no spaces"}
                </p>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={goBack} className={backBtn}>
                  {ar ? "رجوع" : "Back"}
                </button>
                <button type="button" onClick={goNext} disabled={busy || !step2Valid} className={nextBtn}>
                  {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : ar ? "حفظ ومتابعة" : "Save & continue"}
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — phones */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {ar ? "الأرقام بتتحفظ في حسابك فوراً — مش بتضيع لو قفلت الصفحة" : "Numbers are saved to your account instantly — they won't be lost if you close the page"}
              </p>
              <div>
                <label className={A.label}>
                  {ar ? "رقم موبايل الطالب (واتساب)" : "Student phone (WhatsApp)"}
                </label>
                <input
                  value={draft.studentPhone}
                  onChange={(e) => update({ studentPhone: e.target.value })}
                  inputMode="tel"
                  dir="ltr"
                  placeholder="01xxxxxxxxx"
                  className={`${A.input} font-mono`}
                />
                {draft.studentPhone && !isValidEgyptianPhone(draft.studentPhone) && (
                  <p className="mt-1 text-[11px] text-red-500 dark:text-red-400">{ar ? "رقم مصري غير صحيح" : "Invalid Egyptian number"}</p>
                )}
              </div>
              <div>
                <label className={A.label}>
                  {ar ? "رقم ولي الأمر" : "Parent phone"}
                </label>
                <input
                  value={draft.parentPhone}
                  onChange={(e) => update({ parentPhone: e.target.value })}
                  inputMode="tel"
                  dir="ltr"
                  placeholder="01xxxxxxxxx"
                  className={`${A.input} font-mono`}
                />
                {draft.parentPhone && !isValidEgyptianPhone(draft.parentPhone) && (
                  <p className="mt-1 text-[11px] text-red-500 dark:text-red-400">{ar ? "رقم مصري غير صحيح" : "Invalid Egyptian number"}</p>
                )}
                {step3Valid === false && isValidEgyptianPhone(draft.studentPhone) && isValidEgyptianPhone(draft.parentPhone) && !phonesAreDifferent(draft.studentPhone, draft.parentPhone) && (
                  <p className="mt-1 text-[11px] text-red-500 dark:text-red-400">{ar ? "رقم الطالب لازم يكون مختلف عن ولي الأمر" : "Student phone must differ from parent"}</p>
                )}
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={goBack} className={backBtn}>
                  {ar ? "رجوع" : "Back"}
                </button>
                <button type="button" onClick={goNext} disabled={busy || !step3Valid} className={nextBtn}>
                  {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : ar ? "حفظ ومتابعة" : "Save & continue"}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 — review & submit */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{ar ? "الإيميل" : "Email"}</span>
                  <span className="truncate font-bold text-slate-800 dark:text-slate-100" dir="ltr">{email}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{ar ? "الاسم" : "Name"}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{draft.fullName}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{ar ? "الصف" : "Grade"}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{levelLabel(draft.academicLevel)}</span>
                </div>
                {draft.username && (
                  <div className="flex justify-between gap-3">
                    <span className="text-slate-500">{ar ? "المستخدم" : "Username"}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">@{draft.username}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{ar ? "رقم الطالب" : "Student"}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">{formatEgyptianPhoneForDisplay(draft.studentPhone)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">{ar ? "رقم ولي الأمر" : "Parent"}</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">{formatEgyptianPhoneForDisplay(draft.parentPhone)}</span>
                </div>
              </div>

              <p className="flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
                <User className="h-3.5 w-3.5" />
                {ar ? "بعد الإرسال هتدخل على صفحة انتظار التفعيل" : "After submitting you'll see the activation waiting screen"}
              </p>

              <div className="flex gap-3">
                <button type="button" onClick={goBack} className={backBtn}>
                  {ar ? "رجوع" : "Back"}
                </button>
                <button type="button" onClick={submitRequest} disabled={busy} className={nextBtn}>
                  {busy ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : ar ? "إرسال طلب التفعيل" : "Submit activation request"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default SignUpPage;
