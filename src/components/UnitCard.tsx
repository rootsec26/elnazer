import { useNavigate } from "react-router-dom";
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
    videos_count?: number;
    booklets_count?: number;
    quizzes_count?: number;
    est_time?: string;
  };
  index?: number;
  levelId?: string;
}

export const UnitCard: React.FC<UnitCardProps> = ({ unit, index = 0, levelId }) => {
  const navigate = useNavigate();
  const { language, t, dir } = useLanguage();

  const unitNumber = String(unit.unit_number || unit.number || index + 1).padStart(2, "0");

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
    unit.description ||
    unit.desc ||
    unit.overview ||
    unit.details ||
    (language === "ar" ? "لسه ما تقديم وصف." : "No description provided.");

  const status = unit.status || (language === "ar" ? "لم يبدأ" : "Not Started");
  const videosCount = unit.videos_count ?? 0;
  const bookletsCount = unit.booklets_count ?? 0;
  const quizzesCount = unit.quizzes_count ?? 0;
  const estTime = unit.est_time || "-";

  const navigateToUnit = () => {
    if (levelId) {
      navigate(`/level/${levelId}/unit/${unit.id}`);
    } else {
      // No level context available - fall back to courses instead of a dead route
      navigate("/courses");
    }
  };

  const handleNavigate = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigateToUnit();
  };

  const handleCardClick = () => {
    navigateToUnit();
  };

  return (
    <div
      onClick={handleCardClick}
      className="w-full rounded-3xl bg-card border border-purple-100/80 shadow-sm hover:shadow-xl hover:border-purple-200 dark:hover:border-purple-500/30 transition-all duration-300 overflow-hidden mb-6 cursor-pointer group"
    >
      <div className="p-6 md:p-8 flex flex-col md:flex-row items-center gap-6">
        <div className="w-24 h-24 rounded-full bg-gradient-to-b from-purple-100/60 to-indigo-100/40 border border-purple-200/60 dark:border-purple-500/60 flex items-center justify-center shrink-0 shadow-inner relative group-hover:scale-105 transition-transform duration-300">
          <div className="absolute inset-0 bg-purple-300/30 rounded-full blur-md" />
          <span className="text-3xl relative z-10">📖</span>
        </div>

        <div className="flex-1 space-y-1.5 text-center md:text-left">
          <span className="text-[10px] font-black text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border border-purple-200/60 dark:border-purple-500/60 px-3 py-0.5 rounded-full tracking-wider uppercase">
            ✦ {language === "ar" ? "الوحدة" : "UNIT"} {unitNumber}
          </span>
          <h3 className="text-2xl font-extrabold text-[#1E1B4B] dark:text-slate-100 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
            {title}
          </h3>
          <p className="text-xs text-muted-foreground font-medium leading-relaxed max-w-md">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground bg-muted px-3.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-purple-500" /> {status}
          </span>
          <button
            onClick={handleNavigate}
            className="w-10 h-10 rounded-2xl bg-slate-50 dark:bg-muted border border-border/80 text-slate-600 dark:text-muted-foreground hover:text-purple-600 dark:hover:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10 flex items-center justify-center transition-all group-hover:translate-x-1"
          >
            ➔
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 border-t border-slate-100 dark:border-border bg-slate-50/40 dark:bg-muted/40 divide-x divide-slate-100 dark:divide-border py-3 px-6 text-center">
        <div className="flex items-center justify-center gap-2 py-1">
          <div className="w-7 h-7 rounded-full bg-purple-100 dark:bg-purple-500/15 text-purple-600 dark:text-purple-400 flex items-center justify-center text-xs">▶</div>
          <span className="text-xs font-bold text-[#1E1B4B] dark:text-slate-100">{videosCount}</span>
          <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-medium">{language === "ar" ? "فيديوهات" : "Videos"}</span>
        </div>

        <div className="flex items-center justify-center gap-2 py-1">
          <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs">📄</div>
          <span className="text-xs font-bold text-[#1E1B4B] dark:text-slate-100">{bookletsCount}</span>
          <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-medium">{language === "ar" ? "كتيبات" : "Booklets"}</span>
        </div>

        <div className="flex items-center justify-center gap-2 py-1">
          <div className="w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xs">🏆</div>
          <span className="text-xs font-bold text-[#1E1B4B] dark:text-slate-100">{quizzesCount}</span>
          <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-medium">{language === "ar" ? "اختبارات" : "Quizzes"}</span>
        </div>

        <div className="flex items-center justify-center gap-2 py-1">
          <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs">⏰</div>
          <span className="text-xs font-bold text-[#1E1B4B] dark:text-slate-100">{estTime}</span>
          <span className="text-[11px] text-slate-400 dark:text-muted-foreground font-medium">{language === "ar" ? "الوقت التقريبي" : "Est. Time"}</span>
        </div>
      </div>
    </div>
  );
};