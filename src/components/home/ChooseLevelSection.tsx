import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useMotionValueEvent,
  type MotionValue,
} from "framer-motion";
import Lenis from "lenis";
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Blocks,
  ChevronsDown,
  GraduationCap,
  Layers,
  School,
} from "lucide-react";
import { useLanguage, type Language } from "../../contexts/LanguageContext";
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

// Spotlight Focus — lazy chunk منفصل عشان مياخدش من bundle الصفحة
const StageSpotlight = lazy(() => import("./StageSpotlight"));

type Step = "system" | "grade";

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
   Scroll Storytelling — "اختار مستواك"
   كل مرحلة بتاخد 100vh من السكرول، والانتقالات مربوطة بـ scroll
   progress (opacity / translateY / scale) — بدون scroll-jacking.
   ───────────────────────────────────────────────────────────── */

interface StagePalette {
  hex: string;
  bar: string;
  chip: string;
  cardBg: string;
  iconChip: string;
}

/**
 * باليت لكل مرحلة — متناسقة مع هوية المنصة الزرقاء.
 * ترتيبها مرتبط بالأنظمة الأساسية، وأي مرحلة ديناميكية جديدة
 * بتاخد باليت إضافية من الدورة تلقائيًا.
 */
const PALETTES: StagePalette[] = [
  {
    // blue — الثانوية العامة
    hex: "#2563EB",
    bar: "bg-blue-500",
    chip: "border-blue-200/70 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300",
    cardBg:
      "bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-[#0B1B3F] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  },
  {
    // emerald — الثانوية الأزهرية
    hex: "#059669",
    bar: "bg-emerald-500",
    chip: "border-emerald-200/70 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
    cardBg:
      "bg-gradient-to-br from-emerald-50 via-white to-teal-50 dark:from-[#0A2E24] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    // amber — البكالوريا
    hex: "#D97706",
    bar: "bg-amber-500",
    chip: "border-amber-200/70 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    cardBg:
      "bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-[#3A2408] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    // violet — المرحلة الإعدادية
    hex: "#7C3AED",
    bar: "bg-violet-500",
    chip: "border-violet-200/70 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
    cardBg:
      "bg-gradient-to-br from-violet-50 via-white to-purple-50 dark:from-[#221245] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    // rose — مراحل ديناميكية إضافية
    hex: "#E11D48",
    bar: "bg-rose-500",
    chip: "border-rose-200/70 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
    cardBg:
      "bg-gradient-to-br from-rose-50 via-white to-pink-50 dark:from-[#3A0F22] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  },
  {
    // cyan — مراحل ديناميكية إضافية
    hex: "#0891B2",
    bar: "bg-cyan-500",
    chip: "border-cyan-200/70 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300",
    cardBg:
      "bg-gradient-to-br from-cyan-50 via-white to-sky-50 dark:from-[#0A2A33] dark:via-[#0A1428] dark:to-[#0B1530]",
    iconChip: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
  },
];

const PALETTE_BY_ID: Record<string, number> = {
  general: 0,
  azhari: 1,
  baccalaureate: 2,
  preparatory: 3,
};

const paletteFor = (level: LevelCardData, index: number): StagePalette =>
  PALETTES[PALETTE_BY_ID[level.id] ?? (4 + index) % PALETTES.length];

const STAGE_ICONS = [School, BookMarked, GraduationCap, Blocks, Layers, BookOpen];
const ICON_BY_ID: Record<string, number> = {
  general: 0,
  azhari: 1,
  baccalaureate: 2,
  preparatory: 3,
};
const iconFor = (level: LevelCardData, index: number) =>
  STAGE_ICONS[ICON_BY_ID[level.id] ?? (4 + index) % STAGE_ICONS.length];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * تشكيل مسافة المرحلة (hold → swap):
 * المرحلة بتفضل ثابتة تمامًا أول ~18% من المسافة بين مرحلتين،
 * وبعدين الانتقال بيحصل في نافذة ~50% بـ smoothstep — كده كل مرحلة
 * "تستقر" على الشاشة قبل ما التالية تدخل، والانتقال حاسم وسريع
 * بدل fade بطيء ممتد على السكرول كله.
 */
const HOLD = 0.18;
const SWAP = 0.5;
const shapeDistance = (d: number): number => {
  const ad = Math.abs(d);
  if (ad <= HOLD) return 0;
  if (ad >= HOLD + SWAP) return Math.sign(d);
  const t = (ad - HOLD) / SWAP;
  const e = t * t * (3 - 2 * t); // smoothstep
  return Math.sign(d) * e;
};

/* ── كارت مرحلة واحد: كل الخصائص مربوطة بـ scroll progress ── */
const ScrollStageCard = ({
  progress,
  index,
  count,
  level,
  language,
  palette,
  unitsLabel,
  onOpen,
  priority,
  visible,
  active,
  onSpotlight,
  spotlightId,
}: {
  progress: MotionValue<number>;
  index: number;
  count: number;
  level: LevelCardData;
  language: Language;
  palette: StagePalette;
  unitsLabel: string | null;
  onOpen: () => void;
  priority: boolean;
  visible: boolean;
  /** المرحلة النشطة حاليًا — بس هي اللي بتاخد كلكات/فوكس */
  active: boolean;
  /** فتح الـ Spotlight Focus على صورة المرحلة */
  onSpotlight: () => void;
  /** layoutId مشترك مع صورة الـ spotlight (undefined مع reduced-motion) */
  spotlightId?: string;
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
    if (!active || e.pointerType !== "mouse") return;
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
  // d = المسافة بين مرحلة السكرول الحالية والمرحلة دي (0 = في النص بالظبط)
  const distance = useTransform(progress, (p) => p * (count - 1) - index);
  const shapedRaw = useTransform(distance, shapeDistance);
  // spring خفيف على مسافة المرحلة — بيمتص أي رعشة في السكرول
  // وبيخلي تبديل المراحل buttery بدل ما يلحق السكرول حرفيًا
  const shaped = useSpring(shapedRaw, {
    stiffness: 100,
    damping: 30,
    mass: 0.5,
  });
  // نمط deck/carousel: الكارت بيفضل opaque طول معظم الانتقال
  // وبينسحب أفقيًا — الـ fade بيحصل بس في آخر 45% عشان ميبانش
  // كأنه بيختفي mid-transition. الاتجاه: الجديد بيدخل من اليمين
  // والقديم بيخرج شمال (طبيعي في RTL).
  const opacity = useTransform(shaped, (d) => {
    const a = Math.abs(d);
    return a <= 0.55 ? 1 : Math.max(0, 1 - (a - 0.55) / 0.45);
  });
  const x = useTransform(shaped, (d) => d * 90);
  const y = useTransform(shaped, (d) => d * 12);
  const scale = useTransform(shaped, (d) => 1 - Math.abs(d) * 0.05);

  // الـ gradient mask بيبهت الحافة اللي بتلمس المحتوى عشان الصورة تندمج
  // مع خلفية الكارت بدل الحد القاطع — الاتجاه بيتعكس حسب RTL/LTR
  const seamMask =
    language === "ar"
      ? "linear-gradient(to left, black 55%, transparent 96%)"
      : "linear-gradient(to right, black 55%, transparent 96%)";

  return (
    <motion.div
      className={`absolute inset-0 flex items-center justify-center p-1 sm:p-2 max-md:p-0 ${visible ? "" : "invisible"} ${active ? "" : "pointer-events-none"}`}
      style={{ opacity, x, y, scale, willChange: "transform, opacity" }}
      aria-hidden={!active}
    >
      <div
        role="button"
        tabIndex={active ? 0 : -1}
        aria-label={level.title[language]}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen();
          }
        }}
        className="group relative flex h-full w-full max-w-[940px] flex-col overflow-hidden rounded-[30px] border border-border/60 bg-card shadow-[0_10px_36px_-14px_rgba(16,24,40,0.22)] transition-shadow duration-300 hover:shadow-[0_16px_48px_-14px_rgba(16,24,40,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2 dark:border-white/10 dark:shadow-[0_16px_48px_-16px_rgba(0,0,0,0.55)] dark:hover:shadow-[0_20px_56px_-16px_rgba(0,0,0,0.65)] md:h-[clamp(300px,40vh,380px)] md:w-[min(940px,100%)] md:flex-row"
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
            tabIndex={active ? 0 : -1}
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
                tabIndex={active ? 0 : -1}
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
    </motion.div>
  );
};

