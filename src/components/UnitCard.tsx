import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, FileText, HelpCircle, MoreVertical, Play, Trash2, Edit3 } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface UnitCardProps {
  unit: {
    id: string | number;
    unit_number?: number | string;
    number?: number | string;
    title?: string;
    name?: string;
    unit_name?: string;
    unit_title?: string;
    title_en?: string;
    title_ar?: string;
    label?: string;
    description?: string;
    desc?: string;
    overview?: string;
    details?: string;
    status?: string;
    progress?: number;
    image_url?: string | null;
    secondary_level?: string | null;
    system?: string | null;
    videos_count?: number;
    booklets_count?: number;
    quizzes_count?: number;
    est_time?: string;
  };
  index?: number;
  levelId?: string;
  isAdmin?: boolean;
  onEdit?: (unit: UnitCardProps["unit"]) => void;
  onDelete?: (unit: UnitCardProps["unit"]) => void;
}

// Deterministic gradient derived from the unit number so imageless units
// still look intentional and distinct.
const GRADIENTS = [
  "from-blue-600 via-indigo-600 to-violet-700",
  "from-cyan-600 via-blue-600 to-indigo-700",
  "from-emerald-600 via-teal-600 to-cyan-700",
  "from-amber-500 via-orange-500 to-rose-500",
  "from-violet-600 via-purple-600 to-fuchsia-700",
  "from-sky-500 via-blue-500 to-indigo-600",
];

function StatChip({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">
      <span className="text-slate-400 dark:text-slate-500">{icon}</span>
      <span className="text-slate-900 dark:text-slate-100">{value}</span>
      <span className="text-slate-400 dark:text-slate-500">{label}</span>
    </span>
  );
}

export const UnitCard: React.FC<UnitCardProps> = ({ unit, index = 0, levelId, isAdmin, onEdit, onDelete }) => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const unitNumberRaw = unit.unit_number ?? unit.number ?? index + 1;
  const unitNumber = String(unitNumberRaw).padStart(2, "0");
  const numericSeed = Number(unitNumberRaw) || index + 1;

  const title =
    unit.title ||
    unit.name ||
    unit.unit_title ||
    unit.title_en ||
    unit.title_ar ||
    unit.label ||
    unit.unit_name ||
    (language === "ar" ? "وحدة بدون عنوان" : "Untitled Unit");

  const description =
    unit.description || unit.desc || unit.overview || unit.details || "";

  const progress = Math.min(100, Math.max(0, unit.progress ?? 0));
  const statusLabel =
    progress >= 100
      ? language === "ar" ? "مكتمل" : "Completed"
      : progress > 0
        ? language === "ar" ? "جاري" : "In Progress"
        : unit.status || (language === "ar" ? "لم يبدأ" : "Not Started");
  const statusColor =
    progress >= 100
      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
      : progress > 0
        ? "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
        : "bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300";

  const videosCount = unit.videos_count ?? 0;
  const bookletsCount = unit.booklets_count ?? 0;
  const quizzesCount = unit.quizzes_count ?? 0;
  const estTime = unit.est_time;
  const showCover = !!unit.image_url && !imgFailed;

  const navigateToUnit = () => {
    if (levelId) {
      navigate(`/level/${levelId}/unit/${unit.id}`);
    } else {
      navigate("/courses");
    }
  };

  return (
    <div
      onClick={navigateToUnit}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue-900/10 dark:border-white/10 dark:bg-[#131c2e] dark:shadow-none dark:hover:shadow-[0_0_30px_rgba(37,99,235,0.15)] cursor-pointer"
    >
      {/* Cover */}
      <div className={`relative ${showCover ? "aspect-[16/10]" : "aspect-[16/10]"} overflow-hidden bg-gradient-to-br ${GRADIENTS[numericSeed % GRADIENTS.length]}`}>
        {showCover ? (
          <img
            src={unit.image_url!}
            alt={title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <BookOpen className="h-14 w-14 text-white/80" strokeWidth={1.5} />
          </div>
        )}
        {/* Readability overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

        {/* Unit badge */}
        <span className="absolute top-3 right-3 rounded-full bg-black/45 px-3 py-1 text-[10px] font-black tracking-wider text-white backdrop-blur-sm">
          {language === "ar" ? "الوحدة" : "UNIT"} {unitNumber}
        </span>

        {/* Admin menu */}
        {isAdmin && (onEdit || onDelete) && (
          <div ref={menuRef} className="absolute top-3 left-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/65"
              aria-label="menu"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div className="absolute left-0 top-10 z-20 w-32 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-[#131C3F]">
                {onEdit && (
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); onEdit(unit); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {language === "ar" ? "تعديل" : "Edit"}
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); onDelete(unit); }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {language === "ar" ? "حذف" : "Delete"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Status chip */}
        <span className={`absolute bottom-3 right-3 rounded-full px-2.5 py-1 text-[10px] font-black ${statusColor} backdrop-blur-sm`}>
          {statusLabel}
        </span>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="text-lg font-extrabold leading-snug text-slate-900 transition-colors group-hover:text-blue-600 dark:text-slate-100 dark:group-hover:text-blue-400">
            {title}
          </h3>
          {description ? (
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
              {description}
            </p>
          ) : null}
        </div>

        {/* Progress */}
        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                progress >= 100 ? "bg-emerald-500" : progress > 0 ? "bg-blue-500" : "bg-slate-300 dark:bg-white/15"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Stats chips */}
        <div className="flex flex-wrap gap-1.5">
          <StatChip icon={<Play className="h-3 w-3" />} value={videosCount} label={language === "ar" ? "فيديو" : "Videos"} />
          <StatChip icon={<FileText className="h-3 w-3" />} value={bookletsCount} label={language === "ar" ? "كتيب" : "Files"} />
          <StatChip icon={<HelpCircle className="h-3 w-3" />} value={quizzesCount} label={language === "ar" ? "اختبار" : "Quizzes"} />
          {estTime ? <StatChip icon={<span className="text-[10px]">⏱</span>} value={estTime} label={language === "ar" ? "وقت" : "Time"} /> : null}
        </div>

        {/* CTA */}
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); navigateToUnit(); }}
          className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-blue-600 to-indigo-600 px-4 py-2.5 text-sm font-black text-white shadow-md transition-all hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98]"
        >
          <Play className="h-4 w-4" />
          {progress > 0 && progress < 100
            ? (language === "ar" ? "كمّل الوحدة" : "Continue")
            : progress >= 100
              ? (language === "ar" ? "راجع الوحدة" : "Review")
              : (language === "ar" ? "ابدأ الوحدة" : "Start Unit")}
        </button>
      </div>
    </div>
  );
};
