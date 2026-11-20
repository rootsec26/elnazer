import { useEffect, useRef } from "react";

/* ------------------------------------------------------------------ */
/*  Footer "sea & waterfall" decorative layer.                          */
/*  Pure presentational: SVG waves + CSS caustics/bubbles/waterfall.   */
/*  No external libraries, transform/opacity/background-position only.  */
/* ------------------------------------------------------------------ */

// A smooth periodic wave path. The pattern repeats every 1440 viewBox
// units; the SVG is 2880 wide (two copies) so translateX(-50%) loops
// seamlessly regardless of viewport width.
const wavePath = (amp: number, base: number) => {
  const top = base - amp;
  const bottom = base + amp;
  // One full period = 1440 units: up-over-down-back with horizontal
  // tangents at the boundaries, so the -50% translate loop is seamless.
  const period = (x: number) =>
    `C${x + 300},${top} ${x + 420},${bottom} ${x + 720},${bottom} ` +
    `C${x + 1020},${bottom} ${x + 1140},${top} ${x + 1440},${top}`;
  return `M0,${top} ${period(0)} ${period(1440)} L2880,160 L0,160 Z`;
};

const WAVES = [
  { d: wavePath(46, 92), cls: "fw-wave--back" },
  { d: wavePath(34, 108), cls: "fw-wave--mid" },
  { d: wavePath(22, 122), cls: "fw-wave--front" },
];

// Deterministic pseudo-random bubble field (8–14 bubbles, mobile hides extras).
const BUBBLES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 67 + 11) % 97}%`,
  size: 4 + ((i * 37) % 11),
  dur: `${9 + ((i * 13) % 8)}s`,
  delay: `${-((i * 7) % 14)}s`,
  mobile: i < 5 ? "" : " fw-bubble--desktop-only",
}));

export function FooterWaves() {
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = stripRef.current;
    const footer = strip?.closest("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;

    // Pause all decorative animation while the footer is off-screen.
    const io = new IntersectionObserver(
      ([entry]) => {
        footer.classList.toggle("is-active", entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(footer);

    // Very light mouse parallax for caustics only (transform-only, rAF).
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const r = footer.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
        footer.style.setProperty("--fw-mx", nx.toFixed(3));
        footer.style.setProperty("--fw-my", ny.toFixed(3));
      });
    };
    footer.addEventListener("mousemove", onMove, { passive: true });

    return () => {
      io.disconnect();
      footer.removeEventListener("mousemove", onMove);
      if (raf) cancelAnimationFrame(raf);
      footer.classList.remove("is-active");
    };
  }, []);

  return (
    <>
      {/* Wave divider strip — in flow, defines the sea line at the top */}
      <div ref={stripRef} className="fw-waves" aria-hidden="true">
        {WAVES.map((w, i) => (
          <svg
            key={i}
            className={`fw-wave ${w.cls}`}
            viewBox="0 0 2880 160"
            preserveAspectRatio="none"
          >
            <path d={w.d} />
          </svg>
        ))}
      </div>

      {/* Deep water body layers (absolute, behind content) */}
      <div className="fw-sea" aria-hidden="true">
        <div className="fw-caustics" />
        <div className="fw-caustics fw-caustics--b" />
        <div className="fw-bubbles">
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              className={`fw-bubble${b.mobile}`}
              style={{
                left: b.left,
                width: b.size,
                height: b.size,
                animationDuration: b.dur,
                animationDelay: b.delay,
              }}
            />
          ))}
        </div>
        <div className="fw-waterfall">
          <div className="fw-fall-stripes" />
          <div className="fw-fall-mist" />
        </div>
      </div>
    </>
  );
}