/* ── بلوك معلومات المرحلة (رقم + عنوان + وصف) مع crossfade ── */
const ScrollInfoBlock = ({
  progress,
  index,
  count,
  level,
  language,
  palette,
  isActive,
}: {
  progress: MotionValue<number>;
  index: number;
  count: number;
  level: LevelCardData;
  language: Language;
  palette: StagePalette;
  isActive: boolean;
}) => {
  const distance = useTransform(progress, (p) => p * (count - 1) - index);
  const shapedRaw = useTransform(distance, shapeDistance);
  const shaped = useSpring(shapedRaw, {
    stiffness: 100,
    damping: 30,
    mass: 0.5,
  });
  // نفس منطق الكارت: النص يفضل واضح طول الانتقال تقريبًا
  // والـ fade في الآخر — مع drift رأسي خفيف جدًا
  const opacity = useTransform(shaped, (d) => {
    const a = Math.abs(d);
    return a <= 0.55 ? 1 : Math.max(0, 1 - (a - 0.55) / 0.45);
  });
  const y = useTransform(shaped, (d) => d * 22);
  // scale خفيف على الرقم الكبير بس — crossfade أنعم من غير ما يهز العنوان
  const numScale = useTransform(shaped, (d) => 1 - Math.min(Math.abs(d), 1) * 0.05);

  return (
    <motion.div
      className="absolute inset-0 flex flex-col justify-center"
      style={{ opacity, y, willChange: "transform, opacity" }}
      aria-hidden={!isActive}
    >
      <motion.div
        className="font-black leading-none tabular-nums"
        style={{
          scale: numScale,
          color: palette.hex,
          fontSize: "clamp(56px, 9vw, 144px)",
          textShadow: `0 8px 40px ${palette.hex}33`,
        }}
        aria-hidden
      >
        {String(index + 1).padStart(2, "0")}
      </motion.div>
      <h3 className="mt-1 text-xl font-black leading-tight text-foreground md:text-3xl lg:text-[2.5rem]">
        {level.title[language]}
      </h3>
      <p className="mt-2 hidden max-w-md text-sm leading-relaxed text-muted-foreground md:block lg:text-base">
        {level.description[language]}
      </p>
    </motion.div>
  );
};

