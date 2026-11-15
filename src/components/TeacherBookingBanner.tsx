import { motion } from "framer-motion";
import { GraduationCap, CalendarClock, Sparkles } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { fadeUp } from "../lib/animations";

interface TeacherBookingBannerProps {
  onNavigate: (page: string, id?: string) => void;
}

export function TeacherBookingBanner({ onNavigate }: TeacherBookingBannerProps) {
  const { language } = useLanguage();
  const ar = language === "ar";

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4 }}
      className="relative overflow-hidden rounded-[28px] border border-blue-100/80 bg-gradient-to-b from-[#F5F8FF] to-white p-6 md:p-10 shadow-[0_16px_48px_rgba(37,99,235,0.10)] dark:border-white/10 dark:from-[#0B1530] dark:to-[#0A1226] dark:shadow-[0_16px_48px_rgba(0,0,0,0.4)]"
    >
      {/* Ambient blue swooshes */}
      <div className="absolute -top-28 -left-20 w-80 h-80 rounded-full bg-blue-200/40 blur-3xl pointer-events-none dark:bg-blue-500/15" />
      <div className="absolute -bottom-32 -right-16 w-96 h-96 rounded-full bg-indigo-100/60 blur-3xl pointer-events-none dark:bg-indigo-500/15" />

      {/* Dotted pattern on one side */}
      <div
        className="absolute top-6 bottom-6 right-6 w-24 opacity-[0.35] pointer-events-none hidden sm:block dark:opacity-20"
        style={{
          backgroundImage: "radial-gradient(rgba(37,99,235,0.35) 1.5px, transparent 1.5px)",
          backgroundSize: "14px 14px",
        }}
      />

      {/* Small glossy blue orb clipped in the corner */}
      <div className="absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 opacity-90 pointer-events-none hidden md:block dark:opacity-60">
        <div className="absolute top-4 right-5 w-10 h-10 rounded-full bg-white/40 dark:bg-white/[0.06] blur-[2px]" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4 max-w-xl">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 dark:bg-blue-500/15 dark:border-blue-400/25">
            <GraduationCap className="w-6 h-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-blue-600 bg-[#E8F0FF] border border-blue-200/70 px-3 py-1 rounded-full uppercase tracking-wider dark:text-blue-300 dark:bg-blue-500/10 dark:border-blue-400/25">
              <Sparkles className="w-3 h-3 text-blue-500 dark:text-blue-400" />
              {ar ? "فرصة للمدرسين" : "For Teachers"}
            </span>
            <h2 className="text-xl md:text-2xl font-extrabold text-[#0B1F4B] leading-snug dark:text-[#F1F5FF]">
              {ar ? "إنت مدرس؟ ضيف محتواك في الأحياء أو العربي!" : "Are you a teacher? Add your Biology or Arabic content"}
            </h2>
            <p className="text-sm text-[#6B7A99] leading-relaxed dark:text-[#9AA8C7]">
              {ar
                ? "المواد الجديدة (الأحياء والعربي) لسه تحت التطوير، قدّم محتواك واحجز مكانك على المنصة."
                : "New subjects (Biology & Arabic) are under development — submit your content and reserve your spot."}
            </p>
          </div>
        </div>

        <motion.div variants={fadeUp} className="flex flex-col sm:flex-row gap-3 shrink-0">
          <button
            onClick={() => onNavigate("biology")}
            className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white font-bold text-sm px-6 py-3 rounded-full shadow-[0_8px_24px_rgba(37,99,235,0.35)] hover:shadow-[0_10px_30px_rgba(37,99,235,0.45)] transition-all dark:shadow-[0_8px_24px_rgba(37,99,235,0.2)]"
          >
            <GraduationCap className="w-4 h-4" />
            {ar ? "ضيف محتواك" : "Add your content"}
          </button>
          <button
            onClick={() => onNavigate("booking")}
            className="inline-flex items-center justify-center gap-2 bg-white text-blue-600 hover:bg-blue-50 font-bold text-sm px-6 py-3 rounded-full border border-blue-200 hover:border-blue-300 shadow-sm dark:shadow-none transition-all dark:bg-transparent dark:text-blue-300 dark:border-blue-400/40 dark:hover:bg-blue-500/10 dark:hover:border-blue-400/60"
          >
            <CalendarClock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            {ar ? "احجز مكانك" : "Book your spot"}
          </button>
        </motion.div>
      </div>
    </motion.section>
  );
}

export default TeacherBookingBanner;
