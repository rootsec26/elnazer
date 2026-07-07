import { ReactNode } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { PWAInstallPrompt } from "./PWAInstallPrompt";
import { NotificationPrompt } from "./NotificationManager";
import { FloatingDecor } from "./FloatingDecor";
import { GlobalAnnouncementBanner } from "./GlobalAnnouncementBanner";
import { useStudyMood } from "../hooks/useStudyMood";

const MOOD_GRADIENTS = {
  focus: "from-indigo-900/25 via-slate-950 to-slate-950",
  relax: "from-blue-900/20 via-slate-950 to-slate-950",
  achievement: "from-amber-900/20 via-slate-950 to-slate-950",
};

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { mood, config } = useStudyMood();
  const gradient = MOOD_GRADIENTS[mood] || MOOD_GRADIENTS.focus;

  return (
    <div className="min-h-screen bg-slate-950 transition-colors flex flex-col relative overflow-hidden">
      {/* Mood-reactive radial gradient background */}
      <div className={`fixed inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] ${gradient} transition-all duration-1000`} />
      {/* Floating decorative elements */}
      <FloatingDecor mood={mood} particleSpeed={config.particleSpeed} />
      {/* Content layer */}
      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Global Announcement Banner - appears at the very top of every page */}
        <GlobalAnnouncementBanner />
        <Header />
        <main className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 flex-grow w-full pb-28">
          {children}
        </main>
        <PWAInstallPrompt />
        <NotificationPrompt />
        <Footer />
      </div>
    </div>
  );
}
