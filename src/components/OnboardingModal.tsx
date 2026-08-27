import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { GraduationCap, School, BookOpen, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface OnboardingModalProps {
  isOpen: boolean;
  onComplete: () => void;
}

const GRADE_OPTIONS = [
  {
    id: "1st Secondary",
    label: "First Year Secondary",
    sublabel: "1st Secondary",
    icon: School,
    color: "from-blue-600/20 to-blue-800/10",
    border: "border-blue-500/30 hover:border-blue-400",
    iconColor: "text-blue-400",
    iconBg: "bg-blue-500/10",
  },
  {
    id: "2nd Secondary",
    label: "Second Year Secondary",
    sublabel: "2nd Secondary",
    icon: BookOpen,
    color: "from-brand-gold/20 to-brand-gold/5",
    border: "border-brand-gold/30 hover:border-brand-gold",
    iconColor: "text-brand-gold",
    iconBg: "bg-brand-gold/10",
  },
  {
    id: "3rd Secondary",
    label: "Third Year Secondary",
    sublabel: "3rd Secondary",
    icon: GraduationCap,
    color: "from-emerald-600/20 to-emerald-800/10",
    border: "border-emerald-500/30 hover:border-emerald-400",
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10",
  },
];

export function OnboardingModal({ isOpen, onComplete }: OnboardingModalProps) {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const gradeLabelText = (id: string): string =>
    language === "ar"
      ? (id === '1st Secondary' ? 'السنة الأولى الثانوية' : id === '2nd Secondary' ? 'السنة الثانية الثانوية' : 'السنة الثالثة الثانوية')
      : (GRADE_OPTIONS.find(g => g.id === id)?.label ?? id);
  const gradeSublabelText = (id: string): string =>
    language === "ar"
      ? (id === '1st Secondary' ? 'أولى ثانوي' : id === '2nd Secondary' ? 'ثانية ثانوي' : 'ثالثة ثانوي')
      : (GRADE_OPTIONS.find(g => g.id === id)?.sublabel ?? id);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen && user) {
      const existingLevel = user.user_metadata?.academic_level;
      if (existingLevel) {
        setSelectedLevel(existingLevel);
      }
    }
  }, [isOpen, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedLevel) return;

    setLoading(true);
    setError("");

    try {
      // 1. Save to auth user_metadata (for client-side access via user.user_metadata)
      const { error: metadataError } = await supabase.auth.updateUser({
        data: { academic_level: selectedLevel },
      });

      if (metadataError) throw metadataError;

      // 2. Save to public.profiles table (for server-side queries / RLS)
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          academic_level: selectedLevel,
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
          {/* Header */}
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
              {language === "ar" ? "قبل أن تبدأ، اختر سنتك الدراسية حتى نعرض عليك المحتوى المناسب" : "Before getting started, please select your academic year so we can show you the right content"}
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
              <p className="text-sm font-medium text-white mb-3">{language === "ar" ? "اختر سنتك الدراسية:" : "Select your academic year:"}</p>

              {GRADE_OPTIONS.map((grade) => {
                const Icon = grade.icon;
                const isSelected = selectedLevel === grade.id;
                return (
                  <motion.button
                    key={grade.id}
                    type="button"
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => setSelectedLevel(grade.id)}
                    className={`w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200 bg-gradient-to-r ${
                      isSelected ? grade.color + " " + grade.border.split(" ")[1].replace("hover:", "") : "from-transparent to-transparent border-gray-800 hover:border-gray-600"
                    } ${grade.border}`}
                  >
                    <div className={`w-12 h-12 rounded-xl ${isSelected ? grade.iconBg : "bg-gray-800/50"} flex items-center justify-center shrink-0 transition-colors`}>
                      <Icon className={`w-6 h-6 ${isSelected ? grade.iconColor : "text-gray-500"}`} />
                    </div>
                    <div className="flex-1 text-right">
                      <p className={`font-bold text-sm ${isSelected ? "text-white" : "text-gray-400"}`}>
                        {gradeLabelText(grade.id)}
                      </p>
                      <p className="text-xs text-brand-gray mt-0.5">{gradeSublabelText(grade.id)}</p>
                    </div>
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                      isSelected ? "border-brand-gold bg-brand-gold" : "border-gray-600"
                    }`}>
                      {isSelected && <div className="w-2 h-2 rounded-full bg-black" />}
                    </div>
                  </motion.button>
                );
              })}

              <motion.button
                type="submit"
                disabled={loading || !selectedLevel}
                whileTap={{ scale: 0.98 }}
                className="mt-4 w-full flex items-center justify-center gap-2 py-3 px-6 rounded-xl font-bold text-black transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: selectedLevel ? "linear-gradient(135deg, #f59e0b, #d97706)" : "#374151" }}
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
                {language === "ar" ? "يمكنك تغيير سنتك الدراسية لاحقاً من إعدادات ملفك الشخصي" : "You can change your academic year later from your profile settings"}
              </p>
            </form>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
