import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { CalendarClock, Sparkles } from "lucide-react";
import { BookingForm } from "../components/BookingForm";
import { useLanguage } from "../contexts/LanguageContext";

export default function BookingPage() {
  const { language } = useLanguage();
  const ar = language === "ar";
  const [searchParams] = useSearchParams();
  const subject = searchParams.get("subject") || undefined;

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="text-center space-y-4"
      >
        <div className="inline-flex items-center gap-2 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-extrabold px-4 py-1.5 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          {ar ? "للمدرسين" : "For Teachers"}
        </div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#1E1B4B] dark:text-slate-100 tracking-tight">
          {ar ? "حجز محتوى تعليمي" : "Book Educational Content"}
        </h1>
        <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 max-w-xl mx-auto leading-relaxed">
          {ar
            ? "لو أنت مدرس وعايز تضيف محتواك للمنصة، املأ الفورم ده وهنراجع طلبك ونتواصل معاك على الواتساب."
            : "If you're a teacher and want to add your content to the platform, fill out this form and we'll review your request and contact you on WhatsApp."}
        </p>
      </motion.div>

      {/* Form */}
      <BookingForm initialSubject={subject} />

      {/* Footer hint */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex items-center justify-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-medium"
      >
        <CalendarClock className="w-3.5 h-3.5" />
        {ar
          ? "الرد على الطلبات بيكون خلال 24-48 ساعة"
          : "Requests are usually answered within 24-48 hours"}
      </motion.div>
    </div>
  );
}
