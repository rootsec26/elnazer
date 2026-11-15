import React from "react";
import { WifiOff, RefreshCcw, Home } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface NoInternetPageProps {
  onNavigate?: (page: string) => void;
}

function NoInternetPage({ onNavigate }: NoInternetPageProps) {
  const { language, t, dir } = useLanguage();
  const handleRetry = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    if (onNavigate) {
      onNavigate("home");
    } else {
      window.location.href = "/";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 via-blue-700 to-blue-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/10 dark:bg-white/[0.06] backdrop-blur-lg rounded-3xl shadow-2xl dark:shadow-none p-8 text-center border border-white/20">
        {/* No Internet Icon */}
        <div className="mx-auto w-24 h-24 bg-red-500/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
          <WifiOff className="w-12 h-12 text-red-600 dark:text-red-400" />
        </div>

        {/* Error Message - Red Text */}
        <h1 className="text-3xl font-bold text-red-600 dark:text-red-400 mb-4">
          {language === "ar" ? "لا يوجد اتصال بالإنترنت" : "No Internet Connection"}
        </h1>
        <p className="text-red-500 dark:text-red-400 text-lg mb-2">
          {language === "ar" ? "معرفناش نتصل بالشبكة" : "Unable to connect to the network"}
        </p>
        <p className="text-red-400 dark:text-red-300 mb-8">
          {language === "ar" ? "تأكد من اتصالك بالإنترنت والمحاولة تاني" : "Please check your internet connection and try again"}
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={handleRetry}
            className="flex items-center justify-center gap-2 px-6 py-4 bg-blue-500 hover:bg-blue-400 text-white rounded-2xl font-bold transition-all shadow-lg dark:shadow-none shadow-blue-500/30 hover:shadow-blue-400/50"
          >
            <RefreshCcw className="w-5 h-5" />
            {language === "ar" ? "جرّب تاني" : "Try Again"}
          </button>
          <button
            onClick={handleGoHome}
            className="flex items-center justify-center gap-2 px-6 py-4 bg-white/20 dark:bg-white/[0.06] hover:bg-white/30 dark:hover:bg-white/[0.06] text-white rounded-2xl font-bold transition-all border border-white/30"
          >
            <Home className="w-5 h-5" />
            {language === "ar" ? "ارجع للرئيسية" : "Go Home"}
          </button>
        </div>

        {/* Additional Help */}
        <div className="mt-8 pt-6 border-t border-white/10">
          <p className="text-blue-200 dark:text-blue-300 text-sm">
            {language === "ar" ? "تأكد من تشغيل الواي فاي أو بيانات الهاتف" : "Make sure your Wi-Fi or mobile data is turned on"}
          </p>
        </div>
      </div>
    </div>
  );
}

export default NoInternetPage;
