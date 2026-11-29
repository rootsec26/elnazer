import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  BookMarked,
  BookOpen,
  GraduationCap,
  Medal,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { EASE_OUT } from "../../lib/animations";
import { gradeAccentFor } from "./gradeAccents";

/**
 * GradeCard — كارت صف دراسي بتصميم "الدرجة الأولى" الغامق:
 * سطح gradient زجاجي غامق، شريط accent علوي، رقم مائي كبير (01/02/03)،
 * توهج محيطي، شارة أيقونة، metadata pill، وCTA بـ gradient متوهج.
 * كل صف ليه accent لوني مختلف (cyan → violet → emerald → royal blue).
 */

const GRADE_ICONS: LucideIcon[] = [GraduationCap, BookMarked, Award, Medal];

interface GradeCardProps {
  index: number;
  total: number;
  title: string;
  description: string;
  /** ملصق البيانات الوصفية (عدد الوحدات) — null = مفيش داتا → "المنهج الكامل" */
  metaLabel: string | null;
  metaLoading: boolean;
  onSelect: () => void;
}

export function GradeCard({
  index,
  total,
  title,
  description,
  metaLabel,
  metaLoading,
  onSelect,
}: GradeCardProps) {
  const { t } = useLanguage();
  const accent = gradeAccentFor(index, total);
  const Icon = GRADE_ICONS[index % GRADE_ICONS.length];
  const number = String(index + 1).padStart(2, "0");

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, delay: index * 0.09, ease: EASE_OUT }}
      whileHover={{ y: -6 }}
      whileTap={{ scale: 0.98 }}
      role="button"
      tabIndex={0}
      aria-label={title}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-br ${accent.cardBg} p-6 shadow-[0_10px_36px_-14px_rgba(0,0,0,0.55)] transition-all duration-300 hover:-translate-y-1 ${accent.hoverBorder} ${accent.hoverShadow} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050B1A]`}
    >
      {/* شريط الـ accent الرفيع العلوي */}
      <div className={`absolute inset-x-0 top-0 h-[3px] ${accent.bar}`} aria-hidden />

      {/* هالة ضوئية محيطية بلون الـ accent */}
      <div
        aria-hidden
        className="absolute -top-24 start-1/2 h-52 w-72 -translate-x-1/2 rounded-full blur-3xl"
        style={{ backgroundColor: `${accent.hex}1f` }}
      />

      {/* الرقم المائي الكبير — نفس لغة التصميم "01" بتاعة كروت المراحل */}
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-8 end-[-0.75rem] select-none text-[120px] font-black leading-none tabular-nums"
        style={{ color: accent.hex, opacity: 0.09 }}
      >
        {number}
      </span>

      <div className="relative z-10 flex h-full flex-col">
        {/* صف الأيقونة + metadata pill */}
        <div className="flex items-start justify-between gap-3">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${accent.iconChip}`}
          >
            <Icon className="h-6 w-6" strokeWidth={1.9} />
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold ${accent.chip}`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
            {metaLoading ? (
              <span className="inline-block h-3 w-16 animate-pulse rounded-full bg-white/15" />
            ) : (
              metaLabel ?? t("home.fullCurriculum")
            )}
          </span>
        </div>

        {/* العنوان والوصف */}
        <h3 className="mt-5 text-2xl font-black leading-tight text-white">
          {title}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-300/80">
          {description}
        </p>

        {/* CTA */}
        <div className="mt-auto pt-6">
          <div
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white ${accent.btn}`}
          >
            <span>{t("home.accessMaterials")}</span>
            <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
