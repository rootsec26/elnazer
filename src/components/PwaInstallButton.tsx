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
      <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4 text-center text-sm font-bold text-[#1D4ED8] ring-1 ring-blue-100">
        أنت تستخدم المنصة كتطبيق الآن.
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={!canInstall}
      onClick={() => void promptPwaInstall()}
      className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-l from-[#2563EB] to-[#1D4ED8] px-6 py-4 text-base font-black text-white shadow-[0_12px_28px_rgba(37,99,235,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_18px_38px_rgba(37,99,235,0.55)] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-inner">
        {canInstall ? <Download className="h-4 w-4 text-[#2563EB]" /> : <Smartphone className="h-4 w-4 text-[#2563EB]" />}
      </span>
      {canInstall ? "ثبّت كـ PWA" : "تثبيت PWA غير متاح في هذا المتصفح"}
    </button>
  );
}
