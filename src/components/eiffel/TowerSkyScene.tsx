import { towerParts, PART_ANCHORS } from "./towerParts";

/**
 * Static SVG replacement for the old three.js Eiffel scene.
 * Same dark-navy/blue aesthetic, zero WebGL cost: a stylized tower
 * silhouette on a star-field gradient, with per-part hotspot markers
 * driven by the shared tower store (hover / select).
 */

const VB_W = 800;
const VB_H = 1000;
const GROUND_Y = 975;
const TOP_Y = 55;
const TOWER_H = 33; // logical units — matches PART_ANCHORS range

function anchorToSvg(id: string): { x: number; y: number } {
  const a = PART_ANCHORS[id] ?? [0, TOWER_H / 2, 0];
  const t = Math.min(1, Math.max(0, a[1] / TOWER_H));
  return { x: VB_W / 2, y: GROUND_Y - t * (GROUND_Y - TOP_Y) };
}

/* Tower silhouette — stylized Eiffel profile (filled path). */
const TOWER_PATH = `
M 400 70
L 392 130 L 386 190 L 380 250
L 330 420 L 322 470 L 316 520
L 300 640 L 296 700 L 292 780 L 288 860 L 286 940 L 285 975
L 315 975 L 318 900 L 322 820 L 328 720 L 336 620 L 348 520
L 372 430 L 386 360 L 396 300 L 404 240 L 410 180 L 414 120
Z
`;

/* Inner arch cutout between the legs. */
const ARCH_PATH = `
M 330 975
L 336 860 L 344 760 L 356 660 L 372 560 L 384 500 L 392 470
L 408 470 L 416 500 L 428 560 L 444 660 L 456 760 L 464 860
L 470 975
Z
`;

const PLATFORMS = [
  { y: 0.24, w: 190 }, // first floor
  { y: 0.42, w: 120 }, // second floor
  { y: 0.68, w: 80 },  // third floor
];

interface TowerSkySceneProps {
  hoveredPartId: string | null;
  selectedPartId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  inFocus: boolean;
}

export function TowerSkyScene({
  hoveredPartId,
  selectedPartId,
  onHover,
  onSelect,
  inFocus,
}: TowerSkySceneProps) {
  return (
    <svg
      viewBox={`0 0 ${VB_W} ${VB_H}`}
      preserveAspectRatio="xMidYMax meet"
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#020617" />
          <stop offset="55%" stopColor="#071230" />
          <stop offset="100%" stopColor="#131c2e" />
        </linearGradient>
        <linearGradient id="towerGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#274067" />
          <stop offset="45%" stopColor="#16294d" />
          <stop offset="100%" stopColor="#0b101b" />
        </linearGradient>
        <linearGradient id="towerEdge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fb4ff" stopOpacity="0.9" />
          <stop offset="50%" stopColor="#60a5fa" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.05" />
        </linearGradient>
        <radialGradient id="hotspotGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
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

      {/* ground haze */}
      <ellipse cx={VB_W / 2} cy={GROUND_Y + 8} rx={330} ry={40} fill="#131c2e" opacity={0.9} />

      {/* tower silhouette */}
      <path d={TOWER_PATH} fill="url(#towerGrad)" />
      {/* arch cutout (darker) */}
      <path d={ARCH_PATH} fill="#050b18" opacity={0.85} />
      {/* edge light on left silhouette */}
      <path
        d={TOWER_PATH}
        fill="none"
        stroke="url(#towerEdge)"
        strokeWidth={2.5}
        opacity={0.8}
      />

      {/* platforms */}
      {PLATFORMS.map((p, i) => {
        const y = GROUND_Y - p.y * (GROUND_Y - TOP_Y);
        return (
          <g key={i}>
            <rect
              x={VB_W / 2 - p.w / 2}
              y={y - 7}
              width={p.w}
              height={14}
              rx={4}
              fill="#0d1a33"
              stroke="#3b5a8f"
              strokeOpacity={0.7}
              strokeWidth={1.5}
            />
            <rect
              x={VB_W / 2 - p.w / 2 - 8}
              y={y - 3}
              width={p.w + 16}
              height={6}
              rx={3}
              fill="#1d3260"
              opacity={0.8}
            />
          </g>
        );
      })}

      {/* beacon at summit */}
      <circle cx={VB_W / 2} cy={TOP_Y - 26} r={5} fill="#f87171" opacity={0.9} />
      <circle cx={VB_W / 2} cy={TOP_Y - 26} r={14} fill="#f87171" opacity={0.18} />

      {/* part hotspots */}
      {towerParts.map((part) => {
        const pos = anchorToSvg(part.id);
        const active = hoveredPartId === part.id || selectedPartId === part.id;
        const dimmed = inFocus && !active;
        return (
          <g
            key={part.id}
            onMouseEnter={() => onHover(part.id)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(selectedPartId === part.id ? null : part.id)}
            style={{ cursor: "pointer" }}
            opacity={dimmed ? 0.25 : 1}
            className="transition-opacity duration-300"
          >
            {/* generous invisible hit area */}
            <circle cx={pos.x} cy={pos.y} r={46} fill="transparent" />
            {active && (
              <circle cx={pos.x} cy={pos.y} r={30} fill="url(#hotspotGlow)" opacity={0.5} />
            )}
            <circle
              cx={pos.x}
              cy={pos.y}
              r={active ? 11 : 8}
              fill={active ? part.accent : "#131c2e"}
              stroke={part.accent}
              strokeWidth={active ? 2.5 : 1.5}
              opacity={active ? 1 : 0.85}
              className="transition-all duration-200"
            />
            <circle cx={pos.x} cy={pos.y} r={3} fill="#ffffff" opacity={active ? 1 : 0.6} />
            {active && (
              <text
                x={pos.x}
                y={pos.y - 20}
                textAnchor="middle"
                fill={part.accent}
                fontSize={15}
                fontWeight={800}
                style={{ paintOrder: "stroke", stroke: "#020617", strokeWidth: 4 }}
              >
                {part.title.ar}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
