import { Shield, AlertTriangle, Lock } from "lucide-react";
import { Button } from "../components/ui/Button";
import { useLanguage } from "../contexts/LanguageContext";

export default function SecurityWarningPage() {
  const { language, t, dir } = useLanguage();
  const handleReturn = () => {
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-900 via-red-800 to-orange-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white/10 dark:bg-white/[0.06] backdrop-blur-md border border-white/20 rounded-2xl p-8 text-center">
          <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Shield className="w-10 h-10 text-red-400 dark:text-red-300" />
          </div>

          <h1 className="text-2xl font-bold text-white mb-4 flex items-center justify-center gap-2">
            <AlertTriangle className="w-6 h-6 text-yellow-400 dark:text-yellow-300" />
            {language === "ar" ? "تحذير أمني" : "Security Warning"}
          </h1>

          <p className="text-red-200 dark:text-red-300 mb-6">
            {language === "ar" ? "اكتشفنا نشاطاً مشبوهاً. ربما تم تفعيل أدوات المطور أو برامج تسجيل الشاشة." : "We detected suspicious activity. Developer tools or screen recording software may have been activated."}
          </p>

          <div className="bg-red-900/30 border border-red-500/30 rounded-lg p-4 mb-6">
            <div className="flex items-start gap-3 text-left">
              <Lock className="w-5 h-5 text-red-400 dark:text-red-300 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-200 dark:text-red-300">
                <p className="font-semibold mb-1">{language === "ar" ? "حماية المحتوى مفعلة" : "Content Protection Active"}</p>
                <p className="text-red-300/80 dark:text-red-300/80">
                  {language === "ar" ? "لضمان أمان محتوانا التعليمي، يُحظر ما يلي:" : "To ensure the security of our educational content, the following are prohibited:"}
                </p>
                <ul className="mt-2 space-y-1 text-red-300/80 dark:text-red-300/80 text-xs">
                  <li>{language === "ar" ? "• فتح أدوات المطور" : "• Opening Developer Tools"}</li>
                  <li>{language === "ar" ? "• تسجيل الشاشة" : "• Screen Recording"}</li>
                  <li>{language === "ar" ? "• التقاط لقطات الشاشة" : "• Taking Screenshots"}</li>
                  <li>{language === "ar" ? "• استخدام إضافات المتصفح" : "• Using browser extensions"}</li>
                </ul>
              </div>
            </div>
          </div>

          <Button
            onClick={handleReturn}
            className="w-full bg-card text-red-900 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10"
          >
            {language === "ar" ? "ارجع لـ المنصة" : "Return to Platform"}
          </Button>

          <p className="mt-4 text-xs text-red-300/60 dark:text-red-300/60">
            {language === "ar" ? "لو فاكر إن ده غلط، كلم الدعم الفني." : "If you believe this is an error, please contact support."}
          </p>
        </div>
      </div>
    </div>
  );
}
