import { useJourneyStore } from "./journeyStore";

/**
 * Static SVG scene for the journey section — a lightweight rotating orb
 * ("الناظر") instead of the old tower. CSS `rotate` keyframes only:
 * no filters, no WebGL, no libraries. Rotation pauses when the section
 * is scrolled away (sceneInView) and respects prefers-reduced-motion.
 */

const VB_W = 800;
const VB_H = 1000;
const CX = VB_W / 2;
const CY = 500;
const R = 150;

export function JourneySkyScene() {
  const sceneInView = useJourneyStore((s) => s.sceneInView);

  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMax meet"
      className={`h-full w-full ${sceneInView ? "" : "anim-paused"}`}
      aria-hidden="true"
    >
      <style>{`
        @keyframes orb-spin { to { transform: rotate(360deg); } }
        @keyframes orb-orbit { to { transform: rotate(-360deg); } }
        .orb-spin {
          transform-box: fill-box;
          transform-origin: center;
          animation: orb-spin 26s linear infinite;
        }
        .orb-orbit {
          transform-box: fill-box;
          transform-origin: center;
          animation: orb-orbit 46s linear infinite;
        }
        .anim-paused .orb-spin,
        .anim-paused .orb-orbit { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) {
          .orb-spin, .orb-orbit { animation: none; }
        }
      `}</style>

      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#020617" />
          <stop offset="55%" stopColor="#071230" />
          <stop offset="100%" stopColor="#131c2e" />
        </linearGradient>
        <radialGradient id="orbGrad" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="35%" stopColor="#3B82F6" />
          <stop offset="70%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#172554" />
        </radialGradient>
        <radialGradient id="orbGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#60A5FA" stopOpacity="0" />
        </radialGradient>
        <clipPath id="orbClip">
          <circle cx={CX} cy={CY} r={R} />
        </clipPath>
        <linearGradient id="orbTextGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DBEAFE" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>
      </defs>

      {/* sky */}
      <rect width={VB_W} height={VB_H} fill="url(#skyGrad)" />

      {/* stars */}
      <g fill="#bfdbfe">
        {Array.from({ length: 90 }, (_, i) => {
          const x = (i * 197 + 31) % VB_W;
          const y = (i * 131 + 17) % 620;
          const r = 0.6 + ((i * 13) % 10) / 8;
          const o = 0.15 + ((i * 7) % 10) / 18;
          return <circle key={i} cx={x} cy={y} r={r} opacity={o} />;
        })}
      </g>

      {/* moon glow */}
      <circle cx={640} cy={120} r={46} fill="#dbeafe" opacity={0.08} />
      <circle cx={640} cy={120} r={26} fill="#e0f2fe" opacity={0.25} />

      {/* soft ground haze */}
      <ellipse cx={CX} cy={980} rx={330} ry={40} fill="#131c2e" opacity={0.9} />

      {/* ── "الناظر" orb ── */}
      <g>
        {/* ambient glow */}
        <circle cx={CX} cy={CY} r={R + 90} fill="url(#orbGlow)" />

        {/* sphere body */}
        <circle cx={CX} cy={CY} r={R} fill="url(#orbGrad)" />

        {/* rotating meridians — cheap 3D spin illusion */}
        <g className="orb-spin" clipPath="url(#orbClip)">
            <ellipse
              cx={CX}
              cy={CY}
              rx={R}
              ry={R * 0.32}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={1.4}
            />
            <ellipse
              cx={CX}
              cy={CY}
              rx={R * 0.36}
              ry={R}
              fill="none"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={1.2}
            />
            <ellipse
              cx={CX}
              cy={CY}
              rx={R}
              ry={R * 0.12}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth={1}
            />
            {/* specular highlight riding the rotation */}
            <ellipse
              cx={CX - R * 0.45}
              cy={CY - R * 0.4}
              rx={R * 0.5}
              ry={R * 0.28}
              fill="rgba(255,255,255,0.14)"
            />
        </g>

        {/* rim light */}
        <circle
          cx={CX}
          cy={CY}
          r={R}
          fill="none"
          stroke="rgba(147,197,253,0.55)"
          strokeWidth={1.6}
        />

        {/* outer orbit ring + gold satellite */}
        <g className="orb-orbit">
          <circle
            cx={CX}
            cy={CY}
            r={R + 42}
            fill="none"
            stroke="rgba(96,165,250,0.3)"
            strokeWidth={1.4}
            strokeDasharray="4 10"
          />
          <circle cx={CX + R + 42} cy={CY} r={5} fill="#F59E0B" opacity={0.9} />
          <circle cx={CX + R + 42} cy={CY} r={10} fill="#F59E0B" opacity={0.18} />
        </g>

        {/* brand name — centered on the orb face.
            Layer 1: soft blue halo stroke; Layer 2: gradient fill + dark keyline. */}
        <text
          x={CX}
          y={CY + 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="Cairo, 'Plus Jakarta Sans', sans-serif"
          fontSize={56}
          fontWeight={900}
          fill="none"
          stroke="rgba(96,165,250,0.4)"
          strokeWidth={10}
          strokeLinejoin="round"
          opacity={0.8}
        >
          الناظر
        </text>
        <text
          x={CX}
          y={CY + 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="Cairo, 'Plus Jakarta Sans', sans-serif"
          fontSize={56}
          fontWeight={900}
          fill="url(#orbTextGrad)"
          style={{
            paintOrder: "stroke",
            stroke: "rgba(15,23,42,0.65)",
            strokeWidth: 4,
          }}
        >
          الناظر
        </text>
      </g>
    </svg>
  );
}
