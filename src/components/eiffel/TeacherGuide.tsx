import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useTowerStore } from "./towerStore";
import { towerParts } from "./towerParts";

/**
 * The teacher's cutout photo as a DOM "guide" standing IN the space scene —
 * zero WebGL cost, pointer-events:none so it never blocks tower hover/click.
 * Physical positioning (left:0) so RTL never flips him. Hidden below 1200px,
 * where <TeacherAvatar> next to the badge takes over instead.
 */

const CUTOUT_WEBP = "/teacher-cutout.webp";
const CUTOUT_PNG = "/teacher-cutout.png";

/** fade the hard thigh-cut at the bottom of the photo into the sky */
const BOTTOM_FADE: React.CSSProperties = {
  maskImage: "linear-gradient(to top, transparent 0%, black 16%)",
  WebkitMaskImage: "linear-gradient(to top, transparent 0%, black 16%)",
};

const PORTRAIT_FILTER =
  "drop-shadow(0 0 2px rgba(167,139,250,0.65)) drop-shadow(0 0 22px rgba(124,58,237,0.35)) brightness(0.95) contrast(1.05) saturate(1.05)";

/* tiny sparkle dots around him — CSS only, disabled on reduced motion */
const SPARKLES = Array.from({ length: 12 }, (_, i) => ({
  left: `${8 + ((i * 37) % 84)}%`,
  top: `${6 + ((i * 53) % 78)}%`,
  size: 2 + ((i * 7) % 3),
  delay: `${(i * 0.9) % 7}s`,
  duration: `${5 + ((i * 13) % 6)}s`,
}));

/** Small circular avatar — reused in the details panel header later. */
export function TeacherAvatar({ size = 56 }: { size?: number }) {
  return (
    <span
      className="relative inline-block shrink-0 rounded-full p-[2px]"
      style={{
        width: size + 4,
        height: size + 4,
        background: "linear-gradient(135deg, #7c3aed, #d4a24e)",
        boxShadow: "0 0 14px rgba(124,58,237,0.55), 0 0 6px rgba(212,162,78,0.35)",
      }}
    >
      <img
        src={CUTOUT_WEBP}
        alt="مدرّس المنصة"
        width={1672}
        height={941}
        loading="lazy"
        decoding="async"
        className="h-full w-full rounded-full object-cover object-top"
        style={{ objectPosition: "50% 15%" }}
      />
    </span>
  );
}

export default function TeacherGuide() {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);

  const hoveredPartId = useTowerStore((s) => s.hoveredPartId);
  const selectedPartId = useTowerStore((s) => s.selectedPartId);
  const hoveredPart = towerParts.find((p) => p.id === hoveredPartId) ?? null;
  const inFocus = selectedPartId !== null;

  // entrance: fade + slide in when the section scrolls into view
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setEntered(true);
          io.disconnect();
        }
      },
      { rootMargin: "100px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // speech bubble content: default prompt, or hovered part's tagline
  const bubble = hoveredPart
    ? { ar: hoveredPart.tagline.ar, en: hoveredPart.tagline.en, accent: hoveredPart.accent }
    : {
        ar: "اضغط على أي جزء من البرج وأنا هشرحلك",
        en: "Tap any part and I'll guide you",
        accent: "#d4a24e",
      };

  return (
    <div
      ref={ref}
      data-eiffel-teacher
      className="pointer-events-none absolute bottom-0 left-0 top-0 z-[6] hidden w-[30%] min-w-[300px] max-w-[480px] min-[1200px]:block"
      aria-hidden={inFocus}
    >
      <style>{`
        @keyframes tg-twinkle { 0%,100% { opacity: 0; } 50% { opacity: 0.55; } }
      `}</style>
      <motion.div
        className="relative h-full w-full"
        initial={reduceMotion ? false : { opacity: 0, x: -36 }}
        animate={{
          opacity: entered ? (inFocus ? 0 : 1) : 0,
          // focus mode: slide out toward the PHYSICAL left edge (panel opens right in step 6)
          x: inFocus ? -40 : 0,
        }}
        transition={{ duration: reduceMotion ? 0 : 0.5, ease: "easeInOut" }}
      >
        {/* soft elliptical glow behind his torso only — never wider than ~his silhouette +25% */}
        <div
          className="absolute left-[12%] right-[12%] top-[18%] h-[62%] rounded-[50%] blur-2xl"
          style={{ background: "radial-gradient(ellipse, rgba(124,58,237,0.16), transparent 68%)" }}
        />

        {/* floating cutout portrait — rim light + color grade + bottom fade */}
        <motion.div
          className="absolute inset-0"
          animate={reduceMotion ? {} : { y: [0, -6, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        >
          <picture>
            <source srcSet={CUTOUT_WEBP} type="image/webp" />
            <img
              src={CUTOUT_PNG}
              alt="مدرّس المنصة"
              width={1672}
              height={941}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
              style={{
                objectPosition: "50% 50%",
                filter: PORTRAIT_FILTER,
                ...BOTTOM_FADE,
              }}
            />
          </picture>

          {/* speech bubble beside him at chest height — never over face/head/hair.
              Starts ~62% across the image (right of his head), extends toward the tower. */}
          <AnimatePresence>
            {!inFocus && (
              <motion.div
                key={bubble.ar + bubble.en}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="absolute max-w-[220px] rounded-2xl border bg-[#0a1428]/75 px-3.5 py-2.5 text-center backdrop-blur-md"
                style={{
                  left: "64%",
                  top: "40%",
                  borderColor: `${bubble.accent}66`,
                  boxShadow: `0 0 18px ${bubble.accent}22`,
                }}
              >
                {/* small tail on the physical left, pointing at his shoulder/chest */}
                <span
                  className="absolute left-[-5px] top-[62%] h-2.5 w-2.5 -translate-y-1/2 rotate-45"
                  style={{
                    borderRight: `1px solid ${bubble.accent}55`,
                    borderBottom: `1px solid ${bubble.accent}55`,
                    background: "rgba(10,20,40,0.75)",
                  }}
                />
                <p className="line-clamp-3 text-sm font-bold leading-snug text-white">
                  {bubble.ar}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-slate-300/75">
                  {bubble.en}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* violet-blue mist strip along the bottom edge — he fades into space */}
        <div
          className="absolute inset-x-[-10%] bottom-0 h-[16%] blur-md"
          style={{ background: "linear-gradient(to top, rgba(109,88,246,0.22), transparent)" }}
        />

        {/* slow sparkles around him */}
        {!reduceMotion &&
          SPARKLES.map((s, i) => (
            <span
              key={i}
              className="absolute rounded-full"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                background: "rgba(196,181,253,0.9)",
                boxShadow: "0 0 6px rgba(167,139,250,0.8)",
                animation: `tg-twinkle ${s.duration} ease-in-out ${s.delay} infinite`,
              }}
            />
          ))}

      </motion.div>
    </div>
  );
}
