import { ReactNode, useMemo } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { PWAInstallPrompt } from "./PWAInstallPrompt";
import { NotificationPrompt } from "./NotificationManager";
import { FloatingDecor } from "./FloatingDecor";
import { GlobalAnnouncementBanner } from "./GlobalAnnouncementBanner";
import { useStudyMood } from "../hooks/useStudyMood";
import { useLocation } from "react-router-dom";

const MOOD_GRADIENTS = {
  focus: "from-[#306699]/10 via-[#fffdf7] to-[#fffdf7]",
  relax: "from-[#4a8bc2]/8 via-[#fffdf7] to-[#fffdf7]",
  achievement: "from-[#306699]/12 via-[#fffdf7] to-[#fffdf7]",
};

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { mood, config } = useStudyMood();
  const gradient = MOOD_GRADIENTS[mood] || MOOD_GRADIENTS.focus;
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  const homeBackground = useMemo(() => {
    if (isHomePage) return "bg-[#FAF8F5]";
    return "bg-[#fffdf7]";
  }, [isHomePage]);

  return (
    <div className={`min-h-screen ${homeBackground} transition-colors flex flex-col relative overflow-hidden`}>
      {!isHomePage && (
        <>
          <div className={`fixed inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] ${gradient} transition-all duration-1000`} />
          <FloatingDecor mood={mood} particleSpeed={config.particleSpeed} />
        </>
      )}
      <div className="relative z-10 flex flex-col min-h-screen">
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