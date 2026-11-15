import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import {
  getDeferredInstallPrompt,
  isStandaloneDisplay,
  promptPwaInstall,
  subscribePwaInstall,
} from "../lib/pwaInstall";

const DISMISS_KEY = "pwa-install-dismissed";

export function PWAInstallPrompt() {
  const { language } = useLanguage();
  const [canInstall, setCanInstall] = useState(false);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DISMISS_KEY) === "true"
  );

  useEffect(() => {
    const update = () => setCanInstall(!!getDeferredInstallPrompt());
    update();
    return subscribePwaInstall(update);
  }, []);

  const handleInstallClick = async () => {
    await promptPwaInstall();
    setCanInstall(!!getDeferredInstallPrompt());
  };

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(DISMISS_KEY, "true");
  };

  if (!canInstall || dismissed || isStandaloneDisplay()) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-3 right-3 sm:left-4 sm:right-4 z-50 md:left-auto md:right-24 md:w-96">
      <div className="bg-card dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-border dark:border-gray-700 p-3 sm:p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-900 p-2 rounded-full">
              <Download className="w-5 h-5 text-blue-600 dark:text-blue-400 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-foreground dark:text-white">
                {language === "ar" ? "تثبيت التطبيق" : "Install App"}
              </h3>
              <p className="text-xs text-gray-600 dark:text-muted-foreground dark:text-gray-400 mt-1">
                {language === "ar"
                  ? "ثبّت الناظر كتطبيق على جهازك للوصول السريع"
                  : "Install Al-Nazir as an app on your device for quick access"}
              </p>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground dark:hover:text-gray-300 p-1"
            aria-label={language === "ar" ? "إغلاق" : "Close"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-3 flex space-x-2 rtl:space-x-reverse">
          <button
            onClick={handleInstallClick}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors"
          >
            {language === "ar" ? "تثبيت" : "Install"}
          </button>
          <button
            onClick={handleDismiss}
            className="text-gray-600 dark:text-muted-foreground dark:text-gray-400 hover:text-gray-800 dark:hover:text-foreground dark:hover:text-gray-200 text-sm font-medium py-2 px-4"
          >
            {language === "ar" ? "بعدين" : "Later"}
          </button>
        </div>
      </div>
    </div>
  );
}
