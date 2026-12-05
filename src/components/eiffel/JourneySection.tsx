import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { journeyParts } from "./journeyParts";
import { useJourneyStore } from "./journeyStore";
import TeacherGuide, { TeacherAvatar } from "./TeacherGuide";
import { JourneySkyScene } from "./JourneySkyScene";

const SECTION_BG = "#090d16";

/**
 * Full-width interactive journey section for the home page.
 * A rotating "الناظر" orb is the visual metaphor for the student's
 * English journey; the 7 stage chips drive hover/selection.
 * Layout: caption on top (mobile) / start side (desktop lg+),
 * stage chips in a bottom row — never overlapping the orb.
 */
export function JourneySection() {
  const { language } = useLanguage();
  const ref = useRef<HTMLElement>(null);

  const hoveredPartId = useJourneyStore((s) => s.hoveredPartId);
  const selectedPartId = useJourneyStore((s) => s.selectedPartId);
  const setHovered = useJourneyStore((s) => s.setHovered);
  const select = useJourneyStore((s) => s.select);
  const setSceneInView = useJourneyStore((s) => s.setSceneInView);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        // keep the scene animation paused when scrolled away
        setSceneInView(entry.isIntersecting);
      },
      { rootMargin: "200px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [setSceneInView]);

  // Esc clears the selection.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [select]);

  // On select, smooth-scroll the section into view so it fills the viewport.
  useEffect(() => {
    if (selectedPartId && ref.current) {
      ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [selectedPartId]);

  const isAr = language === "ar";
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const inFocus = selectedPartId !== null;

  return (
    <section
      ref={ref}
      data-journey-section
      className="relative h-[max(100svh,800px)] min-h-[800px] w-full overflow-hidden rounded-[32px] border border-primary/25 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
      style={{ background: SECTION_BG }}
      aria-label={isAr ? "رحلة تفاعلية" : "Interactive journey"}
    >
      {/* ── static SVG scene: full-bleed over the ENTIRE section, behind chips ── */}
      <div className="absolute inset-0">
        <JourneySkyScene />
      </div>

      {/* ── soft edge fades so the section melts into the site's navy theme ── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-28 bg-gradient-to-b from-[#131c2e]/85 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-28 bg-gradient-to-t from-[#131c2e]/85 to-transparent" />
      {/* subtle dark gradient behind the caption (desktop start side) */}
      <div
        className="pointer-events-none absolute inset-y-0 start-0 z-[5] hidden w-[48%] lg:block"
        style={{
          background: isAr
            ? "linear-gradient(to left, rgba(1,3,10,0.8), rgba(1,3,10,0.35) 45%, transparent)"
            : "linear-gradient(to right, rgba(1,3,10,0.8), rgba(1,3,10,0.35) 45%, transparent)",
        }}
      />

      {/* ── back button (focus mode) — top start side ── */}
      {inFocus && (
        <button
          type="button"
          onClick={() => select(null)}
          className="absolute start-4 top-4 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-[#0b101b]/80 px-4 py-2 text-sm font-bold text-white backdrop-blur-md transition-colors duration-200 hover:bg-[#0b101b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD]"
        >
          <BackArrow className="h-4 w-4" />
          {isAr ? "رجوع" : "Back"}
        </button>
      )}

      {/* ── caption overlay: top center on mobile, start side on desktop ── */}
      <div
        data-journey-caption
        className={`pointer-events-none absolute inset-x-0 top-0 z-10 px-6 pb-2 pt-5 text-center transition-opacity duration-500 lg:inset-y-0 lg:start-8 lg:flex lg:max-w-[420px] lg:items-center lg:px-0 lg:pb-0 lg:pt-0 lg:text-start ${
          inFocus ? "opacity-0" : "opacity-100"
        }`}
        aria-hidden={inFocus}
      >
        <div>
          <div className="flex items-center justify-center gap-3 lg:block lg:text-start">
            {/* avatar next to the badge below 1200px (big photo takes over above) */}
            <span className="min-[1200px]:hidden">
              <TeacherAvatar size={56} />
            </span>
            <span className="inline-block rounded-full border border-[#60A5FA]/40 bg-[#0b101b]/60 px-4 py-1 text-[11px] font-bold tracking-[0.2em] text-[#93C5FD] backdrop-blur-sm">
              {isAr ? "رحلة تفاعلية" : "Interactive Journey"}
            </span>
          </div>
          <h2 className="mt-3 text-2xl font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] md:text-4xl">
            طوّر مستواك في الإنجليزية
          </h2>
          <p className="mt-1 text-sm font-semibold text-[#93C5FD]/90 md:text-base">
            Level Up Your English
          </p>
          <p className="mx-auto mt-3 max-w-xl text-xs leading-relaxed text-slate-300/85 md:text-sm lg:mx-0">
            {isAr
              ? "كل مرحلة في رحلتك مع المستر بتوصّلك لمستوى أعلى. اختار أي مرحلة واكتشف هتتعلّم إيه."
              : "Every stage of your journey with Mr. Mido takes you higher. Pick a stage to explore."}
          </p>
        </div>
      </div>

      {/* ── bottom bar: floats over the sky — progress + stage chips ── */}
      <div data-journey-chips className="absolute inset-x-0 bottom-0 z-10 flex items-center gap-2 overflow-x-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-8 [scrollbar-width:thin] lg:[justify-content:safe_center]">
        {inFocus && (
          <span className="shrink-0 rounded-full border border-white/15 bg-[#0b101b]/70 px-3 py-1.5 text-[11px] font-bold text-slate-200 backdrop-blur-md">
            {journeyParts.find((p) => p.id === selectedPartId)!.order + 1} / {journeyParts.length}
          </span>
        )}
        {journeyParts.map((part) => {
          const isSelected = selectedPartId === part.id;
          const active = hoveredPartId === part.id || isSelected;
          return (
            <button
              key={part.id}
              type="button"
              onMouseEnter={() => !inFocus && setHovered(part.id)}
              onMouseLeave={() => !inFocus && setHovered(null)}
              onFocus={() => !inFocus && setHovered(part.id)}
              onBlur={() => !inFocus && setHovered(null)}
              onClick={() => select(isSelected ? null : part.id)}
              aria-label={part.title.ar}
              aria-pressed={isSelected}
              className={`flex shrink-0 flex-col items-center rounded-xl border px-3 py-1.5 text-center backdrop-blur-md transition-[border-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93C5FD] ${
                active ? "scale-105" : ""
              }`}
              style={{
                borderColor: active ? `${part.accent}cc` : "rgba(96,165,250,0.22)",
                background: active ? "rgba(8,14,30,0.85)" : "rgba(8,14,30,0.55)",
                boxShadow: active ? `0 0 14px ${part.accent}44` : undefined,
              }}
            >
              <span
                className="text-[10px] font-black"
                style={{ color: active ? part.accent : "rgba(226,232,240,0.7)" }}
              >
                {part.order + 1}
              </span>
              <span className="max-w-[7rem] truncate text-[11px] font-bold text-white">
                {part.title.ar}
              </span>
              <span className="max-w-[7rem] truncate text-[9px] font-medium text-slate-300">
                {part.title.en}
              </span>
            </button>
          );
        })}
      </div>

      {/* ── teacher guide photo (desktop only, pointer-events none) ── */}
      <TeacherGuide />
    </section>
  );
}
