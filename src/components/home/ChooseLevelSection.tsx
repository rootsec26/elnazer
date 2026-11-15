import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import {
  ACADEMIC_SYSTEMS,
  buildRouteId,
  getSystemLabels,
  getGradeLabels,
  type SystemId,
  type GradeId,
} from "../../constants/systems";

type Step = "system" | "grade";

interface ChooseLevelSectionProps {
  onSelect: (systemId: string, gradeId: string) => void;
  onNavigate: (page: string, id?: string) => void;
}

const SchoolBuildingIllustration = () => (
  <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-lg">
    <defs>
      <linearGradient id="school-roof" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#7c3aed" />
        <stop offset="100%" stopColor="#4f46e5" />
      </linearGradient>
      <linearGradient id="school-body" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#e0e7ff" />
        <stop offset="100%" stopColor="#c7d2fe" />
      </linearGradient>
      <linearGradient id="school-door" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#6366f1" />
        <stop offset="100%" stopColor="#4338ca" />
      </linearGradient>
    </defs>
    <ellipse cx="60" cy="108" rx="42" ry="6" fill="#c7d2fe" opacity="0.6" />
    <rect x="28" y="48" width="64" height="58" rx="4" fill="url(#school-body)" stroke="#a5b4fc" strokeWidth="1.5" />
    <polygon points="60,18 22,50 98,50" fill="url(#school-roof)" />
    <rect x="52" y="8" width="16" height="14" rx="2" fill="#818cf8" />
    <circle cx="60" cy="14" r="4" fill="#fbbf24" />
    <rect x="54" y="72" width="12" height="34" rx="2" fill="url(#school-door)" />
    <circle cx="63" cy="90" r="1.5" fill="#e0e7ff" />
    <rect x="36" y="58" width="12" height="12" rx="2" fill="#bfdbfe" stroke="#818cf8" strokeWidth="1" />
    <line x1="42" y1="58" x2="42" y2="70" stroke="#818cf8" strokeWidth="1" />
    <line x1="36" y1="64" x2="48" y2="64" stroke="#818cf8" strokeWidth="1" />
    <rect x="72" y="58" width="12" height="12" rx="2" fill="#bfdbfe" stroke="#818cf8" strokeWidth="1" />
    <line x1="78" y1="58" x2="78" y2="70" stroke="#818cf8" strokeWidth="1" />
    <line x1="72" y1="64" x2="84" y2="64" stroke="#818cf8" strokeWidth="1" />
    <rect x="36" y="76" width="12" height="12" rx="2" fill="#bfdbfe" stroke="#818cf8" strokeWidth="1" />
    <line x1="42" y1="76" x2="42" y2="88" stroke="#818cf8" strokeWidth="1" />
    <line x1="36" y1="82" x2="48" y2="82" stroke="#818cf8" strokeWidth="1" />
    <rect x="72" y="76" width="12" height="12" rx="2" fill="#bfdbfe" stroke="#818cf8" strokeWidth="1" />
    <line x1="78" y1="76" x2="78" y2="88" stroke="#818cf8" strokeWidth="1" />
    <line x1="72" y1="82" x2="84" y2="82" stroke="#818cf8" strokeWidth="1" />
  </svg>
);

const GreenBookIllustration = () => (
  <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-lg">
    <defs>
      <linearGradient id="book-cover" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#059669" />
        <stop offset="100%" stopColor="#047857" />
      </linearGradient>
      <linearGradient id="book-pages" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#ecfdf5" />
        <stop offset="100%" stopColor="#d1fae5" />
      </linearGradient>
    </defs>
    <ellipse cx="60" cy="106" rx="38" ry="5" fill="#a7f3d0" opacity="0.5" />
    <path d="M60 32 C48 24 30 22 18 26 L18 88 C30 84 48 86 60 94 C72 86 90 84 102 88 L102 26 C90 22 72 24 60 32 Z" fill="url(#book-pages)" stroke="#6ee7b7" strokeWidth="1.5" />
    <path d="M60 32 C48 24 30 22 18 26 L18 88 C30 84 48 86 60 94 Z" fill="url(#book-cover)" />
    <path d="M60 32 C72 24 90 22 102 26 L102 88 C90 84 72 86 60 94 Z" fill="url(#book-cover)" />
    <line x1="60" y1="32" x2="60" y2="94" stroke="#065f46" strokeWidth="2" />
    <path d="M28 40 C36 37 44 37 50 40" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M28 50 C36 47 44 47 50 50" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M28 60 C36 57 44 57 50 60" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M70 40 C78 37 86 37 92 40" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M70 50 C78 47 86 47 92 50" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <path d="M70 60 C78 57 86 57 92 60" stroke="#a7f3d0" strokeWidth="2" fill="none" strokeLinecap="round" />
    <circle cx="24" cy="18" r="3" fill="#34d399" opacity="0.7" />
    <circle cx="98" cy="14" r="2.5" fill="#6ee7b7" opacity="0.6" />
    <circle cx="104" cy="30" r="2" fill="#34d399" opacity="0.5" />
    <circle cx="16" cy="34" r="2" fill="#6ee7b7" opacity="0.5" />
    <path d="M14 12 L16 16 L20 18 L16 20 L14 24 L12 20 L8 18 L12 16 Z" fill="#34d399" opacity="0.6" />
    <path d="M106 8 L107.5 11 L110 12.5 L107.5 14 L106 17 L104.5 14 L102 12.5 L104.5 11 Z" fill="#6ee7b7" opacity="0.5" />
  </svg>
);

