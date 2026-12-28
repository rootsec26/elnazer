import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GraduationCap, School, BookOpen, ArrowRight, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "@/lib/motion";
import { getContentLevel, isDynamicSystemId, resolveContentLevel, type SystemId, type GradeId } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

const SYSTEM_OPTIONS: { id: SystemId; icon: typeof School; color: string; border: string; iconColor: string; iconBg: string }[] = [
  {
    id: "general",
    icon: School,
    color: "from-blue-600/20 to-blue-800/10",
    border: "border-blue-500/30 hover:border-blue-400",
    iconColor: "text-blue-400 dark:text-blue-300",
    iconBg: "bg-blue-500/10",
  },
  {
    id: "azhari",
    icon: BookOpen,
    color: "from-emerald-600/20 to-emerald-800/10",
    border: "border-emerald-500/30 hover:border-emerald-400",
    iconColor: "text-emerald-400 dark:text-emerald-300",
    iconBg: "bg-emerald-500/10",
  },
  {
    id: "baccalaureate",
    icon: GraduationCap,
    color: "from-amber-600/20 to-amber-800/10",
    border: "border-amber-500/30 hover:border-amber-400",
    iconColor: "text-amber-400 dark:text-amber-300",
    iconBg: "bg-amber-500/10",
  },
  {
    id: "preparatory",
    icon: School,
    color: "from-violet-600/20 to-violet-800/10",
    border: "border-violet-500/30 hover:border-violet-400",
    iconColor: "text-violet-400 dark:text-violet-300",
    iconBg: "bg-violet-500/10",
  },
];

const GRADE_OPTIONS: Record<SystemId, { id: GradeId; icon: typeof School; color: string; border: string; iconColor: string; iconBg: string }[]> = {
  general: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400 dark:text-blue-300", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400 dark:text-emerald-300", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400 dark:text-amber-300", iconBg: "bg-amber-500/10" },
  ],
  azhari: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400 dark:text-blue-300", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400 dark:text-emerald-300", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400 dark:text-amber-300", iconBg: "bg-amber-500/10" },
  ],
  baccalaureate: [
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400 dark:text-emerald-300", iconBg: "bg-emerald-500/10" },
  ],
  preparatory: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400 dark:text-blue-300", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400 dark:text-emerald-300", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400 dark:text-amber-300", iconBg: "bg-amber-500/10" },
  ],
};

const SYSTEM_LABELS: Record<string, { en: string; ar: string }> = {
  general: { en: "General Secondary", ar: "الثانوية العامة" },
  azhari: { en: "Azhari Secondary", ar: "الثانوية الأزهرية" },
  baccalaureate: { en: "Baccalaureate", ar: "البكالوريا" },
  preparatory: { en: "Preparatory", ar: "الإعدادية" },
};

