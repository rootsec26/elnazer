// Shared dark-only "auth surface" design tokens for the signup / login /
// password-reset / onboarding / verification journey. Explicit dark colors
// (no `dark:` variants) so the screens look identical in both app themes.

export const AUTH_SURFACE = {
  /** Full-page canvas: obsidian gradient + radial identity glow. */
  page: "relative flex min-h-[calc(100vh-80px)] items-center justify-center overflow-hidden bg-[#070B16] p-4",
  pageTall: "relative flex min-h-screen items-center justify-center overflow-hidden bg-[#070B16] p-4",
  glowAmber:
    "pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-amber-500/[0.14] blur-3xl",
  glowAmber2:
    "pointer-events-none absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-orange-500/[0.10] blur-3xl",
  glowBlue:
    "pointer-events-none absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-600/[0.10] blur-3xl",

  /** Centered compact card (max-w 440px). */
  card: "relative z-10 w-full max-w-[440px] rounded-3xl border border-white/10 bg-[#0E1424]/90 p-6 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl sm:p-8",

  /** Split-layout shell for desktop auth pages. */
  splitShell: "relative z-10 grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.05fr_1fr]",
  brandPanel:
    "hidden flex-col gap-6 lg:flex",

  label: "mb-1.5 block text-xs font-bold text-slate-300",
  input:
    "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20",
  inputMono: "font-mono",

  primaryBtn:
    "flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-sm font-black text-white shadow-lg shadow-amber-500/20 transition hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:from-amber-500 disabled:hover:to-orange-500",
  primaryBtnSm:
    "flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-2.5 text-sm font-black text-white shadow-lg shadow-amber-500/20 transition hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50",
  secondaryBtn:
    "flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-3 text-sm font-bold text-slate-200 transition hover:bg-white/[0.08] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50",
  ghostBtn:
    "flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-100",

  errorBox:
    "rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-center text-sm text-red-300",
  warnBox:
    "flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm font-medium text-amber-200",
  infoBox:
    "flex items-start gap-2 rounded-xl border border-blue-400/30 bg-blue-400/10 p-3 text-sm font-medium text-blue-200",
  successBox:
    "rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center text-sm text-emerald-300",

  muted: "text-sm text-slate-400",
  faint: "text-[11px] text-slate-500",

  /** Small status pill used across the journey. */
  badgePending:
    "inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300",
  badgeVerified:
    "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300",
} as const;