const GraduationCapIllustration = () => (
  <svg viewBox="0 0 120 120" className="h-full w-full drop-shadow-lg">
    <defs>
      <linearGradient id="cap-top" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#1e3a8a" />
        <stop offset="100%" stopColor="#1e40af" />
      </linearGradient>
      <linearGradient id="cap-base" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#1e40af" />
        <stop offset="100%" stopColor="#172554" />
      </linearGradient>
      <linearGradient id="tassel" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#fbbf24" />
      </linearGradient>
    </defs>
    <ellipse cx="60" cy="104" rx="36" ry="5" fill="#bfdbfe" opacity="0.5" />
    <polygon points="60,28 18,52 60,76 102,52" fill="url(#cap-top)" />
    <path d="M38 60 L38 76 C38 82 48 88 60 88 C72 88 82 82 82 76 L82 60 L60 72 Z" fill="url(#cap-base)" />
    <path d="M82 52 L82 40" stroke="url(#tassel)" strokeWidth="3" strokeLinecap="round" />
    <circle cx="82" cy="36" r="5" fill="#fbbf24" />
    <path d="M82 41 L82 48" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
    <circle cx="60" cy="52" r="4" fill="#3b82f6" opacity="0.6" />
    <circle cx="44" cy="58" r="2.5" fill="#60a5fa" opacity="0.5" />
    <circle cx="76" cy="58" r="2.5" fill="#60a5fa" opacity="0.5" />
  </svg>
);

const SYSTEM_ILLUSTRATIONS: Record<SystemId, React.ComponentType> = {
  general: SchoolBuildingIllustration,
  azhari: GreenBookIllustration,
  baccalaureate: GraduationCapIllustration,
  preparatory: SchoolBuildingIllustration,
};

const SYSTEM_COLORS: Record<
  SystemId,
  {
    gradient: string;
    glow: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    blobBg: string;
    blobRing: string;
    buttonBg: string;
    buttonShadow: string;
    hoverShadow: string;
    cardBg: string;
    accentDot: string;
  }
