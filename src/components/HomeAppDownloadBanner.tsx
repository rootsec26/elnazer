import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "alnazir_home_app_banner_dismissed";

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    nav.standalone === true
  );
}

export function HomeAppDownloadBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(DISMISS_KEY) === "1";
      setVisible(!dismissed && !isStandaloneMode());
    } catch {
      setVisible(!isStandaloneMode());
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch { /* noop */ }
    setVisible(false);
  };

  return (
    <div
      dir="rtl"
      className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-l from-[#0B1F4B] via-[#14386b] to-[#306699] px-4 py-3 text-white shadow-lg dark:shadow-none shadow-blue-950/20 sm:gap-4 sm:px-5"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -left-10 -top-10 h-28 w-28 rounded-full bg-white/10 dark:bg-white/[0.06] blur-2xl"
      />
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 dark:bg-white/[0.06] ring-1 ring-white/20">
        <Smartphone className="h-5 w-5 text-amber-300" />
      </span>
      <p className="min-w-0 flex-1 text-sm font-bold leading-6 sm:text-base">
        حمّل تطبيق الناظر
        <span className="mr-2 hidden text-xs font-medium text-blue-100/80 sm:inline">
          نسخة أندرويد خفيفة تفتح نفس المنصة
        </span>
      </p>
      <Link
        to="/download"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-sm font-black text-[#0B1F4B] dark:text-[#F1F5FF] transition-colors hover:bg-amber-300"
      >
        <Download className="h-4 w-4" />
        تحميل
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="إغلاق"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 dark:hover:bg-white/[0.06] hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