/* ── شريط تقدم من N قطع — كل قطعة button بينقل للمرحلة ── */
const ProgressSegment = ({
  progress,
  index,
  count,
  palette,
  label,
  active,
  onClick,
}: {
  progress: MotionValue<number>;
  index: number;
  count: number;
  palette: StagePalette;
  label: string;
  active: boolean;
  onClick: () => void;
}) => {
  // تعبئة تراكمية: القطعة i بتتملى لما مرحلة السكرول توصل i
  const fill = useTransform(progress, (p) =>
    clamp01(p * (count - 1) - index + 1)
  );
  const width = useTransform(fill, (v) => `${v * 100}%`);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "step" : undefined}
      className="group flex-1 cursor-pointer rounded-full p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/60 focus-visible:ring-offset-2"
    >
      <span className="relative block h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <motion.span
          style={{ width, willChange: "width" }}
          className={`absolute inset-y-0 start-0 rounded-full ${palette.bar} transition-opacity ${
            active ? "opacity-100" : "opacity-60 group-hover:opacity-100"
          }`}
        />
      </span>
    </button>
  );
};

/* ── قسم السكرول الكامل ── */
const LevelsScrollStory = ({
  levelCards,
  getUnitsLabel,
  onSystemClick,
}: {
  levelCards: LevelCardData[];
  getUnitsLabel: (systemId: SystemId) => string | null;
  onSystemClick: (systemId: SystemId) => void;
}) => {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const count = levelCards.length;

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  // Lenis — smooth scroll خفيف (~3KB). بيشتغل على window scroll
  // فـ useScroll/framer-motion بيفضل متزامن تلقائيًا (نفس scrollY).
  // المكوّن ده بيترندر بس لما !reduceMotion — فالـ smoothing
  // مش بيفعّل أصلًا مع prefers-reduced-motion.
  const lenisRef = useRef<Lenis | null>(null);
  useEffect(() => {
    const lenis = new Lenis({
      lerp: 0.09, // سلاسة بين 0.08–0.1 حسب ذوقك
      smoothWheel: true,
      smoothTouch: false, // touch يفضل native momentum — ميتكسرش على الموبايل
      wheelMultiplier: 1,
    });
    lenisRef.current = lenis;
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // preload صورة المرحلة التانية — عشان الـ crossfade ما يقطعش
  useEffect(() => {
    const next = levelCards[1]?.image;
    if (!next) return;
    const img = new Image();
    img.decoding = "async";
    img.src = next;
  }, [levelCards]);

  // ملاحظة: مفيش position:sticky لأن Layout_root عليه overflow-hidden
  // فبيكسر الـ sticky — بدلها بنثبّت البانل بـ translateY مربوط بنفس
  // scrollYProgress (نفس سلوك الـ sticky بالظبط).
  const [scrollable, setScrollable] = useState(0);
  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const panel = panelRef.current;
      if (!track || !panel) return;
      setScrollable(Math.max(0, track.offsetHeight - panel.offsetHeight));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [count]);

  const panelY = useTransform(scrollYProgress, (p) => p * scrollable);

  // تلميح السكرول: يظهر في البداية ويختفي بـ fade ناعم أول ما المستخدم يتحرك
  const hintOpacity = useTransform(scrollYProgress, [0, 0.12], [1, 0]);
  const hintY = useTransform(scrollYProgress, [0, 0.12], [0, -10]);

  // المرحلة النشطة (أقرب عدد صحيح) — بتتحكم في الـ visibility/accessibility بس
  const [activeIndex, setActiveIndex] = useState(0);
  // Spotlight Focus — مرحلة واحدة مفتوحة في كل لحظة
  const [spotlight, setSpotlight] = useState<{
    level: LevelCardData;
    index: number;
  } | null>(null);
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const next = Math.min(count - 1, Math.max(0, Math.round(v * (count - 1))));
    setActiveIndex((prev) => (prev === next ? prev : next));
  });

  const scrollToStage = (index: number) => {
    const el = trackRef.current;
    if (!el || count <= 1) return;
    const stickyHeight =
      (el.firstElementChild as HTMLElement | null)?.offsetHeight ??
      window.innerHeight;
    const scrollable = Math.max(0, el.offsetHeight - stickyHeight);
    const top =
      el.getBoundingClientRect().top +
      window.scrollY +
      (index / (count - 1)) * scrollable;
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(top, {
        duration: 1.2,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
    } else {
      window.scrollTo({
        top,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    }
  };

  return (
    <div
      ref={trackRef}
      className="relative"
      style={{ height: `${count * 100}vh` }}
    >
      {/* البانل مثبّت داخل التراك: absolute + translateY مربوط بالسكرول
          (بديل sticky لأن الـ Layout_root عليه overflow-hidden) */}
      <motion.div
        ref={panelRef}
        style={{ y: panelY, willChange: "transform" }}
        className="absolute inset-x-0 top-0 h-screen overflow-hidden supports-[height:100dvh]:h-[100dvh]"
      >
        <div className="mx-auto flex h-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6 md:flex-row md:items-stretch md:gap-8 md:px-6 lg:gap-10 lg:px-8">
          {/* ── Info Panel (الجانب الأيمن في RTL) — على الموبايل display:contents
              عشان نرتّب: عنوان → رقم/اسم → كارت → progress ── */}
          <div className="flex w-full flex-col gap-3 max-md:contents md:h-auto md:w-[32%] md:shrink-0 md:max-w-[330px] md:justify-center md:gap-6 lg:w-[34%] lg:max-w-md xl:w-[30%]">
            <p className="shrink-0 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground max-md:order-1">
              {t("home.pickYear")}
            </p>

            {/* البلوكات المتراكبة */}
            <div className="relative h-[clamp(170px,26vh,230px)] max-md:order-2 max-md:h-[96px]">
              {levelCards.map((level, index) => (
                <ScrollInfoBlock
                  key={level.id}
                  progress={scrollYProgress}
                  index={index}
                  count={count}
                  level={level}
                  language={language}
                  palette={paletteFor(level, index)}
                  isActive={index === activeIndex}
                />
              ))}
            </div>

            {/* Progress segments + تلميح السكرول */}
            <div className="shrink-0 pb-1 max-md:order-4">
              <div className="flex items-center gap-2" role="group" aria-label={t("home.pickYear")}>
                {levelCards.map((level, index) => (
                  <ProgressSegment
                    key={level.id}
                    progress={scrollYProgress}
                    index={index}
                    count={count}
                    palette={paletteFor(level, index)}
                    label={`${index + 1}. ${level.title[language]}`}
                    active={index === activeIndex}
                    onClick={() => scrollToStage(index)}
                  />
                ))}
              </div>
              <motion.p
                style={{ opacity: hintOpacity, y: hintY }}
                className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground/80 lg:justify-start"
              >
                <ChevronsDown className="h-3.5 w-3.5 animate-bounce" />
                {t("home.scrollHint")}
              </motion.p>
            </div>
          </div>

          {/* ── Card Stage (الجانب الشمال) — على الموبايل: مربع aspect 4/3
              متمركز، والكارت جواه ياخد كل المساحة ── */}
          <div className="relative max-md:order-3 max-md:mx-auto max-md:aspect-[4/3] max-md:w-full max-md:max-w-[560px] md:min-h-0 md:flex-1">
            {levelCards.map((level, index) => {
              // الكارت ظاهر فعليًا لما يكون هو النشط أو أقرب جار ليه
              // (الجار بيبقى نص ظاهر أثناء الانتقال)
              const visible = Math.abs(index - activeIndex) <= 1;
              return (
                <ScrollStageCard
                  key={level.id}
                  progress={scrollYProgress}
                  index={index}
                  count={count}
                  level={level}
                  language={language}
                  palette={paletteFor(level, index)}
                  unitsLabel={getUnitsLabel(level.id)}
                  onOpen={() => onSystemClick(level.id)}
                  priority={index === 0}
                  visible={visible}
                  active={index === activeIndex}
                  onSpotlight={() => setSpotlight({ level, index })}
                  spotlightId={
                    reduceMotion ? undefined : `stage-spotlight-${level.id}`
                  }
                />
              );
            })}
          </div>
        </div>
      </motion.div>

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

  const getUnitsLabel = (systemId: SystemId): string | null => {
    if (unitCounts === null) return null; // still loading
    const count = unitCounts[systemId] ?? 0;
    if (count === 0) return null;
    return language === "ar"
      ? `${count} وحدة`
      : `${count} ${count === 1 ? "unit" : "units"}`;
  };

  // الـ scroll story محتاج مرحلتين على الأقل؛ غير كده fallback عادي
  const useScrollStory = !reduceMotion && levelCards.length >= 2;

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
            {levelsLoading || !useScrollStory ? (
              <LevelsGridLegacy
                levelCards={levelCards}
                levelsLoading={levelsLoading}
                getUnitsLabel={getUnitsLabel}
                onSystemClick={handleSystemClick}
              />
            ) : (
              <LevelsScrollStory
                levelCards={levelCards}
                getUnitsLabel={getUnitsLabel}
                onSystemClick={handleSystemClick}
              />
            )}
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
