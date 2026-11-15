import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { isAndroidDevice, isStandaloneDisplay } from "../lib/pwaInstall";

const DISMISS_KEY = "alnazir_android_banner_dismissed";

export function AndroidAppBanner() {
  const { language } = useLanguage();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const isAr = language === "ar";

  useEffect(() => {
    const dismissed = localStorage.getItem(DISMISS_KEY) === "true";
    const shouldShow =
      location.pathname !== "/download" &&
      isAndroidDevice() &&
      !isStandaloneDisplay() &&
      !dismissed;
    setVisible(shouldShow);
  }, [location.pathname]);

  if (!visible) return null;

  return (
    <div className="fixed left-3 right-3 top-20 z-40 sm:left-auto sm:right-24 sm:w-96 md:top-4">
      <div className="rounded-2xl border border-blue-200 bg-[#0B1F4B]/95 p-4 text-white shadow-2xl dark:shadow-none backdrop-blur dark:border-blue-400/30">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 dark:bg-white/[0.06]">
            <Download className="h-5 w-5 text-amber-300" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-black">
              {isAr ? "حمّل تطبيق الناظر" : "Download Al-Nazir App"}
            </h2>
            <p className="mt-1 text-xs leading-5 text-blue-100">
              {isAr
                ? "نسخة أندرويد أسرع وأسهل، مع تسجيل دخول Google داخل التطبيق."
                : "A faster Android app with Google sign-in built in."}
            </p>
            <div className="mt-3 flex items-center gap-2">
              <Link
                to="/download"
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#0B1F4B] dark:text-[#F1F5FF] transition-colors hover:bg-amber-300"
              >
                {isAr ? "حمّل التطبيق" : "Download App"}
              </Link>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(DISMISS_KEY, "true");
                  setVisible(false);
                }}
                className="rounded-xl px-3 py-2 text-xs font-bold text-blue-100 transition-colors hover:bg-white/10 dark:hover:bg-white/[0.06]"
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                {isAr ? "لاحقاً" : "Later"}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, "true");
              setVisible(false);
            }}
            className="rounded-lg p-1 text-blue-100 transition-colors hover:bg-white/10 dark:hover:bg-white/[0.06]"
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
