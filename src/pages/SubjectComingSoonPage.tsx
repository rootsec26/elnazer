import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Dna, CalendarClock, ArrowLeft, Construction } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { fadeUp, staggerContainer, floatLoop, driftLoop } from "../lib/animations";

export default function SubjectComingSoonPage() {
  const { language } = useLanguage();
  const ar = language === "ar";

  return (
    <div className="relative min-h-[70vh] flex items-center justify-center py-10 overflow-hidden">
      {/* ── Background: soft blue-white gradient ── */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#F5F8FF] to-white dark:from-[#0B1530] dark:to-[#050B1A] pointer-events-none" />

      {/* Ambient blue swooshes */}
      <div className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full bg-blue-200/40 blur-3xl pointer-events-none dark:bg-blue-500/15" />
      <div className="absolute -bottom-40 -right-20 w-[30rem] h-[30rem] rounded-full bg-indigo-100/70 blur-3xl pointer-events-none dark:bg-indigo-500/15" />

      {/* Dotted pattern on the edge */}
      <div
        className="absolute inset-y-0 left-0 w-28 opacity-40 pointer-events-none hidden sm:block"
        style={{
          backgroundImage: "radial-gradient(rgba(37,99,235,0.30) 1.5px, transparent 1.5px)",
          backgroundSize: "16px 16px",
          maskImage: "linear-gradient(to right, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage: "linear-gradient(to right, rgba(0,0,0,1) 40%, rgba(0,0,0,0) 100%)",
        }}
      />

      {/* Glossy blue orbs clipped in corners */}
      <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-gradient-to-br from-blue-300 to-blue-600 opacity-80 pointer-events-none hidden md:block dark:opacity-50">
        <div className="absolute top-6 right-8 w-14 h-14 rounded-full bg-white/40 dark:bg-white/[0.06] blur-[3px]" />
      </div>
      <div className="absolute -bottom-20 -left-14 w-44 h-44 rounded-full bg-gradient-to-br from-blue-200 dark:from-blue-500/15 to-blue-400 opacity-70 pointer-events-none hidden md:block dark:opacity-40">
        <div className="absolute top-4 right-6 w-10 h-10 rounded-full bg-white/50 dark:bg-white/[0.06] blur-[2px]" />
      </div>

      {/* Floating geometric shapes — light blue, slow float */}
      <motion.div
        className="absolute top-[12%] left-[6%] text-blue-400/15 dark:text-blue-400/25"
        animate={{ y: [0, -30, 0], rotate: [0, 8, 0] }}
        transition={floatLoop(14)}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-10 h-10">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        </svg>
      </motion.div>
      <motion.div
        className="absolute top-[20%] right-[8%] text-blue-300/20 dark:text-blue-400/30"
        animate={{ y: [0, 25, 0], rotate: [0, -10, 0] }}
        transition={floatLoop(17, 2)}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-8 h-8">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
      </motion.div>
      <motion.div
        className="absolute bottom-[15%] left-[12%] text-indigo-300/20 dark:text-indigo-400/30"
        animate={{ y: [0, -20, 0] }}
        transition={floatLoop(19, 4)}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-9 h-9">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </motion.div>
      <motion.div
        className="absolute bottom-[25%] right-[10%] text-blue-400/15 dark:text-blue-400/25"
        animate={{ rotate: 360 }}
        transition={driftLoop(26)}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="w-8 h-8">
          <path d="M12 2a10 10 0 1 0 10 10" />
          <path d="M12 12l4-4" />
        </svg>
      </motion.div>

      {/* ── Main card ── */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="relative z-10 w-full max-w-lg"
      >
        <motion.div
          variants={fadeUp}
          whileHover={{ y: -6 }}
          className="relative bg-white/80 backdrop-blur-md rounded-[28px] p-8 md:p-12 text-center overflow-hidden border border-blue-100/80 shadow-[0_16px_48px_rgba(37,99,235,0.10)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-[0_16px_48px_rgba(0,0,0,0.45)]"
        >
          {/* Inner soft glow */}
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-40 bg-blue-100/50 rounded-full blur-3xl pointer-events-none dark:bg-blue-500/15" />

          <div className="relative z-10 space-y-6">
            <motion.div
              variants={fadeUp}
              className="w-20 h-20 rounded-3xl bg-[#E8F0FF] border border-blue-100 dark:bg-blue-500/15 dark:border-blue-400/25 flex items-center justify-center mx-auto"
            >
              <Dna className="w-10 h-10 text-blue-600 dark:text-blue-300" />
            </motion.div>

            <motion.div variants={fadeUp} className="space-y-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-blue-600 dark:text-blue-300 bg-[#E8F0FF] border border-blue-200/70 dark:bg-blue-500/10 dark:border-blue-400/25 px-3 py-1 rounded-full uppercase tracking-wider">
                <Construction className="w-3 h-3 text-blue-500 dark:text-blue-400" />
                {ar ? "تحت التطوير" : "Under Development"}
              </span>
              <h1 className="text-3xl md:text-4xl font-extrabold text-[#0B1F4B] tracking-tight dark:text-[#F1F5FF]">
                {ar ? "الأحياء والعربي" : "Biology & Arabic"}
              </h1>
              <p className="text-lg font-bold text-[#2563EB] dark:text-[#60A5FA]">
                {ar ? "قريباً" : "Coming Soon"}
              </p>
            </motion.div>

            <motion.p
              variants={fadeUp}
              className="text-sm text-[#6B7A99] leading-relaxed dark:text-[#9AA8C7] max-w-sm mx-auto"
            >
              {ar
                ? "إحنا بنجهّز محتوى الأحياء والعربي على المنصة. لو أنت مدرس وعايز تضيف محتواك، احجز مكانك دلوقتي."
                : "We're preparing Biology and Arabic content for the platform. If you're a teacher and want to add your content, book your spot now."}
            </motion.p>

            <motion.div
              variants={fadeUp}
              className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3"
            >
              <Link
                to="/booking"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-bold text-sm px-6 py-3 rounded-full shadow-[0_8px_24px_rgba(37,99,235,0.35)] hover:shadow-[0_10px_30px_rgba(37,99,235,0.45)] transition-all dark:shadow-[0_8px_24px_rgba(37,99,235,0.2)]"
              >
                <CalendarClock className="w-4 h-4" />
                {ar ? "احجز مكانك" : "Book your spot"}
              </Link>
              <Link
                to="/subjects"
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto bg-white text-blue-600 dark:text-blue-300 hover:bg-blue-50 font-bold text-sm px-6 py-3 rounded-full border border-blue-200 hover:border-blue-300 shadow-sm dark:shadow-none transition-all dark:bg-transparent dark:border-blue-400/40 dark:hover:bg-blue-500/10 dark:hover:border-blue-400/60"
              >
                {ar ? "شوف المواد" : "Browse subjects"}
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
