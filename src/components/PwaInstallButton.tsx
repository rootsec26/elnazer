import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import {
  getDeferredInstallPrompt,
  isStandaloneDisplay,
  promptPwaInstall,
  subscribePwaInstall,
} from "../lib/pwaInstall";

export function PwaInstallButton() {
  const [canInstall, setCanInstall] = useState(false);
  const [standalone] = useState(() => isStandaloneDisplay());

  useEffect(() => {
    const update = () => setCanInstall(!!getDeferredInstallPrompt());
    update();
    return subscribePwaInstall(update);
  }, []);

  if (standalone) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-center text-sm font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        أنت تستخدم المنصة كتطبيق الآن.
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={!canInstall}
      onClick={() => void promptPwaInstall()}
      className="inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-[#306699] px-6 py-4 text-base font-black text-white shadow-lg shadow-blue-900/20 transition-all hover:bg-[#275a80] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {canInstall ? <Download className="h-5 w-5" /> : <Smartphone className="h-5 w-5" />}
      {canInstall ? "ثبّت كـ PWA" : "تثبيت PWA غير متاح في هذا المتصفح"}
    </button>
  );
}
