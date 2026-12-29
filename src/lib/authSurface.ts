// Shared "auth surface" design tokens for the signup / login /
// password-reset / onboarding / verification journey.
// Theme-aware: clean enterprise light UI by default, obsidian dark
// preserved via `dark:` variants (tailwind darkMode: 'class').

export const AUTH_SURFACE = {
  /** Full-page canvas: soft slate in light, obsidian gradient glow in dark. */
  page: "relative flex min-h-[calc(100vh-80px)] items-center justify-center overflow-hidden bg-slate-50 p-4 dark:bg-[#070B16]",
  pageTall: "relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 p-4 dark:bg-[#070B16]",
  glowAmber:
    "pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-amber-500/[0.10] blur-3xl dark:bg-amber-500/[0.14]",
  glowAmber2:
    "pointer-events-none absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-orange-500/[0.07] blur-3xl dark:bg-orange-500/[0.10]",
  glowBlue:
    "pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-500/[0.08] blur-3xl dark:bg-blue-600/[0.10]",

  /** Centered compact card (max-w 440px). */
  card: "relative z-10 w-full max-w-[440px] rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_24px_80px_-24px_rgba(15,23,42,0.25)] backdrop-blur-xl transition-colors sm:p-8 dark:border-white/10 dark:bg-[#0E1424]/90 dark:shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)]",

  /** Split-layout shell for desktop auth pages. */
  splitShell: "relative z-10 grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_1fr]",
  brandPanel:
    "hidden flex-col gap-6 lg:flex",

  label: "mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300",
  input:
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-amber-400/60 dark:focus:ring-amber-400/20",
  inputMono: "font-mono",

  primaryBtn:
    "flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-sm font-black text-white shadow-lg shadow-amber-500/20 transition hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:from-amber-500 disabled:hover:to-orange-500",
  primaryBtnSm:
    "flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-black text-white shadow-lg shadow-amber-500/20 transition hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50",
  secondaryBtn:
    "flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]",
  ghostBtn:
    "flex items-center gap-1.5 text-sm text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100",

  errorBox:
    "rounded-xl border border-red-200 bg-red-50 p-3 text-center text-sm text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  warnBox:
    "flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200",
  infoBox:
    "flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm font-medium text-blue-700 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-blue-200",
  successBox:
    "rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",

  muted: "text-sm text-slate-500 dark:text-slate-400",
  faint: "text-[11px] text-slate-400 dark:text-slate-500",

  /** Small status pill used across the journey. */
  badgePending:
    "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300",
  badgeVerified:
    "inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
} as const;
