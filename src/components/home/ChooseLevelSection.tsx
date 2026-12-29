import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "@/lib/motion";
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Blocks,
  ChevronsLeft,
  ChevronsRight,
  GraduationCap,
  Layers,
  School,
} from "lucide-react";
import { useLanguage, type Language } from "../../contexts/LanguageContext";
import { supabase } from "../../lib/supabase";
import {
  resolveContentLevel,
  type SystemId,
} from "../../constants/systems";
import { buildLevelCards, type LevelCardData } from "../../data/levels";
import { useStageCards } from "../../hooks/useStageCards";
import { useAcademicSystems } from "../../hooks/useAcademicSystems";
import { paletteFor, type StagePalette } from "./stageTheme";

// Spotlight Focus — lazy chunk منفصل عشان مياخدش من bundle الصفحة
const StageSpotlight = lazy(() => import("./StageSpotlight"));

interface ChooseLevelSectionProps {
  onSelect: (systemId: string, gradeId: string) => void;
  onNavigate: (page: string, id?: string) => void;
}

/** صورة الكارت: بتدعم 4:3 وبتعرض placeholder شيك لو الصورة مش موجودة */
const LevelImage = ({
  level,
  sizes,
  priority = false,
  objectPosition,
}: {
  level: LevelCardData;
  sizes: string;
  priority?: boolean;
  /** تجاوز الـ object-position الافتراضي من الداتا — للـ scroll card بنستخدم "center top" */
  objectPosition?: string;
}) => {
  const { language, t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const alt = level.imageAlt[language];
  const showImage = !!level.image && !failed;

  if (!showImage) {
    return (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-blue-50 via-indigo-50 to-sky-50 dark:from-[#131c2e] dark:via-[#131c2e] dark:to-[#0b101b]"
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
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        sizes={sizes}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        style={{ objectPosition: objectPosition ?? level.objectPosition ?? "center" }}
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

/* ─────────────────────────────────────────────────────────────
   Stage Rail — "اختار السنة"
   شريط مراحل أفقي (pills) فوق + rail كروت scroll-snap تحته.
   التنقل بسكرول أفقي طبيعي: سحب/تراكباد/عجلة ماوس (بتتحول
   أفقي جوه الـ rail بس) — من غير scroll-jacking ولا Lenis
   ولا motion values لكل فريم، فالأداء خفيف على أي جهاز.
   ───────────────────────────────────────────────────────────── */

const STAGE_ICONS = [School, BookMarked, GraduationCap, Blocks, Layers, BookOpen];
const ICON_BY_ID: Record<string, number> = {
  general: 0,
  azhari: 1,
  baccalaureate: 2,
  preparatory: 3,
};
const iconFor = (level: LevelCardData, index: number) =>
  STAGE_ICONS[ICON_BY_ID[level.id] ?? (4 + index) % STAGE_ICONS.length];

/* ── حبّة مرحلة في الشريط العلوي — الخلفية النشطة بتتحرك
      بين الحبات بـ layoutId بلون المرحلة ── */
const StagePill = ({
  level,
  index,
  palette,
  active,
  buttonRef,
  onClick,
}: {
  level: LevelCardData;
  index: number;
  palette: StagePalette;
  active: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onClick: () => void;
}) => {
  const { language } = useLanguage();
  const StageIcon = iconFor(level, index);
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`relative flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-bold transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 sm:text-sm ${
        active
          ? "border-transparent text-white"
          : "border-border bg-card text-muted-foreground hover:border-foreground/20 hover:text-foreground"
      }`}
    >
      {active && (
        <motion.span
          layoutId="stage-pill-active"
          className="absolute inset-0 rounded-full"
          style={{ backgroundColor: palette.hex }}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <StageIcon className="relative h-4 w-4 shrink-0" strokeWidth={2.2} />
      <span className="relative whitespace-nowrap">{level.title[language]}</span>
    </button>
  );
};

/* ── كارت مرحلة عريض جوه الـ rail — ثابت (مفيش scroll-driven
      transforms)، كل الحركة جاية من الـ native scroll-snap ── */
const StageCard = ({
  level,
  index,
  language,
  palette,
  unitsLabel,
  onOpen,
  priority,
  onSpotlight,
  spotlightId,
}: {
  level: LevelCardData;
  index: number;
  language: Language;
  palette: StagePalette;
  unitsLabel: string | null;
  onOpen: () => void;
  priority: boolean;
  /** فتح الـ Spotlight Focus على صورة المرحلة */
  onSpotlight: () => void;
  /** layoutId مشترك مع صورة الـ spotlight */
  spotlightId: string;
}) => {
  const { t } = useLanguage();
  const StageIcon = iconFor(level, index);

  // ── Spotlight triggers: hover intent للديسكتوب، tap للتاتش،
  //    كيبورد Enter/Space — كلها على منطقة الصورة بس ──
  const finePointer = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    []
  );
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    },
    []
  );

  const handlePointerEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(onSpotlight, 140);
  };
  const handlePointerLeave = () => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  };
  const handleImageClick = (e: React.MouseEvent) => {
    if (finePointer) return; // ديسكتوب: الـ hover هو اللي بيفتح
    e.stopPropagation();
    onSpotlight();
  };
  const handleImageKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      onSpotlight();
    }
  };

  // الـ gradient mask بيبهت الحافة اللي بتلمس المحتوى عشان الصورة تندمج
  // مع خلفية الكارت بدل الحد القاطع — الاتجاه بيتعكس حسب RTL/LTR
  const seamMask =
    language === "ar"
      ? "linear-gradient(to left, black 55%, transparent 96%)"
      : "linear-gradient(to right, black 55%, transparent 96%)";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={level.title[language]}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className="group relative flex h-full w-full flex-col overflow-hidden rounded-[30px] border border-border/60 bg-card shadow-[0_10px_36px_-14px_rgba(16,24,40,0.22)] transition-shadow duration-300 hover:shadow-[0_16px_48px_-14px_rgba(16,24,40,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2 dark:border-white/10 dark:shadow-[0_16px_48px_-16px_rgba(0,0,0,0.55)] dark:hover:shadow-[0_20px_56px_-16px_rgba(0,0,0,0.65)] md:flex-row"
    >
      {/* خلفية مميزة لكل مرحلة + شريط الـ accent الجانبي */}
      <div className={`absolute inset-0 ${palette.cardBg}`} aria-hidden />
      <div className={`absolute inset-y-0 start-0 w-[5px] ${palette.bar}`} aria-hidden />

      <div className="relative flex h-full w-full flex-col md:flex-row">
        {/* الصورة — بعرض ثابت ~40% وارتفاع الكارت بالكامل على الديسكتوب،
            وفوق على الموبايل. object-position: center top عشان الوش يبان
            بنفس الـ framing في كل المراحل */}
        <div
          role="button"
          tabIndex={0}
          aria-label={level.title[language]}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
          onClick={handleImageClick}
          onKeyDown={handleImageKeyDown}
          className="relative h-[38%] w-full shrink-0 cursor-zoom-in overflow-hidden md:h-full md:w-[40%] lg:w-[38%]"
          style={{ maskImage: seamMask, WebkitMaskImage: seamMask }}
        >
          {/* layoutId = shared-element transition مع صورة الـ spotlight */}
          <motion.div layoutId={spotlightId} className="h-full w-full">
            <LevelImage
              level={level}
              priority={priority}
              objectPosition="center top"
              sizes="(max-width: 768px) 90vw, 400px"
            />
          </motion.div>
        </div>

        {/* المحتوى */}
        <div className="flex flex-1 flex-col justify-center gap-2.5 p-5 md:gap-4 md:p-8 lg:p-9">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-3 py-1 text-[11px] font-bold sm:text-xs ${palette.chip}`}
            >
              <StageIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
              <span className="truncate">{level.gradesLabel[language]}</span>
            </span>
          </div>
          <h3 className="text-[clamp(1.35rem,2.4vw,2.25rem)] font-black leading-tight text-foreground">
            {level.title[language]}
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {level.description[language]}
          </p>
          <div className="flex min-h-5 items-center gap-1.5 text-[11px] font-semibold text-muted-foreground sm:text-xs">
            {unitsLabel ? (
              <>
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" />
                <span>{unitsLabel}</span>
              </>
            ) : null}
          </div>
          <div className="pt-1.5">
            <button
              type="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.45)] transition-all duration-300 hover:bg-[#1D4ED8] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2 sm:text-sm md:w-auto"
            >
              <span>{t("home.accessMaterials")}</span>
              <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ── الـ rail الكامل: pills + كروت scroll-snap ── */
const LevelsStageRail = ({
  levelCards,
  getUnitsLabel,
  onSystemClick,
}: {
  levelCards: LevelCardData[];
  getUnitsLabel: (systemId: SystemId) => string | null;
  onSystemClick: (systemId: SystemId) => void;
}) => {
  const { language, t, dir } = useLanguage();
  const reduceMotion = useReducedMotion();
  const railRef = useRef<HTMLDivElement>(null);
  const pillsRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const count = levelCards.length;
  const [activeIndex, setActiveIndex] = useState(0);
  // Spotlight Focus — مرحلة واحدة مفتوحة في كل لحظة
  const [spotlight, setSpotlight] = useState<{
    level: LevelCardData;
    index: number;
  } | null>(null);

  // المرحلة النشطة = الكارت الأقرب لمركز الـ rail.
  // scroll listener واحد + rAF throttle — مفيش motion values.
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const center = el.getBoundingClientRect().left + el.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      el.querySelectorAll<HTMLElement>("[data-stage-index]").forEach((node) => {
        const rect = node.getBoundingClientRect();
        const d = Math.abs(rect.left + rect.width / 2 - center);
        if (d < bestDist) {
          bestDist = d;
          best = Number(node.dataset.stageIndex);
        }
      });
      setActiveIndex((prev) => (prev === best ? prev : best));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [count]);

  // تحويل عجلة الماوس الرأسية لحركة أفقية جوه الـ rail بس.
  // عند أول/آخر مرحلة بنسيب الصفحة تسكرول عادي (مفيش scroll-jacking).
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 4) return;
      // RTL: scrollLeft سالب (0 = البداية، -max = النهاية) — العكس في LTR
      const rtl = getComputedStyle(el).direction === "rtl";
      const lo = rtl ? -max : 0;
      const hi = rtl ? 0 : max;
      const target = Math.min(hi, Math.max(lo, el.scrollLeft + e.deltaY * (rtl ? -1 : 1)));
      if (target === el.scrollLeft) return; // عند الحد — سيب الصفحة تسكرول
      e.preventDefault();
      el.scrollLeft = target;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  // المشوار على حبّة الـ pill النشطة — سكرول أفقي جوه الشريط بس.
  // scrollIntoView كان بيسكرول كل الـ ancestors بما فيهم الـ window،
  // فبينزّل الصفحة تلقائياً لقسم المراحل عند أول تحميل.
  useEffect(() => {
    const container = pillsRef.current;
    const pill = pillRefs.current[activeIndex];
    if (!container || !pill) return;
    const pillRect = pill.getBoundingClientRect();
    const boxRect = container.getBoundingClientRect();
    const diff =
      pillRect.left + pillRect.width / 2 - (boxRect.left + boxRect.width / 2);
    container.scrollTo({
      left: container.scrollLeft + diff,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [activeIndex, reduceMotion]);

  const scrollToStage = (index: number) => {
    railRef.current
      ?.querySelector<HTMLElement>(`[data-stage-index="${index}"]`)
      ?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
  };

  // أسهم الكيبورد على الـ rail — الاتجاه بيتعكس حسب RTL/LTR
  const handleRailKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const forwardKey = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const delta = e.key === forwardKey ? 1 : -1;
    const next = Math.min(count - 1, Math.max(0, activeIndex + delta));
    if (next === activeIndex) return;
    e.preventDefault();
    scrollToStage(next);
  };

  return (
    <div className="flex flex-col gap-5 md:gap-7">
      {/* eyebrow + عداد المراحل + شريط الحبات */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-end justify-between gap-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {t("home.pickYear")}
          </p>
          <p
            className="text-xs font-black tabular-nums text-muted-foreground/70"
            aria-hidden
          >
            {String(activeIndex + 1).padStart(2, "0")}
            <span className="mx-1 text-muted-foreground/40">/</span>
            {String(count).padStart(2, "0")}
          </p>
        </div>
        <div
          ref={pillsRef}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0"
          role="group"
          aria-label={t("home.pickYear")}
        >
          {levelCards.map((level, index) => (
            <StagePill
              key={level.id}
              level={level}
              index={index}
              palette={paletteFor(level, index)}
              active={index === activeIndex}
              buttonRef={(el) => {
                pillRefs.current[index] = el;
              }}
              onClick={() => scrollToStage(index)}
            />
          ))}
        </div>
      </div>

      {/* الـ rail — الكروت الجانبية بتبان كنظرة مسبقة (peek) */}
      <div
        ref={railRef}
        onKeyDown={handleRailKeyDown}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:px-2"
        role="region"
        aria-label={t("home.pickYear")}
      >
        {levelCards.map((level, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={level.id}
              data-stage-index={index}
              className={`h-[430px] w-[86%] shrink-0 snap-center transition-all duration-300 sm:h-[400px] sm:w-[80%] md:h-[clamp(300px,40vh,380px)] md:w-[min(880px,88%)] lg:w-[min(920px,86%)] ${
                isActive ? "" : "scale-[0.98] opacity-55"
              }`}
            >
              <StageCard
                level={level}
                index={index}
                language={language}
                palette={paletteFor(level, index)}
                unitsLabel={getUnitsLabel(level.id)}
                onOpen={() => onSystemClick(level.id)}
                priority={index <= 1}
                onSpotlight={() => setSpotlight({ level, index })}
                spotlightId={`stage-spotlight-${level.id}`}
              />
            </div>
          );
        })}
      </div>

      {/* تلميح السكرول الأفقي — الاتجاه بيتعكس حسب RTL/LTR */}
      <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground/80 lg:justify-start">
        {dir === "rtl" ? (
          <ChevronsLeft className="h-3.5 w-3.5 animate-pulse" />
        ) : (
          <ChevronsRight className="h-3.5 w-3.5 animate-pulse" />
        )}
        {t("home.scrollHint")}
      </p>

      {/* Spotlight Focus — Portal (z-120) فوق كل حاجة بما فيها السايدبار */}
      <AnimatePresence>
        {spotlight && (
          <Suspense fallback={null}>
            <StageSpotlight
              level={spotlight.level}
              palette={paletteFor(spotlight.level, spotlight.index)}
              unitsLabel={getUnitsLabel(spotlight.level.id)}
              onOpen={() => {
                onSystemClick(spotlight.level.id);
                setSpotlight(null);
              }}
              onClose={() => setSpotlight(null)}
            />
          </Suspense>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ─────────────────────────────────────────────────────────────
   LevelsGridLegacy — الكروت القديمة (fallback لـ reduced-motion)
   ───────────────────────────────────────────────────────────── */
const LevelsGridLegacy = ({
  levelCards,
  levelsLoading,
  getUnitsLabel,
  onSystemClick,
}: {
  levelCards: LevelCardData[];
  levelsLoading: boolean;
  getUnitsLabel: (systemId: SystemId) => string | null;
  onSystemClick: (systemId: SystemId) => void;
}) => {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion();
  const unitCountsLoading = levelsLoading;

  const cardMotion = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: "-60px" },
      };

  return (
    <>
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
          const countLabel = getUnitsLabel(level.id);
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
              onClick={() => onSystemClick(level.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSystemClick(level.id);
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
                  {unitCountsLoading ? (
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
    </>
  );
};

export const ChooseLevelSection = ({ onSelect, onNavigate }: ChooseLevelSectionProps) => {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion();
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
    // Core stages → dedicated grade-selection page (/stage/:stageId)
    onNavigate("stage", systemId);
  };

  const getUnitsLabel = (systemId: SystemId): string | null => {
    if (unitCounts === null) return null; // still loading
    const count = unitCounts[systemId] ?? 0;
    if (count === 0) return null;
    return language === "ar"
      ? `${count} وحدة`
      : `${count} ${count === 1 ? "unit" : "units"}`;
  };

  // الـ rail محتاج مرحلتين على الأقل؛ غير كده fallback عادي
  const useStageRail = !reduceMotion && levelCards.length >= 2;

  return (
    <section className="relative py-12 md:py-20">
      {/* خلفية ضبابية ناعمة */}
      <div className="pointer-events-none absolute inset-x-0 top-1/3 -z-10 flex justify-center">
        <div className="h-72 w-full max-w-5xl rounded-full bg-gradient-to-r from-blue-200/40 via-indigo-100/50 to-sky-200/40 blur-3xl dark:from-blue-500/10 dark:via-blue-500/5 dark:to-blue-500/10" />
      </div>

      {/* العنوان */}
      <div className="mb-10 text-center md:mb-12">
        <h2 className="text-3xl font-black leading-tight text-foreground sm:text-4xl lg:text-[44px]">
          {t("home.chooseLevel")}{" "}
          <span className="text-primary">{t("home.chooseLevelHighlight")}</span>
        </h2>
        <p className="mx-auto mt-4 line-clamp-1 max-w-3xl text-base text-muted-foreground sm:text-lg">
          {t("home.chooseLevelDesc")}
        </p>
      </div>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.3 }}
      >
        {levelsLoading || !useStageRail ? (
          <LevelsGridLegacy
            levelCards={levelCards}
            levelsLoading={levelsLoading}
            getUnitsLabel={getUnitsLabel}
            onSystemClick={handleSystemClick}
          />
        ) : (
          <LevelsStageRail
            levelCards={levelCards}
            getUnitsLabel={getUnitsLabel}
            onSystemClick={handleSystemClick}
          />
        )}
      </motion.div>
    </section>
  );
};
