import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GraduationCap, School, BookOpen, ArrowRight, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { ACADEMIC_SYSTEMS, type SystemId, type GradeId } from "../constants/systems";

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
    iconColor: "text-blue-400",
    iconBg: "bg-blue-500/10",
  },
  {
    id: "azhari",
    icon: BookOpen,
    color: "from-emerald-600/20 to-emerald-800/10",
    border: "border-emerald-500/30 hover:border-emerald-400",
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10",
  },
  {
    id: "baccalaureate",
    icon: GraduationCap,
    color: "from-amber-600/20 to-amber-800/10",
    border: "border-amber-500/30 hover:border-amber-400",
    iconColor: "text-amber-400",
    iconBg: "bg-amber-500/10",
  },
  {
    id: "preparatory",
    icon: School,
    color: "from-violet-600/20 to-violet-800/10",
    border: "border-violet-500/30 hover:border-violet-400",
    iconColor: "text-violet-400",
    iconBg: "bg-violet-500/10",
  },
];

const GRADE_OPTIONS: Record<SystemId, { id: GradeId; icon: typeof School; color: string; border: string; iconColor: string; iconBg: string }[]> = {
  general: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400", iconBg: "bg-amber-500/10" },
  ],
  azhari: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400", iconBg: "bg-amber-500/10" },
  ],
  baccalaureate: [
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400", iconBg: "bg-emerald-500/10" },
  ],
  preparatory: [
    { id: "1", icon: School, color: "from-blue-600/20 to-blue-800/10", border: "border-blue-500/30 hover:border-blue-400", iconColor: "text-blue-400", iconBg: "bg-blue-500/10" },
    { id: "2", icon: BookOpen, color: "from-emerald-600/20 to-emerald-800/10", border: "border-emerald-500/30 hover:border-emerald-400", iconColor: "text-emerald-400", iconBg: "bg-emerald-500/10" },
    { id: "3", icon: GraduationCap, color: "from-amber-600/20 to-amber-800/10", border: "border-amber-500/30 hover:border-amber-400", iconColor: "text-amber-400", iconBg: "bg-amber-500/10" },
  ],
};

