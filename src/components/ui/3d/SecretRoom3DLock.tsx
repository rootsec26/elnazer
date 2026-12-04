import type { SVGProps } from "react";

interface SecretRoom3DLockProps extends SVGProps<SVGSVGElement> {
  isUnlocked?: boolean;
}

/**
 * Lightweight SVG padlock for the Secret Room card.
 * Replaces the old three.js canvas — gold when unlocked, steel blue when locked.
 */
export function SecretRoom3DLock({ isUnlocked = false, ...svgProps }: SecretRoom3DLockProps) {
  const body = isUnlocked ? "#f59e0b" : "#3b82f6";
  const bodyDark = isUnlocked ? "#b45309" : "#1d4ed8";
  const shackle = isUnlocked ? "#fde68a" : "#93c5fd";

  return (
    <svg
      viewBox="0 0 64 64"
      className="h-full w-full"
      role="img"
      aria-label={isUnlocked ? "Unlocked" : "Locked"}
      {...svgProps}
    >
      <defs>
        <linearGradient id="lockBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={body} />
          <stop offset="100%" stopColor={bodyDark} />
        </linearGradient>
      </defs>

      {/* glow */}
      <circle cx="32" cy="36" r="26" fill={body} opacity={isUnlocked ? 0.2 : 0.12} />

      {/* shackle */}
      <path
        d="M22 30v-4a10 10 0 0 1 20 0v4"
        fill="none"
        stroke={shackle}
        strokeWidth="6"
        strokeLinecap="round"
      />
      {isUnlocked && (
        <path
          d="M22 30v-4a10 10 0 0 1 20 0v4"
          fill="none"
          stroke="#fef3c7"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.7"
        />
      )}

      {/* body */}
      <rect x="14" y="30" width="36" height="26" rx="7" fill="url(#lockBody)" />
      <rect x="14" y="30" width="36" height="10" rx="5" fill="#ffffff" opacity="0.18" />

      {/* keyhole */}
      <circle cx="32" cy="40" r="4.5" fill="#0f172a" />
      <rect x="30" y="42" width="4" height="9" rx="2" fill="#0f172a" />
    </svg>
  );
}

export default SecretRoom3DLock;
