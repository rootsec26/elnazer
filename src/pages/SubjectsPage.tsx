import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { SubjectsGrid } from "../components/SubjectsGrid";
import { useLanguage } from "../contexts/LanguageContext";
import {
  fadeUp,
  staggerContainer,
  slideInRight,
  floatLoop,
} from "../lib/animations";

interface SubjectsPageProps {
  onNavigate?: (page: string, id?: string) => void;
}

function SubjectsPage({ onNavigate }: SubjectsPageProps) {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const level = searchParams.get("level");

  const handleSubjectClick = (subjectName: string) => {
    const levelQuery = level ? `?level=${encodeURIComponent(level)}` : "";
    navigate(`/subjects/${encodeURIComponent(subjectName)}${levelQuery}`);
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner with exact matching background */}
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="w-full bg-[#13102c] rounded-3xl p-6 md:p-10 mb-8 relative overflow-hidden shadow-xl dark:shadow-none border border-blue-900/30 grid grid-cols-1 md:grid-cols-2 md:items-center gap-6"
      >
        {/* Ambient animated glows inside the banner */}
        <motion.div
          className="absolute -top-20 -left-20 w-72 h-72 bg-blue-600/25 rounded-full blur-3xl pointer-events-none"
          animate={{ x: [0, 40, 0], y: [0, 25, 0], scale: [1, 1.15, 1] }}
          transition={floatLoop(9)}
        />
        <motion.div
          className="absolute -bottom-24 -right-16 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none"
          animate={{ x: [0, -35, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }}
          transition={floatLoop(11, 1.2)}
        />

        {/* Left Section Text & CTA */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="max-w-md z-10 space-y-4 order-1"
        >
          <motion.span
            variants={fadeUp}
            className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-blue-300 dark:text-blue-300 bg-blue-900/50 border border-blue-500/30 px-3 py-1 rounded-full uppercase tracking-wider"
          >
            ✦ {language === "ar" ? "استكشف وتعلم" : "Explore & Learn"}
          </motion.span>

          <motion.h1
            variants={fadeUp}
            className="text-3xl md:text-4xl font-extrabold text-white tracking-tight"
          >
            {language === "ar" ? "المواد" : "English"}{" "}
            <span className="text-blue-400 dark:text-blue-300">
              {language === "ar" ? "الإنجليزية" : "Subjects"}
            </span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="text-xs font-medium text-slate-300 dark:text-slate-200 leading-relaxed"
          >
            {language === "ar"
              ? "اختار مادة لاستكشاف مواد تعلم الإنجليزية المصممة بعناية لنجاحك."
              : "Choose a subject to explore English learning materials carefully designed for your success."}
          </motion.p>

          <motion.div variants={fadeUp} className="pt-2">
            <motion.button
              onClick={() => navigate("/courses")}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              transition={{ type: "spring", stiffness: 300, damping: 18 }}
              className="inline-flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-2xl shadow-lg dark:shadow-none shadow-blue-600/30 cursor-pointer"
            >
              {language === "ar" ? "ابدأ التعلم" : "Start Learning"} →
            </motion.button>
          </motion.div>
        </motion.div>

        {/* Right Side - Seamless Photo (below text on mobile, right side on md+) */}
        <motion.div
          variants={slideInRight}
          initial="hidden"
          animate="visible"
          className="relative z-10 w-full h-52 sm:h-64 md:h-[300px] overflow-hidden rounded-2xl md:rounded-r-3xl"
        >
          {/* Masked Wrapper for Smooth Edge Fade */}
          <div
            className="h-full w-full flex items-center justify-end"
            style={{
              WebkitMaskImage:
                "linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)",
              maskImage:
                "linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)",
            }}
          >
            <motion.img
              src="/news.png"
              alt={language === "ar" ? "صورة غروب مع مسجد" : "User Sunset Portrait with Mosque"}
              className="w-full h-full object-cover object-right"
              initial={{ scale: 1.12 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>

          {/* Ambient Purple Glow Behind Masked Image (optional, for extra depth) */}
          <div className="absolute right-10 top-1/2 -translate-y-1/2 w-56 h-56 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
        </motion.div>
      </motion.div>

      {/* Subjects Container & Card Grid */}
      <div className="w-full bg-slate-50/60 dark:bg-muted/60 border border-border/60 rounded-3xl p-6 md:p-8 min-h-[300px]">
        <SubjectsGrid onSubjectClick={handleSubjectClick} />
      </div>
    </div>
  );
}

export default SubjectsPage;
