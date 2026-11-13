import { Ban, Clock, Shield, AlertTriangle } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface BanScreenProps {
  daysRemaining: number;
  banReason: string;
  bannedUntil: Date | null;
}

export function BanScreen({ daysRemaining, banReason, bannedUntil }: BanScreenProps) {
  const { language, t, dir } = useLanguage();
  return (
    <div className="min-h-screen bg-red-50 dark:bg-red-500/10 dark:bg-red-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-card dark:bg-gray-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-red-600 to-red-700 p-6 text-center">
          <Ban className="w-16 h-16 text-white mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">
            {language === "ar" ? "الحساب محظور" : "Account Suspended"}
          </h1>
          <p className="text-red-100 dark:text-red-300">
            {language === "ar" ? "تم تعليق حسابك مؤقتاً" : "Your account has been temporarily suspended"}
          </p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Ban Duration */}
          <div className="bg-red-50 dark:bg-red-500/10 dark:bg-red-900/20 rounded-xl p-4 text-center">
            <Clock className="w-8 h-8 text-red-600 dark:text-red-400 dark:text-red-400 mx-auto mb-2" />
            <p className="text-3xl font-bold text-red-600 dark:text-red-400 dark:text-red-400">
              {daysRemaining} {language === "ar" ? "أيام" : "Days"}
            </p>
            <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400 mt-1">
              {language === "ar" ? "متبقي حتى استعادة الحساب" : "Remaining until account restoration"}
            </p>
          </div>

          {/* Ban Details */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-red-600 dark:text-red-400 dark:text-red-400 mt-0.5" />
              <div>
                <p className="font-semibold text-gray-900 dark:text-foreground dark:text-white">
                  {language === "ar" ? "سبب تعليق الحساب" : "Suspension Reason"}
                </p>
                <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400 mt-1">
                  {banReason || (language === "ar" ? "انتهاك شروط خدمة المنصة" : "Violation of platform terms of service")}
                </p>
              </div>
            </div>

            {bannedUntil && (
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-red-600 dark:text-red-400 dark:text-red-400 mt-0.5" />
                <div>
                  <p className="font-semibold text-gray-900 dark:text-foreground dark:text-white">
                    {language === "ar" ? "نهاية التعليق" : "Suspension Ends"}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400 mt-1">
                    {bannedUntil.toLocaleDateString("en-US", {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Warning */}
          <div className="bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-500/30 dark:border-orange-800 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400 dark:text-orange-400 mt-0.5" />
              <div>
                <p className="font-semibold text-orange-800 dark:text-orange-300 dark:text-orange-200 text-sm">
                  {language === "ar" ? "إشعار مهم" : "Important Notice"}
                </p>
                <p className="text-sm text-orange-700 dark:text-orange-400 dark:text-orange-300 mt-1">
                  {language === "ar" ? "محاولة إنشاء حسابات جديدة أو التحايل على التعليق ده ستؤدي إلى الحظر الدائم من المنصة." : "Attempting to create new accounts or circumvent this suspension will result in permanent banning from the platform."}
                </p>
              </div>
            </div>
          </div>

          {/* Contact */}
          <div className="text-center pt-4 border-t border-gray-200 dark:border-border dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400">
              {language === "ar" ? "لو فاكر إن ده غلط، كلم الدعم:" : "If you believe this is an error, please contact support:"}
            </p>
            <a
              href="https://wa.me/201003157008"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-2 px-4 py-2.5 rounded-xl bg-[#25D366]/10 border border-[#25D366]/30 text-[#25D366] hover:bg-[#25D366]/20 hover:border-[#25D366]/50 transition-all cursor-pointer text-sm font-semibold"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              {language === "ar" ? "كلم الدعم الفني عبر واتساب" : "Contact Support via WhatsApp"}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