const GRADE_LABELS: Record<string, { en: string; ar: string }> = {
  "1": { en: "First Year", ar: "السنة الأولى" },
  "2": { en: "Second Year", ar: "السنة الثانية" },
  "3": { en: "Third Year", ar: "السنة الثالثة" },
};

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const { dynamicSystems } = useAcademicSystems();
  const [step, setStep] = useState<"system" | "grade">("system");
  const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<GradeId | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && user) {
      const existingSystem = (user.user_metadata?.academic_system as SystemId) || null;
      const existingLevel = user.user_metadata?.academic_level;
      if (existingSystem && existingLevel) {
        setSelectedSystem(existingSystem);
        const resolved = resolveContentLevel(existingLevel);
        if (resolved && resolved.systemId === existingSystem) {
          setSelectedGrade(resolved.gradeId);
          setStep("grade");
        }
      }
    }
  }, [isOpen, user]);

  const handleSystemSelect = (systemId: SystemId) => {
    setSelectedSystem(systemId);
    setSelectedGrade(null);
    if (isDynamicSystemId(systemId)) {
      // Dynamic stages have a single implicit grade — preselect it, then
      // advance to the grade step which renders a single confirm card.
      setSelectedGrade("1");
    } else {
      // Systems with exactly one grade (e.g. baccalaureate) get it
      // preselected so "Start Learning" is enabled without an extra tap.
      const grades = GRADE_OPTIONS[systemId as keyof typeof GRADE_OPTIONS] ?? [];
      if (grades.length === 1) setSelectedGrade(grades[0].id);
    }
    setStep("grade");
  };

  const handleGradeSelect = (gradeId: GradeId) => {
    setSelectedGrade(gradeId);
  };

  const handleBack = () => {
    setStep("system");
    setSelectedGrade(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedSystem || !selectedGrade) return;

    setLoading(true);
    setError("");

    try {
      const academicLevelMap: Record<string, string> = {
        "1": selectedSystem === "azhari" ? "Azhari 1st Secondary" : selectedSystem === "preparatory" ? "1st Preparatory" : "1st Secondary",
        "2": selectedSystem === "azhari" ? "Azhari 2nd Secondary" : selectedSystem === "preparatory" ? "2nd Preparatory" : selectedSystem === "baccalaureate" ? "Baccalaureate 2nd Secondary" : "2nd Secondary",
        "3": selectedSystem === "azhari" ? "Azhari 3rd Secondary" : selectedSystem === "preparatory" ? "3rd Preparatory" : "3rd Secondary",
      };
      const academicLevel = selectedSystem && isDynamicSystemId(selectedSystem)
        ? getContentLevel(selectedSystem, selectedGrade)
        : (academicLevelMap[selectedGrade] || "1st Secondary");

      // Timeout guard: a hung request must surface an error, not freeze the UI.
      const withTimeout = <T,>(p: PromiseLike<T>, ms = 20000): Promise<T> =>
        Promise.race([
          Promise.resolve(p),
          new Promise<T>((_, rej) => window.setTimeout(() => rej(new Error("timeout")), ms)),
        ]);

      const { error: metadataError } = await withTimeout(supabase.auth.updateUser({
        data: { academic_level: academicLevel, academic_system: selectedSystem },
      }));

      if (metadataError) throw metadataError;

      const { error: profileError } = await withTimeout(supabase.from("profiles").upsert(
        {
          id: user.id,
          academic_level: academicLevel,
          academic_system: selectedSystem,
          full_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0],
        },
        { onConflict: "id" }
      ));

      if (profileError) throw profileError;

      onComplete();
      window.location.href = "/";
    } catch (err) {
      console.error("Error updating profile:", err);
      setError(language === "ar" ? "حصلت مشكلة أثناء الحفظ. جرّب مرة أخرى." : "An error occurred while saving. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  // Dynamic stages: single synthetic grade card (the stage itself).
  const gradesForSystem = selectedSystem
    ? isDynamicSystemId(selectedSystem)
      ? [{ id: "1" as GradeId, icon: BookOpen, color: "", border: "", iconColor: "", iconBg: "" }]
      : (GRADE_OPTIONS[selectedSystem as keyof typeof GRADE_OPTIONS] ?? [])
    : [];

  // Student-facing: only active dynamic stages, styled like the core options.
  const dynamicSystemOptions = dynamicSystems
    .filter((stage) => stage.isActive)
    .map((stage) => ({
      id: stage.id as SystemId,
      icon: BookOpen,
      color: "from-cyan-600/20 to-cyan-800/10",
      border: "border-cyan-500/30 hover:border-cyan-400",
      iconColor: "text-cyan-400 dark:text-cyan-300",
      iconBg: "bg-cyan-500/10",
      label: { en: stage.nameEn || stage.id, ar: stage.nameAr || stage.nameEn || stage.id },
    }));
  const allSystemOptions = [...SYSTEM_OPTIONS, ...dynamicSystemOptions];
  const labelFor = (systemId: SystemId) => {
    const dynamic = dynamicSystems.find((stage) => stage.id === systemId);
    if (dynamic) return { en: dynamic.nameEn || dynamic.id, ar: dynamic.nameAr || dynamic.nameEn || dynamic.id };
    return SYSTEM_LABELS[systemId] ?? { en: systemId, ar: systemId };
  };

  return (
    <AnimatePresence>
      <motion.div
        key="onboarding-bg"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/20 backdrop-blur-md"
      >
        <motion.div
          key="onboarding-card"
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="w-full max-w-lg overflow-hidden rounded-3xl bg-card shadow-2xl dark:shadow-none border border-border/60"
        >
          <div className="p-6 text-center border-b border-slate-100 dark:border-border bg-slate-50/50 dark:bg-muted/50">
            <motion.div
              animate={{ rotate: [0, -5, 5, 0] }}
              transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center"
            >
              <span className="text-3xl">🎓</span>
            </motion.div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-foreground mb-2">
              {language === "ar" ? "مرحباً بك في " : "Welcome to "}
              <span className="font-extrabold tracking-tight bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{language === "ar" ? "الناظر" : "Al-Nazir"}</span>!
            </h2>
            <p className="text-slate-600 dark:text-muted-foreground text-sm leading-relaxed">
              {step === "system"
                ? (language === "ar" ? "اختار النظام الدراسي الخاص بك" : "Select your academic system")
                : (language === "ar" ? "اختار سنتك الدراسية" : "Select your academic year")}
            </p>
          </div>

          <div className="p-6">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-3 rounded-lg text-sm text-red-600 dark:text-red-400 text-center bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <AnimatePresence mode="wait">
                {step === "system" ? (
                  <motion.div
                    key="system-step"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-3"
                  >
                    {allSystemOptions.map((system) => {
                      const Icon = system.icon;
                      const isSelected = selectedSystem === system.id;
                      return (
                        <button
                          key={system.id}
                          type="button"
                          onClick={() => handleSystemSelect(system.id)}
                          className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] ${
                            isSelected
                              ? "border-blue-600 bg-blue-50/80 dark:bg-blue-500/80 shadow-sm"
                              : "border-border/80 bg-slate-50/80 dark:bg-muted/80 hover:bg-muted/80 hover:border-slate-300 dark:hover:border-white/15"
                          }`}
                        >
                          <div className={`w-12 h-12 rounded-xl ${isSelected ? system.iconBg : "bg-muted"} flex items-center justify-center shrink-0 transition-colors`}>
                            <Icon className={`w-6 h-6 ${isSelected ? system.iconColor : "text-slate-400 dark:text-muted-foreground"}`} />
                          </div>
                          <div className="flex-1 text-right">
                            <p className={`font-bold text-sm ${isSelected ? "text-slate-900 dark:text-foreground" : "text-slate-600 dark:text-muted-foreground"}`}>
                              {labelFor(system.id)[language]}
                            </p>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? "border-blue-600 bg-blue-600" : "border-slate-300 dark:border-white/15"
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-card" />}
                          </div>
                        </button>
                      );
                    })}
                  </motion.div>
                ) : (
                  <motion.div
                    key="grade-step"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-3"
                  >
                    <button
                      type="button"
                      onClick={handleBack}
                      className="flex items-center gap-2 text-sm text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      {language === "ar" ? "رجوع" : "Back"}
                    </button>

                    {gradesForSystem.map((grade) => {
                      const Icon = grade.icon;
                      const isSelected = selectedGrade === grade.id;
                      return (
                        <button
                          key={grade.id}
                          type="button"
                          onClick={() => handleGradeSelect(grade.id)}
                          className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] ${
                            isSelected
                              ? "border-blue-600 bg-blue-50/80 dark:bg-blue-500/80 shadow-sm"
                              : "border-border/80 bg-slate-50/80 dark:bg-muted/80 hover:bg-muted/80 hover:border-slate-300 dark:hover:border-white/15"
                          }`}
                        >
                          <div className={`w-12 h-12 rounded-xl ${isSelected ? grade.iconBg : "bg-muted"} flex items-center justify-center shrink-0 transition-colors`}>
                            <Icon className={`w-6 h-6 ${isSelected ? grade.iconColor : "text-slate-400 dark:text-muted-foreground"}`} />
                          </div>
                          <div className="flex-1 text-right">
                            <p className={`font-bold text-sm ${isSelected ? "text-slate-900 dark:text-foreground" : "text-slate-600 dark:text-muted-foreground"}`}>
                              {isDynamicSystemId(selectedSystem ?? "")
                                ? labelFor(selectedSystem as SystemId)[language]
                                : GRADE_LABELS[grade.id][language]}
                            </p>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? "border-blue-600 bg-blue-600" : "border-slate-300 dark:border-white/15"
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-card" />}
                          </div>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="submit"
                disabled={loading || !selectedSystem || !selectedGrade}
                className="mt-4 w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-white transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg dark:shadow-none shadow-blue-500/25"
              >
                {loading ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    />
                    {language === "ar" ? "بن الحفظ..." : "Saving..."}
                  </>
                ) : (
                  <>
                    {language === "ar" ? "ابدأ التعلم دلوقتي" : "Start Learning Now"}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>

              <p className="text-xs text-muted-foreground text-center mt-2">
                {language === "ar" ? "تقدر تغيير اختياراتك بعدين من إعدادات حسابك" : "You can change your selections later from your profile settings"}
              </p>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
