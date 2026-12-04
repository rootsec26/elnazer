/**
 * Lightweight SVG glass-style icons.
 * Replaces the old three.js canvas versions — same exports, zero WebGL.
 */

function GlassFrame({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={`h-full w-full ${className}`} aria-hidden="true">
      {children}
    </svg>
  );
}

const glassGrad = (id: string, from: string, to: string) => (
  <defs>
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor={from} />
      <stop offset="100%" stopColor={to} />
    </linearGradient>
  </defs>
);

export function School3DGlass() {
  return (
    <GlassFrame>
      {glassGrad("sg", "#60a5fa", "#1d4ed8")}
      <rect x="10" y="10" width="76" height="76" rx="18" fill="#1e3a8a" opacity="0.15" />
      {/* school building */}
      <path d="M20 62 L48 40 L76 62 Z" fill="url(#sg)" />
      <rect x="26" y="62" width="44" height="20" rx="4" fill="url(#sg)" opacity="0.85" />
      <rect x="42" y="68" width="12" height="14" rx="2" fill="#0f172a" opacity="0.6" />
      <rect x="32" y="66" width="8" height="8" rx="1.5" fill="#dbeafe" opacity="0.8" />
      <rect x="56" y="66" width="8" height="8" rx="1.5" fill="#dbeafe" opacity="0.8" />
    </GlassFrame>
  );
}

export function Book3DGlass() {
  return (
    <GlassFrame>
      {glassGrad("bg", "#34d399", "#047857")}
      <rect x="10" y="10" width="76" height="76" rx="18" fill="#065f46" opacity="0.15" />
      {/* open book */}
      <path d="M18 34c10-6 20-6 30 0 10-6 20-6 30 0v34c-10-6-20-6-30 0-10-6-20-6-30 0z" fill="url(#bg)" />
      <path d="M48 34v34" stroke="#0f172a" strokeOpacity="0.35" strokeWidth="2" />
      <path d="M24 40h18M24 48h18M54 40h18M54 48h18" stroke="#d1fae5" strokeOpacity="0.7" strokeWidth="2.5" strokeLinecap="round" />
    </GlassFrame>
  );
}

export function GraduationCap3DGlass() {
  return (
    <GlassFrame>
      {glassGrad("gg", "#fbbf24", "#b45309")}
      <rect x="10" y="10" width="76" height="76" rx="18" fill="#92400e" opacity="0.15" />
      {/* cap */}
      <path d="M48 26 18 42l30 16 30-16z" fill="url(#gg)" />
      <path d="M30 50v14c0 4 8 8 18 8s18-4 18-8V50l-18 9z" fill="url(#gg)" opacity="0.9" />
      <circle cx="78" y="30" r="5" fill="#fef3c7" />
      <path d="M78 35v12" stroke="#fef3c7" strokeWidth="2.5" strokeLinecap="round" />
    </GlassFrame>
  );
}

export function Paper3DGlass() {
  return (
    <GlassFrame>
      {glassGrad("pg", "#cbd5e1", "#64748b")}
      <rect x="10" y="10" width="76" height="76" rx="18" fill="#475569" opacity="0.15" />
      {/* sheet of paper */}
      <rect x="28" y="20" width="40" height="56" rx="4" fill="#f8fafc" />
      <rect x="28" y="20" width="40" height="56" rx="4" fill="url(#pg)" opacity="0.12" />
      <path d="M34 32h28M34 42h28M34 52h20" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
      {/* folded corner */}
      <path d="M60 20l8 8h-8z" fill="#cbd5e1" />
    </GlassFrame>
  );
}
