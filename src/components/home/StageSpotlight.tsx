import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, GraduationCap, X } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { LevelCardData } from "../../data/levels";

/**
 * StageSpotlight — "Spotlight Focus" للوقوف على صورة المرحلة داخل كارت
 * "اختار مستواك". الصورة بتكبّر من مكانها الأصلي (shared-element عبر
 * layoutId) والصفحة بتتغطى بـ overlay غامق + blur، والمحتوى بيدخل
 * بـ stagger. بيترندر في Portal فوق كل حاجة (z-120).
 *
 * القفل: زرار X / الضغط على الـ overlay / Esc / السكرول / زرار CTA.
 */

interface SpotlightPalette {
  hex: string;
  chip: string;
}

interface StageSpotlightProps {
  level: LevelCardData;
  palette: SpotlightPalette;
  unitsLabel: string | null;
  onOpen: () => void;
  onClose: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

const SpotlightImage = ({
  level,
  priority,
}: {
  level: LevelCardData;
  priority?: boolean;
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
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100/70 text-[#2563EB] dark:bg-blue-500/15 dark:text-[#60A5FA]">
          <GraduationCap className="h-8 w-8" strokeWidth={1.8} />
        </span>
        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
          {t("home.levelImageSoon")}
        </span>
      </div>
    );
  }

  return (
    <img
      src={level.image!}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      sizes="(max-width: 768px) 92vw, 1100px"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
      style={{ objectPosition: "center top" }}
      className={`h-full w-full object-cover transition-opacity duration-500 ${
        loaded ? "opacity-100" : "opacity-0"
      }`}
    />
  );
};

export default function StageSpotlight({
  level,
  palette,
  unitsLabel,
  onOpen,
  onClose,
}: StageSpotlightProps) {
  const { language, t } = useLanguage();
  const reduceMotion = useReducedMotion();
  const contentRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevFocus = useRef<Element | null>(null);

  // Esc للقفل + رجوع الفوكس + قفل تلقائي مع أي سكرول
  useEffect(() => {
    prevFocus.current = document.activeElement;
    ctaRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    // scroll مش بيعمل bubble — capture على window بيمسك كل السكرولات
    const onScroll = () => onClose();

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      if (leaveTimer.current) clearTimeout(leaveTimer.current);
      const el = prevFocus.current as HTMLElement | null;
      el?.focus?.();
    };
  }, [onClose]);

  // خروج الماوس من منطقة المحتوى → قفل بعد تأخير صغير،
  // ولو رجع قبلها الـ timer بيتلغي (تلاشي ذكي ضد الـ flicker)
  const handleContentEnter = () => {
    if (leaveTimer.current) {
      clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
  };
  const handleContentLeave = () => {
    if (leaveTimer.current) clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(onClose, 220);
  };

  // الـ glow بيلمس من جهة الصورة (شمال في RTL / يمين في LTR)
  const glowPos = language === "ar" ? "28% 50%" : "72% 50%";

  const containerAnim = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

  const itemAnim = (i: number) =>
    reduceMotion
      ? {}
      : {
          initial: { opacity: 0, y: 26 },
          animate: {
            opacity: 1,
            y: 0,
            transition: {
              duration: 0.55,
              delay: 0.18 + i * 0.07,
              ease: EASE,
            },
          },
          exit: { opacity: 0, y: 14, transition: { duration: 0.25 } },
        };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden"
      {...containerAnim}
      transition={{ duration: 0.35 }}
      role="dialog"
      aria-modal="true"
      aria-label={level.title[language]}
    >
      {/* Overlay غامق + blur + glow بلون المرحلة */}
      <div
        className="absolute inset-0 bg-[rgba(8,15,40,0.74)] backdrop-blur-[8px]"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(55% 65% at ${glowPos}, ${palette.hex}2e, transparent 70%)`,
        }}
        aria-hidden
      />

      {/* المحتوى: نصوص + صورة مكبّرة */}
      <div
        ref={contentRef}
        onMouseEnter={handleContentEnter}
        onMouseLeave={handleContentLeave}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-6 px-5 py-10 md:flex-row md:gap-14 md:px-10"
      >
        {/* عمود النصوص — أول عنصر في DOM = يمين في RTL / شمال في LTR */}
        <div className="order-2 flex w-full max-w-md flex-col items-start gap-4 text-start md:order-1 md:max-w-lg md:gap-5">
          <motion.span
            {...itemAnim(0)}
            className={`inline-flex w-fit items-center rounded-full border px-4 py-1.5 text-xs font-bold sm:text-sm ${palette.chip}`}
          >
            {level.gradesLabel[language]}
          </motion.span>

          <motion.h2
            {...itemAnim(1)}
            className="font-black leading-[1.15] text-white"
            style={{ fontSize: "clamp(2rem, 4vw, 4rem)" }}
          >
            {level.title[language]}
          </motion.h2>

          <motion.p
            {...itemAnim(2)}
            className="text-sm leading-relaxed text-slate-300/90 sm:text-base"
          >
            {level.description[language]}
          </motion.p>

          {unitsLabel && (
            <motion.p {...itemAnim(3)} className="text-xs font-semibold text-slate-400">
              {unitsLabel}
            </motion.p>
          )}

          <motion.div {...itemAnim(4)} className="pt-2">
            <button
              ref={ctaRef}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen();
              }}
              className="group/cta inline-flex items-center gap-2.5 rounded-2xl bg-[#2563EB] px-7 py-3.5 text-sm font-bold text-white shadow-[0_10px_30px_-8px_rgba(37,99,235,0.7)] transition-all duration-300 hover:-translate-y-1 hover:bg-[#1D4ED8] hover:shadow-[0_16px_40px_-8px_rgba(37,99,235,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent sm:text-base"
            >
              <span>{t("home.accessMaterials")}</span>
              <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover/cta:-translate-x-1" />
            </button>
          </motion.div>
        </div>

        {/* الصورة المكبّرة — shared-element عبر layoutId مع صورة الكارت.
            تاني عنصر في DOM = شمال في RTL / يمين في LTR */}
        <motion.div
          layoutId={reduceMotion ? undefined : `stage-spotlight-${level.id}`}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
          className="order-1 relative h-[52dvh] w-[min(88vw,540px)] shrink-0 overflow-hidden rounded-[28px] border border-white/15 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] md:order-2 md:aspect-[4/3] md:h-[78vh] md:w-auto md:max-w-none"
        >
          <SpotlightImage level={level} />
        </motion.div>
      </div>

      {/* زرار الإغلاق */}
      <button
        type="button"
        onClick={onClose}
        aria-label={language === "ar" ? "إغلاق" : "Close"}
        className="absolute end-5 top-5 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <X className="h-5 w-5" />
      </button>
    </motion.div>,
    document.body
  );
}
