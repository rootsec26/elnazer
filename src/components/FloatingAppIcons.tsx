import type { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface AppIconDef {
  id: string;
  className: string;
  duration: number;
  delay: number;
  float: number;
  sway: number;
  shadow: string;
  body: ReactNode;
}

// ─────────────────────────────────────────────
// Premium floating app icons around the laptop
// ─────────────────────────────────────────────

const ICONS: AppIconDef[] = [
  {
    id: 'abc',
    className: 'left-[2%] top-[9%]',
    duration: 5,
    delay: 0,
    float: 12,
    sway: 4,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(37,99,235,0.55)]',
    body: (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(140deg,#3B82F6,#1D4ED8)' }}
      >
        <span
          className="text-[16px] font-black italic tracking-tight text-white sm:text-[18px]"
          style={{ textShadow: '0 2px 0 rgba(15,23,42,0.28), 0 6px 12px rgba(15,23,42,0.35)' }}
        >
          ABC
        </span>
      </div>
    ),
  },
  {
    id: 'aplus',
    className: 'right-[1%] top-[5%]',
    duration: 6,
    delay: 0.4,
    float: 14,
    sway: -4,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(37,99,235,0.5)]',
    body: (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(140deg,#60A5FA,#2563EB)' }}
      >
        <span
          className="relative text-[20px] font-black text-white sm:text-[22px]"
          style={{ textShadow: '0 2px 0 rgba(15,23,42,0.28), 0 6px 12px rgba(15,23,42,0.3)' }}
        >
          A
          <sup className="absolute -right-2.5 -top-1 text-[11px]">+</sup>
        </span>
      </div>
    ),
  },
  {
    id: 'youtube',
    className: 'left-[-3%] top-[45%]',
    duration: 5.5,
    delay: 0.8,
    float: 11,
    sway: 3,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(220,28,36,0.5)]',
    body: (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(140deg,#FF5A4F,#DC1C24)' }}
      >
        <div className="flex h-[62%] w-[62%] items-center justify-center rounded-[8px] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.25)]">
          <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="#E60023" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </div>
      </div>
    ),
  },
  {
    id: 'pdf',
    className: 'right-[-4%] top-[38%]',
    duration: 6.5,
    delay: 1.2,
    float: 13,
    sway: -3,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(51,65,85,0.4)]',
    body: (
      <div
        className="flex h-full w-full flex-col items-center justify-center gap-0.5"
        style={{ background: 'linear-gradient(140deg,#FFFFFF,#E2E8F0)' }}
      >
        <svg viewBox="0 0 24 24" className="h-[46%] w-[46%]" fill="none" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="#fff" stroke="#94A3B8" strokeWidth="1.3" />
          <path d="M14 2v6h6" fill="#fff" stroke="#94A3B8" strokeWidth="1.3" />
        </svg>
        <span className="text-[9px] font-black tracking-wide text-[#E60023]">PDF</span>
      </div>
    ),
  },
  {
    id: 'checklist',
    className: 'left-[6%] bottom-[14%]',
    duration: 5.8,
    delay: 1.6,
    float: 12,
    sway: 4,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(22,163,74,0.5)]',
    body: (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(140deg,#4ADE80,#16A34A)' }}
      >
        <div className="flex h-[64%] w-[64%] items-center justify-center rounded-[12px] bg-white/95 shadow-[0_2px_10px_rgba(0,0,0,0.2)]">
          <svg viewBox="0 0 24 24" className="h-[62%] w-[62%]" fill="none" stroke="#16A34A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6h11M9 12h11M9 18h11" />
            <path d="M4 5.5l1.2 1.2L7.5 4.5M4 11.5l1.2 1.2L7.5 10.5M4 17.5l1.2 1.2L7.5 16.5" />
          </svg>
        </div>
      </div>
    ),
  },
  {
    id: 'headphones',
    className: 'right-[4%] bottom-[9%]',
    duration: 6.2,
    delay: 2,
    float: 15,
    sway: -5,
    shadow: 'shadow-[0_20px_34px_-12px_rgba(124,58,237,0.5)]',
    body: (
      <div
        className="flex h-full w-full items-center justify-center"
        style={{ background: 'linear-gradient(140deg,#A855F7,#7C3AED)' }}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[52%] w-[52%]"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
          <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
        </svg>
      </div>
    ),
  },
];

function GlassTile({ icon }: { icon: AppIconDef }) {
  return (
    <div
      className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-[20px] ring-1 ring-white/70 sm:h-16 sm:w-16 ${icon.shadow}`}
    >
      {icon.body}
      <div className="pointer-events-none absolute inset-0 rounded-[20px] bg-gradient-to-b from-white/50 via-white/10 to-transparent" />
      <div className="pointer-events-none absolute inset-x-1.5 top-1.5 h-2.5 rounded-full bg-white/40 blur-[3px]" />
      <div className="pointer-events-none absolute -right-6 -top-8 h-14 w-14 rounded-full bg-white/50 blur-xl" />
    </div>
  );
}

export function FloatingAppIcons() {
  return (
    <div
      className="pointer-events-none absolute -inset-x-10 -inset-y-8 z-20 sm:-inset-x-14 sm:-inset-y-10"
      aria-hidden="true"
    >
      {ICONS.map((icon) => (
        <motion.div
          key={icon.id}
          className={`absolute ${icon.className}`}
          initial={{ opacity: 0, scale: 0.6, y: 24 }}
          animate={{
            opacity: 1,
            scale: 1,
            y: [0, -icon.float, 0],
            rotate: [0, icon.sway, -icon.sway * 0.6, 0],
          }}
          transition={{
            opacity: { duration: 0.6, delay: icon.delay },
            scale: { duration: 0.6, delay: icon.delay },
            y: { duration: icon.duration, repeat: Infinity, ease: 'easeInOut', delay: icon.delay },
            rotate: { duration: icon.duration * 1.35, repeat: Infinity, ease: 'easeInOut', delay: icon.delay },
          }}
        >
          <GlassTile icon={icon} />
        </motion.div>
      ))}
    </div>
  );
}
