import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Megaphone, X } from "lucide-react";
import { useGlobalBanner } from "../hooks/useGlobalBanner";

export function GlobalAnnouncementBanner() {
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
        className="w-full bg-gradient-to-r from-amber-600/90 via-amber-500/90 to-orange-500/90 backdrop-blur-md border-b border-amber-400/30 shadow-[0_4px_20px_rgba(245,158,11,0.15)] relative z-[60]"
      >
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 border border-white/20 shrink-0">
              <Megaphone className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {banner?.message}
              </p>
            </div>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all duration-200 shrink-0"
            aria-label="Dismiss announcement"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
