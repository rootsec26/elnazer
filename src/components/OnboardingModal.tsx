import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import {
  GraduationCap,
  School,
  BookOpen,
  Library,
  ArrowRight,
  ArrowLeft,
  AtSign,
  Phone,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { motion, AnimatePresence } from "@/lib/motion";
import {
  getContentLevel,
  getGradeLabels,
  getSystemDef,
  resolveContentLevel,
  type SystemId,
  type GradeId,
} from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import {
  isUsernameInputValid,
  isValidUsernameFormat,
  isReservedUsername,
  normalizeUsername,
  sanitizeUsernameInput,
} from "../lib/username";
import { checkUsernameAvailability, UsernameApiError } from "../lib/usernameApi";
import { isValidEgyptianPhone, validateEgyptianPhone } from "../lib/egyptianPhone";

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

type Step = "system" | "grade" | "profile";
type UsernameStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

interface Accent {
  selectedCard: string;
  idleCard: string;
  iconWrap: string;
  iconColor: string;
  radioOn: string;
}

const ACCENTS: Record<string, Accent> = {
  blue: {
    selectedCard: "border-blue-400 bg-blue-50 dark:bg-blue-500/15",
    idleCard:
      "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-blue-400/50 dark:hover:bg-blue-500/10",
    iconWrap: "bg-blue-500/10 dark:bg-blue-500/15",
    iconColor: "text-blue-600 dark:text-blue-300",
    radioOn: "border-blue-500 bg-blue-500 dark:border-blue-400 dark:bg-blue-500",
  },
  emerald: {
    selectedCard: "border-emerald-400 bg-emerald-50 dark:bg-emerald-500/15",
    idleCard:
      "border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10",
    iconWrap: "bg-emerald-500/10 dark:bg-emerald-500/15",
    iconColor: "text-emerald-600 dark:text-emerald-300",
    radioOn: "border-emerald-500 bg-emerald-500 dark:border-emerald-400 dark:bg-emerald-500",
  },
  amber: {
    selectedCard: "border-amber-400 bg-amber-50 dark:bg-amber-500/15",
    idleCard:
      "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-amber-400/50 dark:hover:bg-amber-500/10",
    iconWrap: "bg-amber-500/10 dark:bg-amber-500/15",
    iconColor: "text-amber-600 dark:text-amber-300",
    radioOn: "border-amber-500 bg-amber-500 dark:border-amber-400 dark:bg-amber-500",
  },
  violet: {
    selectedCard: "border-violet-400 bg-violet-50 dark:bg-violet-500/15",
    idleCard:
      "border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-violet-400/50 dark:hover:bg-violet-500/10",
    iconWrap: "bg-violet-500/10 dark:bg-violet-500/15",
    iconColor: "text-violet-600 dark:text-violet-300",
    radioOn: "border-violet-500 bg-violet-500 dark:border-violet-400 dark:bg-violet-500",
  },
  cyan: {
    selectedCard: "border-cyan-400 bg-cyan-50 dark:bg-cyan-500/15",
    idleCard:
      "border-slate-200 bg-white hover:border-cyan-300 hover:bg-cyan-50 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-cyan-400/50 dark:hover:bg-cyan-500/10",
    iconWrap: "bg-cyan-500/10 dark:bg-cyan-500/15",
    iconColor: "text-cyan-600 dark:text-cyan-300",
    radioOn: "border-cyan-500 bg-cyan-500 dark:border-cyan-400 dark:bg-cyan-500",
  },
};

const SYSTEM_OPTIONS: { id: SystemId; accent: keyof typeof ACCENTS; icon: LucideIcon }[] = [
  { id: "general", accent: "blue", icon: School },
  { id: "azhari", accent: "emerald", icon: BookOpen },
  { id: "baccalaureate", accent: "amber", icon: GraduationCap },
  { id: "preparatory", accent: "violet", icon: Library },
];

const SYSTEM_LABELS: Record<string, { en: string; ar: string }> = {
  general: { en: "General Secondary", ar: "الثانوية العامة" },
  azhari: { en: "Azhari Secondary", ar: "الثانوية الأزهرية" },
  baccalaureate: { en: "Baccalaureate", ar: "البكالوريا" },
  preparatory: { en: "Preparatory", ar: "الإعدادية" },
};

const GRADE_ACCENTS: (keyof typeof ACCENTS)[] = ["blue", "emerald", "amber"];
const GRADE_ICONS: LucideIcon[] = [School, BookOpen, GraduationCap];

const STEP_ORDER: Step[] = ["system", "grade", "profile"];

interface SelectCardProps {
  selected: boolean;
  accent: Accent;
  onClick: () => void;
  icon: LucideIcon;
  label: string;
}

function SelectCard({ selected, accent, onClick, icon: Icon, label }: SelectCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all duration-150 active:scale-[0.98] ${
        selected ? accent.selectedCard : accent.idleCard
      }`}
    >
      <span
        className={`absolute left-2 top-2 flex h-4 w-4 items-center justify-center rounded-full border-2 transition-colors ${
          selected ? accent.radioOn : "border-slate-300 dark:border-white/25"
        }`}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${accent.iconWrap}`}>
        <Icon className={`h-5 w-5 ${accent.iconColor}`} />
      </span>
      <span className="text-center text-xs font-bold leading-tight text-slate-700 dark:text-slate-100">{label}</span>
    </button>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-amber-400/60 dark:focus:ring-amber-400/20";

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const { language } = useLanguage();
  const { user, username: existingUsername, displayName, updateUsername } = useAuth();
  const { dynamicSystems } = useAcademicSystems();
  const [step, setStep] = useState<Step>("system");
  const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<GradeId | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Step 3 — profile fields
  const [fullName, setFullName] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");

  // Initialize once per open — never wipe an in-progress selection if the
  // `user` object identity changes mid-session (e.g. token refresh).
  const didInitRef = useRef(false);
  useEffect(() => {
    if (!isOpen) {
      didInitRef.current = false;
      return;
    }
    if (didInitRef.current || !user) return;
    didInitRef.current = true;

    const existingSystem = (user.user_metadata?.academic_system as SystemId) || null;
    const existingLevel = user.user_metadata?.academic_level;
    if (existingSystem && existingLevel) {
      setSelectedSystem(existingSystem);
      const resolved = resolveContentLevel(existingLevel);
      if (resolved && resolved.systemId === existingSystem) {
        setSelectedGrade(resolved.gradeId);
        // System + grade already saved → resume straight at the profile step.
        setStep("profile");
      } else {
        setStep("system");
      }
    } else {
      setStep("system");
      setSelectedSystem(null);
      setSelectedGrade(null);
    }
    setError("");

    // Prefill profile fields from whatever the account already has.
    setFullName(
      (user.user_metadata?.full_name as string) ||
        (user.user_metadata?.display_name as string) ||
        displayName ||
        ""
    );
    setUsernameInput(existingUsername || "");
    setPhoneInput((user.user_metadata?.student_phone as string) || "");
    setUsernameStatus("idle");
    setPhoneError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, user]);

  // Debounced username availability check (same rules as UsernameOnboardingModal).
  useEffect(() => {
    if (!isOpen || step !== "profile") return;
    const normalized = usernameInput.trim().toLowerCase();
    if (!normalized) {
      setUsernameStatus("idle");
      return;
    }
    if (!isValidUsernameFormat(normalized) || isReservedUsername(normalized)) {
      setUsernameStatus("invalid");
      return;
    }
    // Unchanged username is already owned by this account — no need to check.
    if (normalized === normalizeUsername(existingUsername ?? "")) {
      setUsernameStatus("available");
      return;
    }

    let cancelled = false;
    setUsernameStatus("checking");
    const timer = window.setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(normalized);
        if (!cancelled) setUsernameStatus(available ? "available" : "taken");
      } catch {
        if (!cancelled) setUsernameStatus("error");
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, step, usernameInput, existingUsername]);

  const labelFor = (systemId: SystemId) => {
    const dynamic = dynamicSystems.find((stage) => stage.id === systemId);
    if (dynamic) {
      return { en: dynamic.nameEn || dynamic.id, ar: dynamic.nameAr || dynamic.nameEn || dynamic.id };
    }
    return SYSTEM_LABELS[systemId] ?? { en: systemId, ar: systemId };
  };

  // Dynamic stages have a single implicit grade ("1"); core systems expose
  // their real grade list via getSystemDef (e.g. baccalaureate → ["2"]).
  const gradesForSystem = (systemId: SystemId | null): GradeId[] =>
    systemId ? [...(getSystemDef(systemId)?.grades ?? [])] : [];

  const dynamicSystemOptions = dynamicSystems
    .filter((stage) => stage.isActive)
    .map((stage) => ({
      id: stage.id as SystemId,
      accent: "cyan" as const,
      icon: BookOpen,
    }));
  const allSystemOptions = [...SYSTEM_OPTIONS, ...dynamicSystemOptions];

  const handleSystemSelect = (systemId: SystemId) => {
    setSelectedSystem(systemId);
    setSelectedGrade(null);
    setError("");
  };

  const handleGradeSelect = (gradeId: GradeId) => {
    setSelectedGrade(gradeId);
  };

  const handleBack = () => {
    if (step === "profile") {
      setStep("grade");
      return;
    }
    setStep("system");
    setSelectedGrade(null);
  };

  const ar = language === "ar";

  const usernameReady = (() => {
    const normalized = normalizeUsername(usernameInput);
    if (!normalized) return false;
    if (!isUsernameInputValid(normalized)) return false;
    if (normalized === normalizeUsername(existingUsername ?? "")) return true;
    return usernameStatus === "available";
  })();

  const phoneReady = (() => {
    const trimmed = phoneInput.trim();
    if (!trimmed) return true; // optional field
    return isValidEgyptianPhone(trimmed);
  })();

  const profileReady = fullName.trim().length >= 2 && usernameReady && phoneReady;

  const canSubmit =
    step === "system"
      ? !!selectedSystem
      : step === "grade"
        ? !!selectedSystem && !!selectedGrade
        : profileReady;

  const completeRegistration = async () => {
    if (!user || !selectedSystem || !selectedGrade) return;

    const trimmedName = fullName.trim().replace(/<[^>]*>/g, "").slice(0, 100);
    const normalizedUsername = sanitizeUsernameInput(usernameInput);
    const phoneTrimmed = phoneInput.trim();
    const phoneResult = phoneTrimmed ? validateEgyptianPhone(phoneTrimmed) : null;
    if (phoneResult && !phoneResult.ok) {
      setPhoneError(ar ? "رقم الموبايل مش صحيح. مثال: 01012345678" : "Invalid phone number. Example: 01012345678");
      return;
    }
    setPhoneError("");

    setIsSubmitting(true);
    setError("");

    try {
      const academicLevel = getContentLevel(selectedSystem, selectedGrade) || "1st Secondary";

      // Timeout guard: a hung request must surface an error, not freeze the UI.
      const withTimeout = <T,>(p: PromiseLike<T>, ms = 20000): Promise<T> =>
        Promise.race([
          Promise.resolve(p),
          new Promise<T>((_, rej) => window.setTimeout(() => rej(new Error("timeout")), ms)),
        ]);

      const metadata: Record<string, string> = {
        academic_level: academicLevel,
        academic_system: selectedSystem,
        full_name: trimmedName,
        display_name: trimmedName,
      };
      if (phoneResult?.ok) metadata.student_phone = phoneResult.normalized;

      const { error: metadataError } = await withTimeout(
        supabase.auth.updateUser({ data: metadata })
      );
      if (metadataError) throw metadataError;

      // profiles.phone is NOT client-writable (column-level grants) — phone is
      // stored in user_metadata.student_phone, same as the signup flow.
      const { error: profileError } = await withTimeout(
        supabase.from("profiles").upsert(
          {
            id: user.id,
            academic_level: academicLevel,
            academic_system: selectedSystem,
            full_name: trimmedName,
            display_name: trimmedName,
          },
          { onConflict: "id" }
        )
      );
      if (profileError) throw profileError;

      // username lives behind the set_my_username RPC (uniqueness + reserved
      // checks server-side) — direct profiles.username writes are grant-blocked.
      if (normalizedUsername !== normalizeUsername(existingUsername ?? "")) {
        await withTimeout(updateUsername(normalizedUsername));
      }

      onComplete();
      // Full reload so every server-verified flag (academic level, username,
      // profile) is re-fetched before the app decides onboarding is done.
      window.location.href = "/";
    } catch (err) {
      console.error("Onboarding save failed:", err);
      if (err instanceof UsernameApiError) {
        setError(
          err.code === "username_taken"
            ? ar
              ? "اسم المستخدم ده مستخدم بالفعل. جرّب اسم تاني."
              : "That username is already taken. Try another one."
            : err.code === "username_cooldown"
              ? ar
                ? `ممكن تغيّر اسم المستخدم مرة كل شوية.${err.daysRemaining ? ` فاضل ${err.daysRemaining} يوم.` : ""}`
                : `Username changes are rate-limited.${err.daysRemaining ? ` ${err.daysRemaining} days remaining.` : ""}`
              : err.code === "reserved_username" || err.code === "invalid_username"
                ? ar
                  ? "اسم المستخدم غير مسموح. اختار اسم تاني."
                  : "That username is not allowed. Pick another one."
                : ar
                  ? "حصلت مشكلة أثناء حفظ اسم المستخدم. جرّب مرة أخرى."
                  : "Couldn't save the username. Please try again."
        );
      } else {
        setError(
          ar
            ? "حصلت مشكلة أثناء الحفظ. جرّب مرة أخرى."
            : "An error occurred while saving. Please try again."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !canSubmit || !selectedSystem) return;

    if (step === "system") {
      const grades = gradesForSystem(selectedSystem);
      // Single-grade systems (baccalaureate / dynamic stages) get their only
      // grade preselected so "Continue" is enabled without an extra tap.
      setSelectedGrade(grades.length === 1 ? grades[0] : null);
      setStep("grade");
      return;
    }

    if (step === "grade") {
      if (!selectedGrade) return;
      setStep("profile");
      return;
    }

    void completeRegistration();
  };

  if (!isOpen) return null;

  const grades = gradesForSystem(selectedSystem);
  const ForwardIcon = ar ? ArrowLeft : ArrowRight;
  const BackIcon = ar ? ArrowRight : ArrowLeft;
  const stepIndex = STEP_ORDER.indexOf(step);

  const submitLabel =
    step === "profile"
      ? isSubmitting
        ? ar
          ? "بن الحفظ..."
          : "Saving..."
        : ar
          ? "ابدأ التعلم دلوقتي"
          : "Start Learning Now"
      : ar
        ? "متابعة"
        : "Continue";

  const subtitle =
    step === "system"
      ? ar
        ? "اختار النظام الدراسي الخاص بك"
        : "Select your academic system"
      : step === "grade"
        ? ar
          ? "اختار سنتك الدراسية"
          : "Select your academic year"
        : ar
          ? "كمّل بيانات حسابك"
          : "Complete your profile";

  const usernameStatusText =
    usernameStatus === "checking"
      ? ar
        ? "بنشيك الاسم..."
        : "Checking username..."
      : usernameStatus === "available"
        ? ar
          ? "الاسم متاح"
          : "Username available"
        : usernameStatus === "taken"
          ? ar
            ? "الاسم مستخدم بالفعل"
            : "Username is taken"
          : usernameStatus === "invalid"
            ? ar
              ? "اسم المستخدم غير صالح (3-30 حرف: a-z, 0-9, _)"
              : "Invalid username (3-30 chars: a-z, 0-9, _)"
            : usernameStatus === "error"
              ? ar
                ? "مش قادر أتأكد من الاسم دلوقتي"
                : "Couldn't verify username right now"
              : "";

  const usernameStatusClass =
    usernameStatus === "available"
      ? "text-emerald-600 dark:text-emerald-300"
      : usernameStatus === "taken" || usernameStatus === "invalid" || usernameStatus === "error"
        ? "text-red-500 dark:text-red-300"
        : "text-slate-500 dark:text-slate-400";

  return (
    <AnimatePresence>
      <motion.div
        key="onboarding-bg"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-md dark:bg-black/60"
      >
        <motion.div
          key="onboarding-card"
          initial={{ scale: 0.95, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 12 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="pointer-events-auto relative z-10 w-full max-w-[440px] rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.25)] backdrop-blur-xl transition-colors dark:border-white/10 dark:bg-[#0E1424]/95 dark:shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10">
              <GraduationCap className="h-5 w-5 text-amber-500 dark:text-amber-300" />
            </div>
            <div className="text-right">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {ar ? "مرحباً بك في " : "Welcome to "}
                <span className="bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent dark:from-amber-300 dark:to-orange-400">
                  {ar ? "الناظر" : "Al-Nazir"}
                </span>
                {"!"}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
            </div>
          </div>

          {/* مؤشر الخطوات — ٣ خطوات إجبارية */}
          <div className="mb-4 flex items-center" aria-hidden>
            {STEP_ORDER.map((s, i) => {
              const done = i < stepIndex;
              const active = i === stepIndex;
              const stepLabels = ar
                ? ["النظام", "الصف", "الملف"]
                : ["System", "Grade", "Profile"];
              return (
                <div key={s} className="flex flex-1 items-center last:flex-none">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-black transition-all ${
                        done
                          ? "bg-emerald-500 text-white"
                          : active
                            ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/30"
                            : "border border-slate-200 bg-slate-50 text-slate-400 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-500"
                      }`}
                    >
                      {done ? "✓" : i + 1}
                    </div>
                    <span
                      className={`mt-1 text-[10px] font-bold ${
                        active ? "text-amber-600 dark:text-amber-300" : done ? "text-emerald-600 dark:text-emerald-400/80" : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      {stepLabels[i]}
                    </span>
                  </div>
                  {i < STEP_ORDER.length - 1 && (
                    <div
                      className={`mx-1.5 mb-4 h-1 flex-1 rounded-full transition-all ${
                        i < stepIndex ? "bg-emerald-400/70" : "bg-slate-200 dark:bg-white/10"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-center text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <AnimatePresence mode="wait" initial={false}>
              {step === "system" ? (
                <motion.div
                  key="system-step"
                  initial={{ opacity: 0, x: ar ? 16 : -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: ar ? 16 : -16 }}
                  transition={{ duration: 0.18 }}
                  className="grid grid-cols-2 gap-2"
                >
                  {allSystemOptions.map((system) => {
                    const accent = ACCENTS[system.accent];
                    return (
                      <SelectCard
                        key={system.id}
                        selected={selectedSystem === system.id}
                        accent={accent}
                        onClick={() => handleSystemSelect(system.id)}
                        icon={system.icon}
                        label={labelFor(system.id)[language]}
                      />
                    );
                  })}
                </motion.div>
              ) : step === "grade" ? (
                <motion.div
                  key="grade-step"
                  initial={{ opacity: 0, x: ar ? 16 : -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: ar ? 16 : -16 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <BackIcon className="h-4 w-4" />
                    {ar ? "رجوع" : "Back"}
                  </button>

                  <div
                    className="grid gap-2"
                    style={{ gridTemplateColumns: `repeat(${Math.max(grades.length, 1)}, minmax(0, 1fr))` }}
                  >
                    {grades.map((gradeId, index) => {
                      const accent = ACCENTS[GRADE_ACCENTS[index % GRADE_ACCENTS.length]];
                      const gradeLabels = getGradeLabels(gradeId, selectedSystem ?? "", language);
                      return (
                        <SelectCard
                          key={gradeId}
                          selected={selectedGrade === gradeId}
                          accent={accent}
                          onClick={() => handleGradeSelect(gradeId)}
                          icon={GRADE_ICONS[index % GRADE_ICONS.length]}
                          label={gradeLabels.title || gradeId}
                        />
                      );
                    })}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="profile-step"
                  initial={{ opacity: 0, x: ar ? 16 : -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: ar ? 16 : -16 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <BackIcon className="h-4 w-4" />
                    {ar ? "رجوع" : "Back"}
                  </button>

                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                        {ar ? "الاسم الكامل" : "Full name"}
                      </label>
                      <div className="relative">
                        <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={ar ? "اكتب اسمك بالكامل" : "Enter your full name"}
                          autoComplete="name"
                          className={`${inputCls} pl-9`}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                        {ar ? "اسم المستخدم" : "Username"}
                      </label>
                      <div className="relative">
                        <AtSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          dir="ltr"
                          value={usernameInput}
                          onChange={(e) => setUsernameInput(sanitizeUsernameInput(e.target.value))}
                          placeholder="username"
                          autoComplete="username"
                          className={`${inputCls} pl-9 font-mono`}
                        />
                      </div>
                      <p className={`mt-1 min-h-4 text-[11px] ${usernameStatusClass}`}>
                        {usernameStatusText}
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600 dark:text-slate-400">
                        {ar ? "رقم الموبايل" : "Phone number"}
                        <span className="ms-1 font-normal opacity-70">
                          {ar ? "(اختياري)" : "(optional)"}
                        </span>
                      </label>
                      <div className="relative">
                        <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                        <input
                          type="tel"
                          dir="ltr"
                          value={phoneInput}
                          onChange={(e) => {
                            setPhoneInput(e.target.value);
                            setPhoneError("");
                          }}
                          placeholder="01xxxxxxxxx"
                          autoComplete="tel"
                          className={`${inputCls} pl-9`}
                        />
                      </div>
                      {phoneError && (
                        <p className="mt-1 text-[11px] text-red-500 dark:text-red-300">{phoneError}</p>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-black text-white shadow-lg shadow-amber-500/25 transition-all duration-200 hover:from-amber-400 hover:to-orange-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSubmitting ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white"
                  />
                  {ar ? "بن الحفظ..." : "Saving..."}
                </>
              ) : (
                <>
                  {submitLabel}
                  <ForwardIcon className="h-4 w-4" />
                </>
              )}
            </button>

            <p className="mt-1 text-center text-[11px] text-slate-500">
              {ar
                ? "مفيش تخطي — لازم تكمل الخطوات عشان تدخل المنصة"
                : "No skipping — complete all steps to enter the platform"}
            </p>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
