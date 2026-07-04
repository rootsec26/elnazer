import React, { useState, useEffect } from "react";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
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
      className={`fixed inset-0 z-[9999] flex items-center justify-center transition-all duration-800 ${
        isFading ? "opacity-0 scale-95" : "opacity-100 scale-100"
      }`}
      style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #1e1b4b 100%)" }}
    >
      {/* Animated Message Card */}
      <div className="relative bg-slate-900/80 backdrop-blur-md rounded-2xl p-12 border border-white/10 max-w-lg w-full mx-4 animate-fade-in">

        {/* Glow effect behind card */}
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-500/20 via-transparent to-indigo-500/20 rounded-2xl blur-xl opacity-40 animate-pulse" />

        {/* Card content */}
        <div className="relative z-10 flex flex-col items-center gap-8">

          {/* Header */}
          <div className="text-center">
            <h1 className="text-3xl sm:text-4xl font-sans font-extrabold text-blue-400 tracking-tight" style={{ textShadow: "0 0 20px rgba(96,165,250,0.3)" }}>
              Welcome to Al-Nazer Platform - mr.mido
            </h1>
          </div>

          {/* English Subtitle - Pencil Sketch Style */}
          <div className="text-center space-y-2 -mt-4">
            <p className="text-lg font-mono font-light text-white/60 tracking-wide -rotate-1">
              Excellence in Education
            </p>
            <p className="text-base font-mono font-light text-white/60 tracking-wide rotate-[0.5deg]">
              Mastering English with Ease
            </p>
          </div>

          {/* Circular Teacher Image - Subtle Golden Ring */}
          <div className="relative group">
            {/* Soft golden glow */}
            <div className="absolute inset-0 rounded-full bg-yellow-500/20 blur-xl animate-pulse" />

            {/* Rotating decorative ring */}
            <div className="absolute inset-0 -m-3 rounded-full border border-yellow-500/20 animate-spin" style={{ animationDuration: "8s" }} />

            {/* Image container - elegant gold ring */}
            <div className="relative w-36 h-36 rounded-full overflow-hidden ring-2 ring-yellow-500/30 shadow-[0_0_20px_rgba(234,179,8,0.25)]">
              <img
                src="/teacher.jpg"
                alt="Teacher Image"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Arabic Footer */}
          <div className="text-center pt-2" dir="rtl">
            <p className="text-xl sm:text-2xl font-black text-yellow-400" style={{ textShadow: "0 0 12px rgba(234,179,8,0.2)" }}>
              مع ابن عبدالنبي
            </p>
            <p className="text-lg sm:text-xl font-bold text-slate-300 mt-1">
              ماتخفش من الاجنبي
            </p>
          </div>

          {/* Loading dots */}
          <div className="flex items-center gap-2 mt-2">
            <div className="w-2 h-2 rounded-full bg-yellow-500/80 animate-bounce" style={{ animationDelay: "0ms" }} />
            <div className="w-2 h-2 rounded-full bg-yellow-500/80 animate-bounce" style={{ animationDelay: "150ms" }} />
            <div className="w-2 h-2 rounded-full bg-yellow-500/80 animate-bounce" style={{ animationDelay: "300ms" }} />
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
