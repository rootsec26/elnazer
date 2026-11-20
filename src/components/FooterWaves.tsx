/* ------------------------------------------------------------------ */
/*  Footer "sea line" — a single thin, slow waterline pinned to the     */
/*  very bottom edge of the footer. Decorative only: no JS, no          */
/*  observers, transform-only animation.                                */
/* ------------------------------------------------------------------ */

// Periodic scallop path: one loop = 1440 viewBox units with horizontal
// tangents at the seams, so translateX(-50%) never jumps.
const wavePath = (amp: number, base: number, w: number, h: number) => {
  const top = base - amp;
  const bottom = base + amp;
  const period = (x: number) =>
    `C${x + w * 0.21},${top} ${x + w * 0.29},${bottom} ${x + w * 0.5},${bottom} ` +
    `C${x + w * 0.71},${bottom} ${x + w * 0.79},${top} ${x + w},${top}`;
  return `M0,${top} ${period(0)} ${period(w)} L${w * 2},${h} L0,${h} Z`;
};

export default function FooterWaves() {
  return (
    <div className="fw-bottom" aria-hidden="true">
      <svg
        className="fw-bottom-wave fw-bottom-wave--a"
        viewBox="0 0 2880 120"
        preserveAspectRatio="none"
      >
        <path d={wavePath(26, 78, 1440, 120)} />
      </svg>
      <svg
        className="fw-bottom-wave fw-bottom-wave--b"
        viewBox="0 0 2880 120"
        preserveAspectRatio="none"
      >
        <path d={wavePath(18, 92, 1440, 120)} />
      </svg>
    </div>
  );
}
