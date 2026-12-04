/**
 * Lightweight SVG trophy for the monthly leaderboard.
 * Replaces the old three.js canvas — same gold trophy look, zero WebGL.
 */
export function Leaderboard3DTrophy() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-full"
      role="img"
      aria-label="Leaderboard trophy"
    >
      <defs>
        <linearGradient id="trophyGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="trophyShine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* glow */}
      <circle cx="60" cy="56" r="46" fill="#f59e0b" opacity="0.14" />

      {/* handles */}
      <path
        d="M34 34c-9 2-14 10-12 20 1.4 7.5 6 12 12 13"
        fill="none"
        stroke="url(#trophyGold)"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M86 34c9 2 14 10 12 20-1.4 7.5-6 12-12 13"
        fill="none"
        stroke="url(#trophyGold)"
        strokeWidth="7"
        strokeLinecap="round"
      />

      {/* cup body */}
      <path
        d="M38 30h44v14c0 16-9 26-22 26S38 60 38 44V30z"
        fill="url(#trophyGold)"
      />
      {/* shine */}
      <path
        d="M44 34h10v20c-6-1.5-9-7-10-14V34z"
        fill="url(#trophyShine)"
        opacity="0.5"
      />

      {/* stem + base */}
      <rect x="55" y="70" width="10" height="12" rx="2" fill="#b45309" />
      <rect x="44" y="82" width="32" height="8" rx="3" fill="#92400e" />
      <rect x="38" y="92" width="44" height="9" rx="4.5" fill="#78350f" />

      {/* star on cup */}
      <path
        d="M60 40l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z"
        fill="#fff7ed"
        opacity="0.9"
      />
    </svg>
  );
}

export default Leaderboard3DTrophy;