> = {
  general: {
    gradient: "from-sky-400 to-blue-500",
    glow: "bg-sky-400/40 dark:bg-[rgba(106,168,255,0.10)]",
    badgeBg: "bg-sky-50 dark:bg-[rgba(47,107,255,0.12)]",
    badgeText: "text-sky-700 dark:text-[#8DB8FF]",
    badgeBorder: "border-sky-200/80 dark:border-[rgba(106,168,255,0.25)]",
    blobBg: "bg-gradient-to-br from-sky-100 via-blue-50 to-cyan-100 dark:from-[#12204A] dark:via-[#12204A] dark:to-[#12204A]",
    blobRing: "ring-sky-200/60 dark:ring-white/[0.08]",
    buttonBg: "bg-gradient-to-r from-blue-500 to-cyan-400 dark:from-[#2F6BFF] dark:to-[#1D4ED8]",
    buttonShadow: "shadow-blue-200 dark:shadow-[0_8px_24px_rgba(47,107,255,0.25)]",
    hoverShadow: "hover:shadow-sky-500/25 dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.4)]",
    cardBg: "bg-gradient-to-b from-blue-50/60 to-white dark:from-[#0F1A38] dark:to-[#0F1A38]",
    accentDot: "dark:bg-[#6AA8FF]",
  },
  azhari: {
    gradient: "from-emerald-400 to-green-500",
    glow: "bg-emerald-400/40 dark:bg-[rgba(79,176,138,0.10)]",
    badgeBg: "bg-emerald-50 dark:bg-[rgba(47,107,255,0.12)]",
    badgeText: "text-emerald-700 dark:text-[#8DB8FF]",
    badgeBorder: "border-emerald-200/80 dark:border-[rgba(106,168,255,0.25)]",
    blobBg: "bg-gradient-to-br from-emerald-100 via-green-50 to-teal-100 dark:from-[#12204A] dark:via-[#12204A] dark:to-[#12204A]",
    blobRing: "ring-emerald-200/60 dark:ring-white/[0.08]",
    buttonBg: "bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-[#2F6BFF] dark:to-[#1D4ED8]",
    buttonShadow: "shadow-emerald-200 dark:shadow-[0_8px_24px_rgba(47,107,255,0.25)]",
    hoverShadow: "hover:shadow-emerald-500/25 dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.4)]",
    cardBg: "bg-gradient-to-b from-emerald-50/60 to-white dark:from-[#0F1A38] dark:to-[#0F1A38]",
    accentDot: "dark:bg-[#4FB08A]",
  },
  baccalaureate: {
    gradient: "from-amber-400 to-orange-500",
    glow: "bg-amber-400/40 dark:bg-[rgba(217,162,95,0.10)]",
    badgeBg: "bg-amber-50 dark:bg-[rgba(47,107,255,0.12)]",
    badgeText: "text-amber-700 dark:text-[#8DB8FF]",
    badgeBorder: "border-amber-200/80 dark:border-[rgba(106,168,255,0.25)]",
    blobBg: "bg-gradient-to-br from-amber-100 via-orange-50 to-yellow-100 dark:from-[#12204A] dark:via-[#12204A] dark:to-[#12204A]",
    blobRing: "ring-amber-200/60 dark:ring-white/[0.08]",
    buttonBg: "bg-gradient-to-r from-amber-500 to-orange-400 dark:from-[#2F6BFF] dark:to-[#1D4ED8]",
    buttonShadow: "shadow-amber-200 dark:shadow-[0_8px_24px_rgba(47,107,255,0.25)]",
    hoverShadow: "hover:shadow-amber-500/25 dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.4)]",
    cardBg: "bg-gradient-to-b from-amber-50/60 to-white dark:from-[#0F1A38] dark:to-[#0F1A38]",
    accentDot: "dark:bg-[#D9A25F]",
  },
  preparatory: {
    gradient: "from-violet-400 to-purple-500",
    glow: "bg-violet-400/40 dark:bg-[rgba(139,143,217,0.10)]",
    badgeBg: "bg-violet-50 dark:bg-[rgba(47,107,255,0.12)]",
    badgeText: "text-violet-700 dark:text-[#8DB8FF]",
    badgeBorder: "border-violet-200/80 dark:border-[rgba(106,168,255,0.25)]",
    blobBg: "bg-gradient-to-br from-violet-100 via-purple-50 to-indigo-100 dark:from-[#12204A] dark:via-[#12204A] dark:to-[#12204A]",
    blobRing: "ring-violet-200/60 dark:ring-white/[0.08]",
    buttonBg: "bg-gradient-to-r from-purple-600 to-indigo-500 dark:from-[#2F6BFF] dark:to-[#1D4ED8]",
    buttonShadow: "shadow-purple-200 dark:shadow-[0_8px_24px_rgba(47,107,255,0.25)]",
    hoverShadow: "hover:shadow-violet-500/25 dark:hover:shadow-[0_14px_34px_rgba(0,0,0,0.4)]",
    cardBg: "bg-gradient-to-b from-purple-50/60 to-white dark:from-[#0F1A38] dark:to-[#0F1A38]",
    accentDot: "dark:bg-[#8B8FD9]",
  },
};

const BADGE_ICONS: Record<SystemId, React.ComponentType<{ className?: string }>> = {
  general: () => (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18" /><path d="M5 21V7l7-4 7 4v14" /><path d="M9 21v-6h6v6" /><path d="M9 10h.01M15 10h.01M12 13h.01" />
    </svg>
  ),
  azhari: () => (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
  baccalaureate: () => (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /><path d="M22 10v6" />
    </svg>
  ),
  preparatory: () => (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18" /><path d="M5 21V7l7-4 7 4v14" /><path d="M9 21v-6h6v6" /><path d="M9 10h.01M15 10h.01M12 13h.01" />
    </svg>
  ),
};

const GRADE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "1": () => (
    <svg viewBox="0 0 24 24" className="h-14 w-14 text-slate-700 dark:text-muted-foreground dark:text-slate-200" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18" /><path d="M5 21V7l7-4 7 4v14" /><path d="M9 21v-6h6v6" />
    </svg>
  ),
  "2": () => (
    <svg viewBox="0 0 24 24" className="h-14 w-14 text-slate-700 dark:text-muted-foreground dark:text-slate-200" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  ),
  "3": () => (
    <svg viewBox="0 0 24 24" className="h-14 w-14 text-slate-700 dark:text-muted-foreground dark:text-slate-200" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10L12 5 2 10l10 5 10-5z" /><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" />
    </svg>
  ),
};

