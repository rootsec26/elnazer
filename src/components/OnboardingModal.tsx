import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GraduationCap, School, BookOpen, Library, ArrowRight, ArrowLeft, type LucideIcon } from "lucide-react";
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

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

interface Accent {
  selectedCard: string;
  idleCard: string;
  iconWrap: string;
  iconColor: string;
  radioOn: string;
}

const ACCENTS: Record<string, Accent> = {
  blue: {
    selectedCard: "border-blue-500 bg-blue-500/10 dark:bg-blue-500/15",
    idleCard:
      "border-border bg-card hover:border-blue-300 hover:bg-blue-500/5 dark:hover:border-blue-500/40",
    iconWrap: "bg-blue-500/10",
    iconColor: "text-blue-500 dark:text-blue-400",
    radioOn: "border-blue-500 bg-blue-500",
  },
  emerald: {
    selectedCard: "border-emerald-500 bg-emerald-500/10 dark:bg-emerald-500/15",
    idleCard:
      "border-border bg-card hover:border-emerald-300 hover:bg-emerald-500/5 dark:hover:border-emerald-500/40",
    iconWrap: "bg-emerald-500/10",
    iconColor: "text-emerald-500 dark:text-emerald-400",
    radioOn: "border-emerald-500 bg-emerald-500",
  },
  amber: {
    selectedCard: "border-amber-500 bg-amber-500/10 dark:bg-amber-500/15",
    idleCard:
      "border-border bg-card hover:border-amber-300 hover:bg-amber-500/5 dark:hover:border-amber-500/40",
    iconWrap: "bg-amber-500/10",
    iconColor: "text-amber-500 dark:text-amber-400",
    radioOn: "border-amber-500 bg-amber-500",
  },
  violet: {
    selectedCard: "border-violet-500 bg-violet-500/10 dark:bg-violet-500/15",
    idleCard:
      "border-border bg-card hover:border-violet-300 hover:bg-violet-500/5 dark:hover:border-violet-500/40",
    iconWrap: "bg-violet-500/10",
    iconColor: "text-violet-500 dark:text-violet-400",
    radioOn: "border-violet-500 bg-violet-500",
  },
  cyan: {
    selectedCard: "border-cyan-500 bg-cyan-500/10 dark:bg-cyan-500/15",
    idleCard:
      "border-border bg-card hover:border-cyan-300 hover:bg-cyan-500/5 dark:hover:border-cyan-500/40",
    iconWrap: "bg-cyan-500/10",
    iconColor: "text-cyan-500 dark:text-cyan-400",
    radioOn: "border-cyan-500 bg-cyan-500",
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
          selected ? accent.radioOn : "border-slate-300 dark:border-white/20"
        }`}
      >
        {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
      </span>
      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${accent.iconWrap}`}>
        <Icon className={`h-5 w-5 ${accent.iconColor}`} />
      </span>
      <span className="text-center text-xs font-bold leading-tight text-foreground">{label}</span>
    </button>
  );
}

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const { language } = useLanguage();
  const { user } = useAuth();
  const { dynamicSystems } = useAcademicSystems();
  const [step, setStep] = useState<"system" | "grade">("system");
  const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<GradeId | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !user) return;

    const existingSystem = (user.user_metadata?.academic_system as SystemId) || null;
    const existingLevel = user.user_metadata?.academic_level;
    if (existingSystem && existingLevel) {
      setSelectedSystem(existingSystem);
      const resolved = resolveContentLevel(existingLevel);
      if (resolved && resolved.systemId === existingSystem) {
        setSelectedGrade(resolved.gradeId);
        setStep("grade");
        return;
      }
    }

    setStep("system");
    setSelectedSystem(null);
    setSelectedGrade(null);
    setError("");
  }, [isOpen, user]);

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
    setStep("system");
    setSelectedGrade(null);
  };

  const saveSelection = async (systemId: SystemId, gradeId: GradeId) => {
    if (!user) return;

    setIsSubmitting(true);
    setError("");

    try {
      const academicLevel = getContentLevel(systemId, gradeId) || "1st Secondary";

      // Timeout guard: a hung request must surface an error, not freeze the UI.
      const withTimeout = <T,>(p: PromiseLike<T>, ms = 20000): Promise<T> =>
        Promise.race([
          Promise.resolve(p),
          new Promise<T>((_, rej) => window.setTimeout(() => rej(new Error("timeout")), ms)),
        ]);

      const { error: metadataError } = await withTimeout(
        supabase.auth.updateUser({
          data: { academic_level: academicLevel, academic_system: systemId },
        })
      );

      if (metadataError) throw metadataError;

      const { error: profileError } = await withTimeout(
        supabase.from("profiles").upsert(
          {
            id: user.id,
            academic_level: academicLevel,
            academic_system: systemId,
            full_name:
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email?.split("@")[0],
          },
          { onConflict: "id" }
        )
      );

      if (profileError) throw profileError;

      onComplete();
      window.location.href = "/";
    } catch (err) {
      console.error("Onboarding save failed:", err);
      setError(
        language === "ar"
          ? "حصلت مشكلة أثناء الحفظ. جرّب مرة أخرى."
          : "An error occurred while saving. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !selectedSystem) return;

    if (step === "system") {
      const grades = gradesForSystem(selectedSystem);
      // No real grade choice (dynamic stage / baccalaureate) → save & enter directly.
      if (grades.length === 1) {
        void saveSelection(selectedSystem, grades[0]);
      } else if (grades.length === 0) {
        setError(
          language === "ar"
            ? "النظام ده مش متاح حالياً. جرّب اختار نظام تاني."
            : "This system is currently unavailable. Please pick another one."
        );
      } else {
        setSelectedGrade(null);
        setStep("grade");
      }
      return;
    }

    if (!selectedGrade) return;
    void saveSelection(selectedSystem, selectedGrade);
  };

  if (!isOpen) return null;

  const grades = gradesForSystem(selectedSystem);
  const canSubmit = step === "system" ? !!selectedSystem : !!selectedSystem && !!selectedGrade;
  const ForwardIcon = language === "ar" ? ArrowLeft : ArrowRight;
  const BackIcon = language === "ar" ? ArrowRight : ArrowLeft;

  return (
    <AnimatePresence>
      <motion.div
        key="onboarding-bg"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      >
        <motion.div
          key="onboarding-card"
          initial={{ scale: 0.95, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 12 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className="w-full max-w-[400px] rounded-2xl border border-border bg-card p-6 shadow-2xl"
        >
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
              <GraduationCap className="h-5 w-5 text-blue-500 dark:text-blue-400" />
            </div>
            <div className="text-right">
              <h2 className="text-xl font-bold text-foreground">
                {language === "ar" ? "مرحباً بك في " : "Welcome to "}
                <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  {language === "ar" ? "الناظر" : "Al-Nazir"}
                </span>
                {language === "ar" ? "!" : "!"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {step === "system"
                  ? language === "ar"
                    ? "اختار النظام الدراسي الخاص بك"
                    : "Select your academic system"
                  : language === "ar"
                    ? "اختار سنتك الدراسية"
                    : "Select your academic year"}
              </p>
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-center text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400"
            >
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <AnimatePresence mode="wait" initial={false}>
              {step === "system" ? (
                <motion.div
                  key="system-step"
                  initial={{ opacity: 0, x: language === "ar" ? 16 : -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: language === "ar" ? 16 : -16 }}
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
              ) : (
                <motion.div
                  key="grade-step"
                  initial={{ opacity: 0, x: language === "ar" ? -16 : 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: language === "ar" ? -16 : 16 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <BackIcon className="h-4 w-4" />
                    {language === "ar" ? "رجوع" : "Back"}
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
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={!canSubmit || isSubmitting}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition-all duration-200 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:from-blue-600 disabled:hover:to-indigo-600 dark:shadow-none"
            >
              {isSubmitting ? (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white"
                  />
                  {language === "ar" ? "بن الحفظ..." : "Saving..."}
                </>
              ) : (
                <>
                  {language === "ar" ? "ابدأ التعلم دلوقتي" : "Start Learning Now"}
                  <ForwardIcon className="h-4 w-4" />
                </>
              )}
            </button>

            <p className="mt-1 text-center text-[11px] text-muted-foreground">
              {language === "ar"
                ? "تقدر تغيير اختياراتك بعدين من إعدادات حسابك"
                : "You can change your selections later from your profile settings"}
            </p>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
