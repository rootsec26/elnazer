import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useStageCards } from "../hooks/useStageCards";
import { buildLevelCards } from "../data/levels";
import {
  buildRouteId,
  getGradeLabels,
  getSystemLabels,
  resolveContentLevel,
  type GradeId,
} from "../constants/systems";
import { GradeCard } from "../components/home/GradeCard";
import { paletteForId } from "../components/home/stageTheme";
import { fadeUp } from "../lib/animations";

/**
 * StageGradesPage — صفحة اختيار الصف داخل مرحلة دراسية (/stage/:stageId).
 * صفحة مستقلة بالكامل عن الرئيسية: مفيهاش أي سكاشن تانية —
 * header نظيف فيه badge المرحلة + زرار "ارجع للأنظمة"، وجريد كروت
 * الصفوف بتصميم GradeCard الغامق المميز.
 */
export default function StageGradesPage() {
  const { stageId = "" } = useParams<{ stageId: string }>();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const { systems } = useAcademicSystems();
  const { rows: stageRows, loading: stagesLoading } = useStageCards();

  const levelCards = useMemo(() => buildLevelCards(stageRows), [stageRows]);
  const stageIndex = levelCards.findIndex((card) => card.id === stageId);
  const stageCard = stageIndex >= 0 ? levelCards[stageIndex] : null;
  const system = systems.find((s) => s.id === stageId);
  const systemLabels = getSystemLabels(stageId, language);
  const palette = paletteForId(stageId, stageIndex);

  // عدد الوحدات لكل صف — نفس منطق getUnitsLabel في ChooseLevelSection
  // لكن متجمّع على مستوى (system-grade) بدل النظام كله.
  const [gradeUnitCounts, setGradeUnitCounts] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("units")
          .select("secondary_level");
        if (cancelled) return;
        if (error || !data) {
          setGradeUnitCounts({});
          return;
        }
        const counts: Record<string, number> = {};
        for (const unit of data) {
          const resolved = resolveContentLevel(unit.secondary_level);
          if (resolved) {
            const key = buildRouteId(resolved.systemId, resolved.gradeId);
            counts[key] = (counts[key] ?? 0) + 1;
          }
        }
        setGradeUnitCounts(counts);
      } catch {
        if (!cancelled) setGradeUnitCounts({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const getGradeMeta = (gradeId: GradeId): { label: string | null; loading: boolean } => {
    if (gradeUnitCounts === null) return { label: null, loading: true };
    const count = gradeUnitCounts[buildRouteId(stageId, gradeId)] ?? 0;
    if (count === 0) return { label: null, loading: false };
    return {
      label:
        language === "ar"
          ? `${count} وحدة`
          : `${count} ${count === 1 ? "unit" : "units"}`,
      loading: false,
    };
  };

  // مرحلة مش موجودة → رجوع للرئيسية. بنستنى تحميل stage_cards الأول
  // عشان المراحل الديناميكية متتحسبش "مش موجودة" قبل ما الـ registry يتملى.
  if (!system) {
    if (stagesLoading) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-blue-600 dark:border-amber-500" />
        </div>
      );
    }
    return <Navigate to="/" replace />;
  }

  // المراحل الديناميكية ليها صف ضمني واحد — بتروح على طول لصفحة المواد
  if (system.isDynamic) {
    return <Navigate to={`/level/${stageId}`} replace />;
  }

  const stageTitle =
    stageCard?.title[language] ?? systemLabels.title ?? stageId;
  const stageDescription =
    stageCard?.description[language] ?? systemLabels.description ?? "";
  const stageBadge =
    stageCard?.gradesLabel[language] || systemLabels.badge || "";
  const stageNumber = String(Math.max(0, stageIndex) + 1).padStart(2, "0");

  const handleGradeSelect = (gradeId: GradeId) => {
    navigate(`/level/${buildRouteId(system.id, gradeId)}`);
  };

  return (
    <div className="w-full bg-[#FAF8F5] pb-16 dark:bg-[#050B1A]">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* ── Breadcrumb / Header ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-4 py-2 text-sm font-bold text-slate-700 shadow-sm backdrop-blur transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:text-blue-700 hover:shadow-md dark:border-white/10 dark:bg-white/[0.05] dark:text-slate-200 dark:hover:border-blue-400/40 dark:hover:text-blue-300"
          >
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
            {t("home.backToSystems")}
          </button>

          {stageBadge && (
            <span
              className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-4 py-2 text-xs font-bold sm:text-sm ${palette.chip}`}
            >
              <GraduationCap className="h-4 w-4 shrink-0" strokeWidth={2.2} />
              <span className="truncate">{stageBadge}</span>
            </span>
          )}
        </div>

        {/* ── Stage hero panel ── */}
        <motion.section
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="relative overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-[#0B1B3F] via-[#0A1428] to-[#0B1530] p-6 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.55)] sm:p-10"
        >
          {/* شريط الـ accent الجانبي + هالة */}
          <div
            className={`absolute inset-y-0 start-0 w-1 ${palette.bar}`}
            aria-hidden
          />
          <div
            aria-hidden
            className="absolute -top-24 end-[-4rem] h-64 w-64 rounded-full blur-3xl"
            style={{ backgroundColor: `${palette.hex}26` }}
          />
          {/* رقم المرحلة المائي */}
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-10 end-4 select-none text-[140px] font-black leading-none tabular-nums md:text-[180px]"
            style={{ color: palette.hex, opacity: 0.08 }}
          >
            {stageNumber}
          </span>

          <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center">
            {/* صورة المرحلة أو أيقونةfallback */}
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 sm:h-28 sm:w-28">
              {stageCard?.image ? (
                <img
                  src={stageCard.image}
                  alt={stageCard.imageAlt[language]}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-white/[0.04]">
                  <GraduationCap className="h-10 w-10 text-slate-400" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                {t("home.chooseGrade")}
              </p>
              <h1 className="mt-1 text-3xl font-black leading-tight text-white sm:text-4xl">
                {stageTitle}
              </h1>
              {stageDescription && (
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300/80 sm:text-base">
                  {stageDescription}
                </p>
              )}
            </div>

            {/* عدد الصفوف */}
            <div className="flex items-center gap-3 self-start rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur md:self-center">
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${palette.hex}1f`, color: palette.hex }}
              >
                <BookOpen className="h-5 w-5" strokeWidth={2} />
              </span>
              <div>
                <p className="text-xl font-black leading-none text-white tabular-nums">
                  {system.grades.length}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-400">
                  {language === "ar" ? "مراحل دراسية" : "grades"}
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* ── Grade grid heading ── */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          transition={{ delay: 0.1 }}
          className="flex flex-col gap-2 px-1"
        >
          <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t("home.chooseGrade")}{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-500 to-violet-500 bg-clip-text text-transparent dark:from-blue-400 dark:via-indigo-300 dark:to-violet-300">
              {t("home.chooseGradeHighlight")}
            </span>
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            {t("home.chooseGradeDesc")}
          </p>
        </motion.div>

        {/* ── Grade cards ── */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {system.grades.map((gradeId, index) => {
            const labels = getGradeLabels(gradeId, system.id, language);
            const meta = getGradeMeta(gradeId);
            return (
              <GradeCard
                key={gradeId}
                index={index}
                total={system.grades.length}
                title={labels.title}
                description={labels.description}
                metaLabel={meta.label}
                metaLoading={meta.loading}
                onSelect={() => handleGradeSelect(gradeId)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
