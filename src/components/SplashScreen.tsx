import React, { useState, useEffect } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { Logo } from "./Logo";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const { language, t, dir } = useLanguage();
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsFading(true);
      setTimeout(() => {
        setIsVisible(false);
        onComplete();
      }, 800);
    }, 3000);

    return () => clearTimeout(timer);
  }, [onComplete]);

  if (!isVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center transition-all duration-800 bg-gradient-to-br from-[#F8FAFC] via-[#EFF6FF] to-[#FFFBEB] dark:from-[#171310] dark:via-[#1d1815] dark:to-[#241d17] ${
        isFading ? "opacity-0 scale-95" : "opacity-100 scale-100"
      }`}
    >
      {/* Animated Message Card */}
      <div className="relative bg-card/90 dark:bg-card/90 backdrop-blur-md rounded-3xl p-12 border border-slate-100 dark:border-border dark:border-border shadow-2xl shadow-slate-200/60 dark:shadow-black/40 max-w-lg w-full mx-4 animate-fade-in">

        {/* Glow effect behind card */}
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-300/40 via-transparent to-amber-300/40 rounded-3xl blur-xl opacity-50 animate-pulse" />

        {/* Card content */}
        <div className="relative z-10 flex flex-col items-center gap-8">

          {/* Brand logo */}
          <div className="animate-pulse">
            <Logo size={72} alt="Al-Nazir" />
          </div>

          {/* Header */}
          <div className="text-center">
            <h1 className="text-3xl sm:text-4xl font-sans font-extrabold tracking-tight bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600 bg-clip-text text-transparent drop-shadow-sm">
              {language === "ar"
                ? "مرحباً بك في منصة الناظر - مستر ميدو"
                : "Welcome to Al-Nazir Platform - mr.mido"}
            </h1>
          </div>

          {/* English Subtitle - Pencil Sketch Style */}
          <div className="text-center space-y-2 -mt-4">
            <p className="text-lg font-mono font-light text-muted-foreground dark:text-muted-foreground tracking-wide -rotate-1">
              {language === "ar" ? "التميز في التعليم" : "Excellence in Education"}
            </p>
            <p className="text-base font-mono font-light text-muted-foreground dark:text-muted-foreground tracking-wide rotate-[0.5deg]">
              {language === "ar" ? "إتقان الإنجليزية بسهولة" : "Mastering English with Ease"}
            </p>
          </div>

          {/* Circular Teacher Image - Subtle Golden Ring */}
          <div className="relative group">
            {/* Soft golden glow */}
            <div className="absolute inset-0 rounded-full bg-amber-400/30 blur-xl animate-pulse" />

            {/* Rotating decorative ring */}
            <div className="absolute inset-0 -m-3 rounded-full border border-amber-400/40 animate-spin" style={{ animationDuration: "8s" }} />

            {/* Image container - elegant gold ring */}
            <div className="relative w-36 h-36 rounded-full overflow-hidden ring-2 ring-amber-400/40 shadow-[0_0_20px_rgba(234,179,8,0.25)]">
              <img
                src="/teacher.jpg"
                alt={language === "ar" ? "صورة المدرّس" : "Teacher Image"}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="text-center pt-2">
            <p className="text-xl sm:text-2xl font-black text-amber-500 dark:text-amber-400">
              مع ابن عبدالنبي
            </p>
            <p className="text-lg sm:text-xl font-bold text-slate-700 dark:text-muted-foreground dark:text-slate-200 mt-1">
              ماتخافش من الأجنبي
            </p>
          </div>

          {/* Loading dots */}
          <div className="flex items-center gap-2 mt-2">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        </div>
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes fade-in {
          0% { opacity: 0; transform: translateY(10px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
          animation: fade-in 0.8s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
