import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "@/lib/motion";
import { Megaphone, X } from "lucide-react";
import { useGlobalBanner } from "../hooks/useGlobalBanner";
import { useLanguage } from "../contexts/LanguageContext";

export function GlobalAnnouncementBanner() {
  const { language, t, dir } = useLanguage();
  const { banner, loading } = useGlobalBanner();
  const [dismissed, setDismissed] = useState(false);
  const prevIsActiveRef = useRef<boolean | null>(null);
  const [justActivated, setJustActivated] = useState(false);

  const isActive = banner?.is_active && banner?.message && !dismissed;

  // Detect when banner transitions from inactive to active (for animation)
  useEffect(() => {
    if (banner?.is_active && prevIsActiveRef.current === false) {
      setJustActivated(true);
      setDismissed(false);
      // Reset the "just activated" flag after animation
      const timer = setTimeout(() => setJustActivated(false), 1000);
      return () => clearTimeout(timer);
    }
    prevIsActiveRef.current = banner?.is_active ?? null;
  }, [banner?.is_active]);

  // Reset dismiss when admin turns it off and back on
  useEffect(() => {
    if (banner?.is_active) {
      setDismissed(false);
    }
  }, [banner?.is_active]);

  if (loading || !isActive) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="global-banner"
        initial={{ y: -60, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -60, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="w-full bg-gradient-to-r from-blue-50 via-indigo-50 to-amber-50 dark:from-[#131c2e] dark:via-[#0D1B3D] dark:to-[#131c2e] border-b border-blue-100 dark:border-white/10 relative z-[60]"
      >
        <div className="max-w-7xl mx-auto px-4 py-2 sm:py-2.5 flex items-center justify-between gap-3">
          <span className="font-['foda'] font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 animate-pulse shrink-0">
            {banner?.author_name || (language === "ar" ? "أ. ميدو" : 'mr.mido')}
          </span>
          <div className="flex items-center gap-3 min-w-0 flex-1 justify-center text-center sm:text-start">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 shrink-0">
              <Megaphone className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-blue-900 dark:text-blue-300 whitespace-normal break-words sm:truncate sm:whitespace-nowrap">
                {banner?.message}
              </p>
            </div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="p-1.5 rounded-lg bg-card/60 hover:bg-card text-slate-400 dark:text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0"
            aria-label={language === "ar" ? "اقفل الإعلان" : "Dismiss announcement"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
