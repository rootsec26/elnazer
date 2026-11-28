import { AlertTriangle, Smartphone, Shield } from "lucide-react";
import { Button } from "./ui/Button";
import { useLanguage } from "../contexts/LanguageContext";

interface DeviceKickoutDialogProps {
  isOpen: boolean;
  message: string;
  onClose: () => void;
}

export function DeviceKickoutDialog({ isOpen, message, onClose }: DeviceKickoutDialogProps) {
  const { language, t, dir } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[10000]">
      <div className="max-w-md w-full bg-gradient-to-br from-amber-900 via-red-900 to-red-950 border border-red-500/30 rounded-2xl p-8 text-center shadow-2xl dark:shadow-none">
        <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
          <Smartphone className="w-10 h-10 text-red-400 dark:text-red-300" />
        </div>

        <h1 className="text-2xl font-bold text-white mb-4 flex items-center justify-center gap-2">
          <AlertTriangle className="w-6 h-6 text-amber-400 dark:text-amber-300" />
          {language === "ar" ? "تم اكتشاف جهاز آخر" : "Multiple Device Detected"}
        </h1>

        <p className="text-red-200 dark:text-red-300 mb-6 text-lg">
          {message || (language === "ar" ? "حسابك نشط دلوقتي على جهاز آخر. تسجيل الدخول من عدة أجهزة محظور." : "Your account is now active on another device. Multi-device login is prohibited.")}
        </p>

        <div className="bg-red-900/40 border border-red-500/30 rounded-lg p-4 mb-6">
          <div className="flex items-start gap-3 text-left">
            <Shield className="w-5 h-5 text-amber-400 dark:text-amber-300 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-red-200 dark:text-red-300">
              <p className="font-semibold mb-1">{language === "ar" ? "تم إنهاء الجلسة" : "Session Terminated"}</p>
              <p className="text-red-300/80 dark:text-red-300/80 text-xs">
                {language === "ar" ? "اتسجّل خروج جلستك السابقة. لأسباب أمنية، تقدر تسجيل الدخول من جهاز واحد بس في كل مرة." : "Your previous session has been logged out. You can only be logged in on one device at a time for security reasons."}
              </p>
            </div>
          </div>
        </div>

        <Button
          onClick={onClose}
          variant="default"
          className="w-full bg-card text-red-900 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10"
        >
          {language === "ar" ? "فهمت" : "Understood"}
        </Button>
      </div>
    </div>
  );
}
