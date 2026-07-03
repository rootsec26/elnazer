import React, { useState, useEffect } from "react";
import { Sparkles } from "lucide-react";

interface SplashScreenProps {
  onComplete: () => void;
}

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [isVisible, setIsVisible] = useState(true);
  const [isFading, setIsFading] = useState(false);

  useEffect(() => {
    // Show splash screen for 3 seconds
    const timer = setTimeout(() => {
      setIsFading(true);
      // Wait for fade animation then hide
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
      className={`fixed inset-0 z-[9999] flex items-center justify-center bg-[#050505] transition-all duration-800 ${
        isFading ? "opacity-0 scale-95" : "opacity-100 scale-100"
      }`}
    >
      {/* Beautiful Animated Message Card */}
      <div className="relative bg-[#111111] rounded-xl p-10 border border-gray-800 max-w-md w-full mx-4 transform transition-all">

        {/* Animated glow effect behind card */}
        <div className="absolute -inset-1 bg-gradient-to-r from-brand-gold/20 via-transparent to-brand-gold/20 rounded-xl blur-xl opacity-40 animate-pulse" />

        {/* Card content */}
        <div className="relative z-10 flex flex-col items-center">

          {/* Animated amber circle with sparkles */}
          <div className="relative mb-6">
            {/* Pulsing glow rings */}
            <div className="absolute inset-0 rounded-full bg-brand-gold blur-lg animate-ping opacity-20" />
            <div className="absolute -inset-3 rounded-full bg-brand-gold/30 blur-md animate-pulse" />

            {/* Main glowing circle with image */}
            <div className="relative w-28 h-28 rounded-xl bg-gradient-to-br from-brand-gold via-brand-gold-bright to-brand-gold shadow-[0_0_50px_rgba(245,158,11,0.5)] flex items-center justify-center overflow-hidden">
              <img src="/mido.jpeg" alt="Mr. Mohamed Abdelnaby" className="w-full h-full object-cover rounded-xl" />
            </div>

            {/* Rotating decorative ring */}
            <div className="absolute inset-0 -m-2 rounded-full border-2 border-brand-gold/30 animate-spin" style={{ animationDuration: '4s' }} />
          </div>

          {/* Welcome text with animations */}
          <div className="text-center space-y-3">
            <h1 className="text-3xl font-extrabold text-white animate-pulse">
              Al-Nazer Platform
            </h1>
            <p className="text-xl text-brand-gold font-bold animate-pulse" style={{ animationDuration: '2s' }}>
              With Mr. Mohamed Abdelnaby,
            </p>
            <p className="text-lg text-brand-gray font-semibold animate-pulse" style={{ animationDuration: '2s', animationDelay: '0.3s' }}>
              don't fear English!
            </p>
            <p className="text-sm text-brand-gray/70 animate-fade-in mt-2">
              Welcome to Mr. Mohamed Abdelnaby's Platform
            </p>
          </div>

          {/* Animated loading dots */}
          <div className="mt-8 flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-brand-gold animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-2.5 h-2.5 rounded-full bg-brand-gold animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-2.5 h-2.5 rounded-full bg-brand-gold animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        </div>
      </div>

      {/* CSS for fade-in animation */}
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
