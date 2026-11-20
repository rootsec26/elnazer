import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, GraduationCap } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { supabase } from "../../lib/supabase";
import {
  buildRouteId,
  getGradeLabels,
  getSystemLabels,
  resolveContentLevel,
  type SystemId,
  type GradeId,
} from "../../constants/systems";
import { buildLevelCards, type LevelCardData } from "../../data/levels";
import { useStageCards } from "../../hooks/useStageCards";
import { useAcademicSystems } from "../../hooks/useAcademicSystems";

type Step = "system" | "grade";

interface ChooseLevelSectionProps {
  onSelect: (systemId: string, gradeId: string) => void;
  onNavigate: (page: string, id?: string) => void;
}

/** صورة الكارت: بتدعم 4:3 وبتعرض placeholder شيك لو الصورة مش موجودة */
const LevelImage = ({ level, sizes }: { level: LevelCardData; sizes: string }) => {
  const { language, t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const alt = level.imageAlt[language];
  const showImage = !!level.image && !failed;

  if (!showImage) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-blue-50 via-indigo-50 to-sky-50 dark:from-[#0F1A38] dark:via-[#0B1530] dark:to-[#0A1428]"
        role="img"
        aria-label={alt}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100/70 text-[#2563EB] dark:bg-blue-500/15 dark:text-[#60A5FA]">
          <GraduationCap className="h-7 w-7" strokeWidth={1.8} />
        </span>
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
          {t("home.levelImageSoon")}
        </span>
      </div>
    );
  }

  return (
    // scale خفيف دايمًا عشان الحواف الشفافة بتاعة التصميم متبانش كفراغات
    <div className="h-full w-full scale-[1.02]">
      <img
        src={level.image!}
        alt={alt}
        loading="lazy"
        decoding="async"
        sizes={sizes}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={{ objectPosition: level.objectPosition ?? "center" }}
        className={`h-full w-full object-cover transition-all duration-500 ease-out group-hover:scale-[1.03] ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
};

const CARD_WIDTH_CLASS = "w-full md:w-[calc(50%-12px)] xl:w-[calc(25%-18px)]";

const LevelSkeletonCard = () => (
  <div className={`flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-card shadow-sm ${CARD_WIDTH_CLASS}`}>
    <div className="aspect-[910/591] w-full animate-pulse bg-muted" />
    <div className="flex flex-1 flex-col gap-3 p-5">
      <div className="h-3 w-24 animate-pulse rounded-full bg-muted" />
      <div className="h-5 w-3/4 animate-pulse rounded-md bg-muted" />
      <div className="h-4 w-full animate-pulse rounded-md bg-muted" />
      <div className="mt-auto h-11 w-full animate-pulse rounded-xl bg-muted" />
    </div>
  </div>
);

export const ChooseLevelSection = ({ onSelect, onNavigate }: ChooseLevelSectionProps) => {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState<Step>("system");
  const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);
  const [unitCounts, setUnitCounts] = useState<Record<string, number> | null>(null);
  const { rows: stageRows, loading: stagesLoading } = useStageCards();
  const { systems } = useAcademicSystems();

  // كروت المراحل: بيانات الداتابيز فوق الافتراضية — لو التحميل فشل أو الجدول فاضي
  // buildLevelCards بيرجع LEVEL_CARDS زي ما هي
  const levelCards = useMemo(() => buildLevelCards(stageRows), [stageRows]);
  const levelsLoading = unitCounts === null || stagesLoading;

  // عدد الوحدات لكل نظام — تجميعي من جدول units عبر resolveContentLevel
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("units")
          .select("id, secondary_level");
        if (cancelled) return;
        if (error || !data) {
          setUnitCounts({});
          return;
        }
        const counts: Record<string, number> = {};
        for (const unit of data) {
          const resolved = resolveContentLevel(unit.secondary_level);
          if (resolved) counts[resolved.systemId] = (counts[resolved.systemId] ?? 0) + 1;
        }
        setUnitCounts(counts);
      } catch {
        if (!cancelled) setUnitCounts({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSystemClick = (systemId: SystemId) => {
    const system = systems.find((s) => s.id === systemId);
    // Dynamic stages have a single implicit grade — go straight to their
    // materials page (route = the stage slug itself).
    if (system?.isDynamic) {
      onSelect(systemId, system.defaultGrade);
      onNavigate("level", systemId);
      return;
    }
    setSelectedSystem(systemId);
    setStep("grade");
  };

  const handleGradeClick = (gradeId: GradeId) => {
    if (!selectedSystem) return;
    onSelect(selectedSystem, gradeId);
    onNavigate("level", buildRouteId(selectedSystem, gradeId));
  };

  const handleBackClick = () => {
    setStep("system");
    setSelectedSystem(null);
  };

  const gradesForSystem = selectedSystem
    ? systems.find((s) => s.id === selectedSystem)?.grades ?? []
    : [];

  const unitsLabel = (systemId: SystemId): string | null => {
    if (unitCounts === null) return null; // still loading
    const count = unitCounts[systemId] ?? 0;
    if (count === 0) return null;
    return language === "ar"
      ? `${count} وحدة`
      : `${count} ${count === 1 ? "unit" : "units"}`;
  };

  const cardMotion = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: "-60px" },
      };

  return (
    <section className="relative py-12 md:py-24">
      {/* خلفية ضبابية ناعمة */}
      <div className="pointer-events-none absolute inset-x-0 top-1/3 -z-10 flex justify-center">
        <div className="h-72 w-full max-w-5xl rounded-full bg-gradient-to-r from-blue-200/40 via-indigo-100/50 to-sky-200/40 blur-3xl dark:from-blue-500/10 dark:via-blue-500/5 dark:to-blue-500/10" />
      </div>

      {/* العنوان */}
      <div className="mb-10 text-center md:mb-14">
        <h2 className="text-3xl font-black leading-tight text-foreground sm:text-4xl lg:text-[44px]">
          {t("home.chooseLevel")}{" "}
          <span className="text-primary">{t("home.chooseLevelHighlight")}</span>
        </h2>
        <p className="mx-auto mt-4 line-clamp-1 max-w-3xl text-base text-muted-foreground sm:text-lg">
          {t("home.chooseLevelDesc")}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {step === "system" ? (
          <motion.div
            key="system"
            initial={reduceMotion ? false : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: -24 }}
            transition={{ duration: 0.3 }}
          >
            {/* Skeleton أثناء تحميل الأعداد وبيانات الكروت */}
            {levelsLoading && (
              <div className="flex flex-wrap justify-center gap-6">
                {levelCards.map((level) => (
                  <LevelSkeletonCard key={level.id} />
                ))}
              </div>
            )}

            {/* flex-wrap + justify-center: أي عدد مراحل (5، 6، أكتر) بيتوزع
                بشكل مظبوط وكروت آخر صف بتتوسّط تلقائيًا */}
            <div className={levelsLoading ? "hidden" : "flex flex-wrap justify-center gap-6"}>
              {levelCards.map((level, index) => {
                const countLabel = unitsLabel(level.id);
                return (
                  <motion.div
                    key={level.id}
                    {...cardMotion}
                    transition={{ duration: 0.5, delay: reduceMotion ? 0 : index * 0.08 }}
                    whileHover={reduceMotion ? undefined : { y: -4 }}
                    whileTap={{ scale: 0.98 }}
                    role="button"
                    tabIndex={0}
                    aria-label={level.title[language]}
                    onClick={() => handleSystemClick(level.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSystemClick(level.id);
                      }
                    }}
                    className={`group flex h-full cursor-pointer flex-col overflow-hidden rounded-[20px] border border-border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.05),0_8px_24px_-8px_rgba(16,24,40,0.12)] transition-shadow duration-300 hover:shadow-[0_2px_4px_rgba(16,24,40,0.06),0_20px_40px_-12px_rgba(37,99,235,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2 dark:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)] dark:hover:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6)] ${CARD_WIDTH_CLASS}`}
                  >
                    {/* منطقة الصورة 910/591 بعرض الكارت كامل */}
                    <div className="relative aspect-[910/591] w-full overflow-hidden bg-card">
                      <LevelImage
                        level={level}
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
                      />
                    </div>

                    {/* المحتوى */}
                    <div className="flex flex-1 flex-col p-5">
                      {/* شارة الصفوف فوق العنوان */}
                      <span className="mb-2 inline-flex w-fit max-w-full items-center truncate rounded-full border border-border bg-muted/70 px-3 py-1 text-[13px] font-bold text-foreground">
                        {level.gradesLabel[language]}
                      </span>
                      <h3 className="text-lg font-bold leading-snug text-foreground">
                        {level.title[language]}
                      </h3>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {level.description[language]}
                      </p>

                      {/* سطر المعلومات */}
                      <div className="mt-3 flex min-h-5 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        {unitCounts === null ? (
                          <span className="inline-block h-3.5 w-20 animate-pulse rounded-full bg-muted" />
                        ) : countLabel ? (
                          <>
                            <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                            <span>{countLabel}</span>
                          </>
                        ) : null}
                      </div>

                      {/* CTA بعرض الكارت */}
                      <div className="mt-auto pt-4">
                        <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-colors duration-300 group-hover:bg-[#1D4ED8]">
                          <span>{t("home.accessMaterials")}</span>
                          <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="grade"
            initial={reduceMotion ? false : { opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: 24 }}
            transition={{ duration: 0.3 }}
          >
            <div className="mb-8 flex items-center justify-between gap-4">
              <button
                onClick={handleBackClick}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm transition-all hover:bg-muted hover:shadow-md"
              >
                <ArrowRight className="h-4 w-4" />
                {t("home.backToSystems")}
              </button>
              {selectedSystem && (
                <span className="inline-flex items-center rounded-full bg-[#2563EB] px-4 py-2 text-sm font-bold text-white shadow-md dark:bg-[#1D4ED8]">
                  {levelCards.find((l) => l.id === selectedSystem)?.title[language] ??
                    getSystemLabels(selectedSystem, language).title}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gradesForSystem.map((gradeId, index) => {
                const labels = getGradeLabels(gradeId, selectedSystem!, language);
                return (
                  <motion.div
                    key={gradeId}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: reduceMotion ? 0 : index * 0.08 }}
                    whileHover={reduceMotion ? undefined : { y: -4 }}
                    whileTap={{ scale: 0.97 }}
                    role="button"
                    tabIndex={0}
                    aria-label={labels.title}
                    onClick={() => handleGradeClick(gradeId as GradeId)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleGradeClick(gradeId as GradeId);
                      }
                    }}
                    className="group flex h-full cursor-pointer flex-col rounded-[20px] border border-border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.05),0_8px_24px_-8px_rgba(16,24,40,0.12)] transition-shadow duration-300 hover:shadow-[0_2px_4px_rgba(16,24,40,0.06),0_20px_40px_-12px_rgba(37,99,235,0.25)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2 dark:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)]"
                  >
                    <h3 className="text-xl font-bold text-foreground">{labels.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                      {labels.description}
                    </p>
                    <div className="mt-auto pt-5">
                      <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.5)] transition-colors duration-300 group-hover:bg-[#1D4ED8]">
                        <span>{t("home.accessMaterials")}</span>
                        <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
