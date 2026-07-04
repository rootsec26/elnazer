import { useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useDeviceProtection } from "../hooks/useDeviceProtection";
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

  // Register session on login
  useEffect(() => {
    if (user?.id) {
      registerSession(user.id);
    }
  }, [user?.id, registerSession]);

  // Disable selection globally for non-admins
  useEffect(() => {
    if (user && !user.user_metadata?.is_admin) {
      document.body.classList.add("content-protected");
      
      return () => {
        document.body.classList.remove("content-protected");
      };
    }
  }, [user]);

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