const SYSTEM_LABELS: Record<SystemId, { en: string; ar: string }> = {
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
        const gradeMap: Record<string, GradeId> = { "1st Secondary": "1", "2nd Secondary": "2", "3rd Secondary": "3" };
        const gradeId = gradeMap[existingLevel] || null;
        if (gradeId) {
          setSelectedGrade(gradeId);
          setStep("grade");
        }
      }
    }
  }, [isOpen, user]);

  const handleSystemSelect = (systemId: SystemId) => {
    setSelectedSystem(systemId);
    setSelectedGrade(null);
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
      const academicLevel = academicLevelMap[selectedGrade] || "1st Secondary";

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { academic_level: academicLevel, academic_system: selectedSystem },
      });

      if (metadataError) throw metadataError;

      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          academic_level: academicLevel,
          academic_system: selectedSystem,
          email: user.email,
          full_name: user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split('@')[0],
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

      if (profileError) throw profileError;

      onComplete();
      window.location.href = "/";
    } catch (err) {
      console.error("Error updating profile:", err);
      setError(language === "ar" ? "حدث خطأ أثناء الحفظ. يرجى المحاولة مرة أخرى." : "An error occurred while saving. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const gradesForSystem = selectedSystem ? GRADE_OPTIONS[selectedSystem] : [];

  return (
    <AnimatePresence>
      <motion.div
        key="onboarding-bg"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        style={{ background: "rgba(5,5,5,0.97)", backdropFilter: "blur(12px)" }}
      >
        <motion.div
          key="onboarding-card"
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="w-full max-w-lg overflow-hidden rounded-2xl"
          style={{
            background: "linear-gradient(135deg, #111111 0%, #0a0a0a 100%)",
            border: "1px solid rgba(245,158,11,0.3)",
            boxShadow: "0 0 80px rgba(245,158,11,0.08), 0 25px 50px rgba(0,0,0,0.8)",
          }}
        >
          <div
            className="p-6 text-center border-b"
            style={{ borderColor: "rgba(245,158,11,0.15)", background: "rgba(245,158,11,0.03)" }}
          >
            <motion.div
              animate={{ rotate: [0, -5, 5, 0] }}
              transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
              className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-brand-gold/10 border border-brand-gold/30 flex items-center justify-center"
            >
              <span className="text-3xl">🎓</span>
            </motion.div>
            <h2 className="text-2xl font-bold text-white mb-2">
              {language === "ar" ? "مرحباً بك في " : "Welcome to "}
              <span className="font-extrabold tracking-tight bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-sm font-sans">{language === "ar" ? "الناظر" : "Al-Nazir"}</span>!
            </h2>
            <p className="text-brand-gray text-sm leading-relaxed">
              {step === "system"
                ? (language === "ar" ? "اختر النظام الدراسي الخاص بك" : "Select your academic system")
                : (language === "ar" ? "اختر سنتك الدراسية" : "Select your academic year")}
            </p>
          </div>

          <div className="p-6">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-4 p-3 rounded-lg text-sm text-red-400 text-center"
                style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}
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
                    {SYSTEM_OPTIONS.map((system) => {
                      const Icon = system.icon;
                      const isSelected = selectedSystem === system.id;
                      return (
                        <motion.button
                          key={system.id}
                          type="button"
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => handleSystemSelect(system.id)}
                          className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 bg-gradient-to-r ${
                            isSelected ? system.color + " " + system.border.split(" ")[1].replace("hover:", "") : "from-transparent to-transparent border-gray-800 hover:border-gray-600"
                          } ${system.border}`}
                        >
                          <div className={`w-12 h-12 rounded-xl ${isSelected ? system.iconBg : "bg-gray-800/50"} flex items-center justify-center shrink-0 transition-colors`}>
                            <Icon className={`w-6 h-6 ${isSelected ? system.iconColor : "text-gray-500"}`} />
                          </div>
                          <div className="flex-1 text-right">
                            <p className={`font-bold text-sm ${isSelected ? "text-white" : "text-gray-400"}`}>
                              {SYSTEM_LABELS[system.id][language]}
                            </p>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? "border-brand-gold bg-brand-gold" : "border-gray-600"
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                          </div>
                        </motion.button>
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
                      className="flex items-center gap-2 text-sm text-brand-gray hover:text-white transition-colors"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      {language === "ar" ? "رجوع" : "Back"}
                    </button>

                    {gradesForSystem.map((grade) => {
                      const Icon = grade.icon;
                      const isSelected = selectedGrade === grade.id;
                      return (
                        <motion.button
                          key={grade.id}
                          type="button"
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => handleGradeSelect(grade.id)}
                          className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 bg-gradient-to-r ${
                            isSelected ? grade.color + " " + grade.border.split(" ")[1].replace("hover:", "") : "from-transparent to-transparent border-gray-800 hover:border-gray-600"
                          } ${grade.border}`}
                        >
                          <div className={`w-12 h-12 rounded-xl ${isSelected ? grade.iconBg : "bg-gray-800/50"} flex items-center justify-center shrink-0 transition-colors`}>
                            <Icon className={`w-6 h-6 ${isSelected ? grade.iconColor : "text-gray-500"}`} />
                          </div>
                          <div className="flex-1 text-right">
                            <p className={`font-bold text-sm ${isSelected ? "text-white" : "text-gray-400"}`}>
                              {GRADE_LABELS[grade.id][language]}
                            </p>
                          </div>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                            isSelected ? "border-brand-gold bg-brand-gold" : "border-gray-600"
                          }`}>
                            {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                          </div>
                        </motion.button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={loading || !selectedSystem || !selectedGrade}
                whileTap={{ scale: 0.98 }}
                className="mt-4 w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: selectedSystem && selectedGrade ? "linear-gradient(135deg, #f59e0b, #d97706)" : "#374151" }}
              >
                {loading ? (
                  <>
                    <motion.div
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                      className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full"
                    />
                    {language === "ar" ? "جارٍ الحفظ..." : "Saving..."}
                  </>
                ) : (
                  <>
                    {language === "ar" ? "ابدأ التعلم الآن" : "Start Learning Now"}
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </motion.button>

              <p className="text-xs text-brand-gray text-center mt-2">
                {language === "ar" ? "يمكنك تغيير اختياراتك لاحقاً من إعدادات ملفك الشخصي" : "You can change your selections later from your profile settings"}
              </p>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
