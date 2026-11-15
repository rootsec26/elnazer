import { ReactNode, useMemo } from "react";
import { motion } from "framer-motion";
import { AppSidebar } from "./sidebar/AppSidebar";
import { Footer } from "./Footer";
import { PWAInstallPrompt } from "./PWAInstallPrompt";
import { AndroidAppBanner } from "./AndroidAppBanner";
import { NotificationPrompt } from "./NotificationManager";
import { FloatingDecor } from "./FloatingDecor";
import { GlobalAnnouncementBanner } from "./GlobalAnnouncementBanner";
import { useStudyMood } from "../hooks/useStudyMood";
import { useLocation } from "react-router-dom";

const MOOD_GRADIENTS = {
  focus: "from-[#306699]/10 via-[#fffdf7] to-[#fffdf7] dark:from-[#3b82f6]/10 dark:via-background dark:to-background",
  relax: "from-[#4a8bc2]/8 via-[#fffdf7] to-[#fffdf7] dark:from-[#60a5fa]/10 dark:via-background dark:to-background",
  achievement: "from-[#306699]/12 via-[#fffdf7] to-[#fffdf7] dark:from-[#f59e0b]/10 dark:via-background dark:to-background",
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
    if (isHomePage) return "bg-[#FAF8F5] dark:bg-background dark:bg-background";
    return "bg-[#fffdf7] dark:bg-background dark:bg-background";
  }, [isHomePage]);

  return (
    <div className={`min-h-screen ${homeBackground} transition-colors flex flex-col relative overflow-hidden`}>
      {!isHomePage && (
        <>
          <div className={`fixed inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] ${gradient} transition-all duration-1000`} />
          <FloatingDecor mood={mood} particleSpeed={config.particleSpeed} />
        </>
      )}
      <div className="relative z-10 flex flex-col min-h-screen md:pr-[76px]">
        <AppSidebar />
        <GlobalAnnouncementBanner />
        <main className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 flex-grow w-full pb-28">
          {/* Smooth page entrance on every route change */}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 18, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
        <AndroidAppBanner />
        <PWAInstallPrompt />
        <NotificationPrompt />
        {isHomePage && <Footer />}
      </div>
    </div>
  );
}