export const ChooseLevelSection = ({ onSelect, onNavigate }: ChooseLevelSectionProps) => {
  const { language, t } = useLanguage();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [step, setStep] = useState<Step>("system");
  const [selectedSystem, setSelectedSystem] = useState<SystemId | null>(null);

  const handleSystemClick = (systemId: SystemId) => {
    setSelectedSystem(systemId);
    setStep("grade");
  };

  const handleGradeClick = (gradeId: GradeId) => {
    if (!selectedSystem) return;
    onSelect(selectedSystem, gradeId);
    onNavigate("level", buildRouteId(selectedSystem, gradeId));
  };

  const handleBackClick = () => {
    setStep("system");
    setSelectedSystem(null);
  };

  const gradesForSystem = selectedSystem
    ? ACADEMIC_SYSTEMS.find((s) => s.id === selectedSystem)?.grades ?? []
    : [];

  return (
    <div className="relative pt-12 pb-6">
      <div className="pointer-events-none absolute inset-x-0 top-32 -z-10 flex justify-center">
        <div className="h-72 w-full max-w-5xl rounded-full bg-gradient-to-r from-blue-200/50 via-emerald-100/60 to-amber-200/50 blur-3xl dark:from-blue-500/10 dark:via-blue-500/5 dark:to-blue-500/10" />
      </div>

      <div className="pointer-events-none absolute -left-8 top-20 -z-10 hidden lg:block">
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="rotate-[-8deg]"
        >
          <span className="font-serif text-2xl italic text-slate-400/60 dark:text-muted-foreground/60 dark:text-muted-foreground/50">
            Your goal, Our mission
          </span>
        </motion.div>
      </div>

      <div className="pointer-events-none absolute -right-4 top-16 -z-10 hidden lg:block">
        <motion.div
          animate={{ y: [0, -12, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          className="flex items-center gap-2"
        >
          <span className="text-5xl">📚</span>
          <span className="text-4xl">🎓</span>
        </motion.div>
      </div>

      <div className="mb-10 text-center md:mb-12">
        <h2 className="text-3xl font-black leading-tight tracking-tight text-foreground sm:text-4xl lg:text-[44px]">
          {t("home.chooseLevel")}{" "}
          <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 bg-clip-text text-transparent">
            {t("home.chooseLevelHighlight")}
          </span>
        </h2>
        <p className="mx-auto mt-4 max-w-3xl text-base text-muted-foreground dark:text-muted-foreground sm:text-lg">
          {t("home.chooseLevelDesc")}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {step === "system" ? (
          <motion.div
            key="system"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {ACADEMIC_SYSTEMS.map((system, index) => {
              const labels = getSystemLabels(system.id, language);
              const colors = SYSTEM_COLORS[system.id];
              const Illustration = SYSTEM_ILLUSTRATIONS[system.id];
              const BadgeIcon = BADGE_ICONS[system.id];
              return (
                <motion.div
                  key={system.id}
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  whileHover={{ y: isDark ? -4 : -10 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleSystemClick(system.id)}
                  className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-[28px] border border-white/70 dark:rounded-[24px] dark:border-white/[0.08] dark:hover:border-[rgba(106,168,255,0.35)] ${colors.cardBg} p-7 shadow-[inset_0_2px_8px_rgba(255,255,255,0.75),0_14px_34px_rgba(15,23,42,0.10)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all duration-300 hover:shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_24px_56px_rgba(15,23,42,0.16)] dark:hover:shadow-[0_24px_56px_rgba(0,0,0,0.55)] sm:p-8 ${colors.hoverShadow}`}
                >
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/60 via-white/10 to-transparent dark:from-white/5 dark:via-white/[0.02]" />
                  <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-card/50 blur-2xl dark:bg-white/5" />
                  <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/20" />
                  <div className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-[900ms] ease-out bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 dark:via-white/10" />

                  <div className="relative z-10 flex justify-end">
                    <span className={`inline-flex items-center gap-1.5 rounded-full ${colors.badgeBg} ${colors.badgeText} border ${colors.badgeBorder} text-[11px] font-extrabold px-3 py-1`}>
                      <span className={`hidden h-1.5 w-1.5 rounded-full ${colors.accentDot} md:inline-block`} />
                      <BadgeIcon />
                      {labels.badge}
                    </span>
                  </div>

                  <div className="relative z-10 mt-2 flex justify-center">
                    <motion.div
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 3.5 + index * 0.6, repeat: Infinity, ease: "easeInOut" }}
                      className="relative h-40 w-40"
                    >
                      <motion.div
                        animate={{ opacity: [0.35, 0.65, 0.35], scale: [1, 1.12, 1] }}
                        transition={{ duration: 3.5 + index * 0.6, repeat: Infinity, ease: "easeInOut" }}
                        className={`absolute inset-3 rounded-full blur-2xl ${colors.glow}`}
                      />
                      <div className={`relative flex h-full w-full items-center justify-center rounded-full ${colors.blobBg} ring-4 ${colors.blobRing}`}>
                        <div className="h-28 w-28 dark:saturate-[0.88]">
                          <Illustration />
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  <h3 className="relative z-10 mt-5 text-center text-2xl font-extrabold tracking-tight text-foreground">
                    {labels.title}
                  </h3>
                  <p className="relative z-10 mt-2 text-center text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">
                    {labels.description}
                  </p>

                  <div className="relative z-10 mt-auto pt-7">
                    <div className={`flex w-full items-center justify-center gap-2.5 rounded-full px-5 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:shadow-xl active:scale-[0.97] ${colors.buttonBg} ${colors.buttonShadow}`}>
                      <span>{t("home.accessMaterials")}</span>
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-card shadow-sm dark:bg-white/[0.18] dark:shadow-none">
                        <ArrowLeft className="h-4 w-4 text-slate-700 dark:text-white" />
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="grade"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.3 }}
          >
            <div className="mb-6 flex items-center justify-between">
              <button
                onClick={handleBackClick}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold text-foreground shadow-sm transition-all hover:bg-muted hover:shadow-md dark:hover:bg-secondary"
              >
                <ArrowLeft className="h-4 w-4" />
                {t("home.backToSystems")}
              </button>
              {selectedSystem && (
                <span className={`inline-flex items-center rounded-full bg-gradient-to-r ${SYSTEM_COLORS[selectedSystem].gradient} px-4 py-2 text-sm font-bold text-white shadow-md`}>
                  {getSystemLabels(selectedSystem, language).title}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {gradesForSystem.map((gradeId, index) => {
                const labels = getGradeLabels(gradeId, selectedSystem!, language);
                const Icon = GRADE_ICONS[gradeId];
                const colors = SYSTEM_COLORS[selectedSystem!];
                return (
                  <motion.div
                    key={gradeId}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: index * 0.08 }}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => handleGradeClick(gradeId as GradeId)}
                    className={`group relative cursor-pointer overflow-hidden rounded-[20px] border border-white/70 dark:border-white/10 ${colors.cardBg} p-6 shadow-[inset_0_2px_8px_rgba(255,255,255,0.75),0_14px_34px_rgba(15,23,42,0.10)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all duration-300 hover:shadow-[inset_0_2px_8px_rgba(255,255,255,0.85),0_24px_56px_rgba(15,23,42,0.16)] dark:hover:shadow-[0_24px_56px_rgba(0,0,0,0.55)]`}
                  >
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/60 via-white/10 to-transparent dark:from-white/5 dark:via-white/[0.02]" />
                    <div className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-[900ms] ease-out bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12 dark:via-white/10" />

                    <div className="relative z-10 flex justify-center">
                      <motion.div
                        animate={{ y: [0, -6, 0] }}
                        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                        className="relative h-24 w-24"
                      >
                        <div className={`absolute inset-2 rounded-full blur-2xl ${colors.glow}`} />
                        <div className={`relative flex h-full w-full items-center justify-center rounded-full ${colors.blobBg} ring-4 ${colors.blobRing}`}>
                          <Icon />
                        </div>
                      </motion.div>
                    </div>

                    <h3 className="relative z-10 mt-4 text-center text-xl font-extrabold tracking-tight text-foreground">
                      {labels.title}
                    </h3>
                    <p className="relative z-10 mt-2 text-center text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground">
                      {labels.description}
                    </p>

                    <div className="relative z-10 mt-5">
                      <div className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white shadow-lg transition-all duration-300 hover:shadow-xl active:scale-[0.97] ${colors.buttonBg} ${colors.buttonShadow}`}>
                        <span>{t("home.accessMaterials")}</span>
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-card shadow-sm dark:bg-white/[0.18] dark:shadow-none">
                          <ArrowLeft className="h-4 w-4 text-slate-700 dark:text-white" />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
