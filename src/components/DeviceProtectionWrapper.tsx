import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useDeviceProtection } from "../hooks/useDeviceProtection";
import { useDevToolsProtection } from "../hooks/useDevToolsProtection";
import { DeviceKickoutDialog } from "./DeviceKickoutDialog";

interface DeviceProtectionWrapperProps {
  children: React.ReactNode;
}

export function DeviceProtectionWrapper({ children }: DeviceProtectionWrapperProps) {
  const { user } = useAuth();
  const {
    isKickedOut,
    kickoutMessage,
    registerSession,
  } = useDeviceProtection();

  const [showSecurityWarning, setShowSecurityWarning] = useState(false);

  // Register session on login
  useEffect(() => {
    if (user?.id) {
      registerSession(user.id);
    }
  }, [user?.id, registerSession]);

  // DevTools protection - Hook automatically handles process.env.NODE_ENV checks
  // and will run only when the application is built for production.
  useDevToolsProtection(
    () => {
      // On DevTools open - add delay to prevent immediate kickout during development
      console.log("DeviceProtection: DevTools detected, redirecting in 2 seconds...");
      setTimeout(() => {
        setShowSecurityWarning(true);
      }, 2000);
      // Pause any playing videos
      const videos = document.querySelectorAll("video");
      videos.forEach((video) => video.pause());
    },
    (e) => {
      // On right click - can show custom menu or just block
      e.preventDefault();
    }
  );

  // Disable selection globally for non-admins
  useEffect(() => {
    if (user && !user.user_metadata?.is_admin) {
      document.body.classList.add("content-protected");
      
      return () => {
        document.body.classList.remove("content-protected");
      };
    }
  }, [user]);

  // Security warning redirect
  if (showSecurityWarning) {
    window.location.href = "/security-warning";
    return null;
  }

  return (
    <>
      {children}
      
      {/* Kickout Dialog */}
      <DeviceKickoutDialog
        isOpen={isKickedOut}
        message={kickoutMessage}
        onClose={() => {
          window.location.href = "/login";
        }}
      />
    </>
  );
}
