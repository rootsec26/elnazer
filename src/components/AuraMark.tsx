import React from 'react';

// Original "burst" mark for AuraAI — a rounded multi-ray spark.
// Colors come from the .aura-theme CSS variables so it adapts to
// light/dark and any surrounding accent context.
interface AuraMarkProps {
  className?: string;
}

const AuraMark: React.FC<AuraMarkProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <g stroke="var(--aura-accent, #C15F3C)" strokeWidth="2.4" strokeLinecap="round">
      <path d="M12 3.2v4.1" />
      <path d="M12 16.7v4.1" />
      <path d="M3.2 12h4.1" />
      <path d="M16.7 12h4.1" />
      <path d="M5.8 5.8l2.9 2.9" />
      <path d="M15.3 15.3l2.9 2.9" />
      <path d="M18.2 5.8l-2.9 2.9" />
      <path d="M8.7 15.3l-2.9 2.9" />
    </g>
    <circle cx="12" cy="12" r="2.1" fill="var(--aura-accent, #C15F3C)" />
  </svg>
);

export default AuraMark;
