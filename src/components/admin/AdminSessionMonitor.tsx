import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import { Clock, LogOut, AlertTriangle } from "lucide-react";

interface SessionInfo {
  sessionId: string;
  expiresAt: Date;
  remainingSeconds: number;
  isExpired: boolean;
}

interface AdminSessionMonitorProps {
  timeoutMinutes?: number;
  onSessionExpired?: () => void;
  onWarning?: (remainingSeconds: number) => void;
  showWarning?: boolean;
}

export function AdminSessionMonitor({
  timeoutMinutes = 15,
  onSessionExpired,
  onWarning,
  showWarning = true,
}: AdminSessionMonitorProps) {
  const { user, signOut } = useAuth();
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const lastActivityRef = useRef(Date.now());
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const warningShownRef = useRef(false);

  // Track user activity
  const trackActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    setIsActive(true);
    warningShownRef.current = false;
  }, []);

  // Update session heartbeat
  const updateSessionHeartbeat = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase.rpc("update_admin_session_activity", {
        p_session_token: user.id,
        p_timeout_minutes: timeoutMinutes,
      });

      if (error) throw error;

      if (data && !data.valid) {
        // Session expired
        setShowTimeoutModal(true);
        onSessionExpired?.();
        return;
      }

      if (data) {
        setSessionInfo({
          sessionId: data.session_id,
          expiresAt: new Date(data.expires_at),
          remainingSeconds: Math.floor(
            (new Date(data.expires_at).getTime() - Date.now()) / 1000
          ),
          isExpired: false,
        });
      }
    } catch (error) {
      console.error("Session heartbeat error:", error);
    }
  }, [user, timeoutMinutes, onSessionExpired]);

  // Check idle timeout
  const checkIdleTimeout = useCallback(async () => {
    if (!user) return;

    const idleSeconds = Math.floor((Date.now() - lastActivityRef.current) / 1000);
    const timeoutSeconds = timeoutMinutes * 60;

    // Update remaining time for display
    setRemainingTime(Math.max(0, timeoutSeconds - idleSeconds));

    // Show warning at 2 minutes remaining
    if (idleSeconds >= timeoutSeconds - 120 && !warningShownRef.current) {
      warningShownRef.current = true;
      onWarning?.(timeoutSeconds - idleSeconds);
    }

    // Check if timed out
    if (idleSeconds >= timeoutSeconds) {
      setShowTimeoutModal(true);
      onSessionExpired?.();

      try {
        await supabase.rpc("invalidate_admin_session", {
          p_session_token: user.id,
        });
      } catch (error) {
        console.error("Session invalidation error:", error);
      }
    }
  }, [user, timeoutMinutes, onSessionExpired, onWarning]);

  // Handle user activity
  useEffect(() => {
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
    
    events.forEach((event) => {
      document.addEventListener(event, trackActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, trackActivity);
      });
    };
  }, [trackActivity]);

  // Start session monitoring
  useEffect(() => {
    if (!user) return;

    // Initial heartbeat
    updateSessionHeartbeat();

    // Set up interval for heartbeat and idle check
    intervalRef.current = setInterval(() => {
      updateSessionHeartbeat();
      checkIdleTimeout();
    }, 30000); // Check every 30 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [user, updateSessionHeartbeat, checkIdleTimeout]);

  // Handle session expiration
  const handleSessionExpired = useCallback(async () => {
    try {
      await signOut();
      window.location.href = "/login?reason=session_expired";
    } catch (error) {
      console.error("Logout error:", error);
    }
  }, [signOut]);

  // Format remaining time
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (!showWarning || !user) return null;

  return (
    <>
      {/* Session Timeout Warning Modal */}
      {showTimeoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative bg-white dark:bg-[#0A0D12] rounded-2xl shadow-2xl border border-gray-200 dark:border-white/[0.06] w-full max-w-md p-6 text-center">
            <div className="w-16 h-16 bg-red-100 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
              Session Expired
            </h2>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Your session has expired due to inactivity. Please log in again to continue.
            </p>
            <button
              onClick={handleSessionExpired}
              className="w-full px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              Return to Login
            </button>
          </div>
        </div>
      )}

      {/* Activity Indicator (bottom-right corner) */}
      {!showTimeoutModal && remainingTime > 0 && remainingTime <= 120 && (
        <div className="fixed bottom-4 right-4 z-40 md:right-24">
          <div className="bg-white dark:bg-[#0A0D12] rounded-lg shadow-lg border border-gray-200 dark:border-white/[0.06] px-4 py-2 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Session expires in{" "}
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                {formatTime(remainingTime)}
              </span>
            </span>
            <button
              onClick={handleSessionExpired}
              className="ml-2 p-1 rounded hover:bg-gray-100 dark:hover:bg-white/5"
              title="Logout now"
            >
              <LogOut className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// Hook for session monitoring
export function useAdminSessionMonitor(timeoutMinutes: number = 15) {
  const { user, signOut } = useAuth();
  const [isActive, setIsActive] = useState(true);
  const [remainingTime, setRemainingTime] = useState(timeoutMinutes * 60);
  const lastActivityRef = useRef(Date.now());

  // Track activity
  useEffect(() => {
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
    
    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      setIsActive(true);
    };

    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
    };
  }, []);

  // Check timeout
  useEffect(() => {
    if (!user) return;

    const interval = setInterval(() => {
      const idleSeconds = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, timeoutMinutes * 60 - idleSeconds);
      
      setRemainingTime(remaining);

      if (remaining <= 0) {
        signOut();
        window.location.href = "/login?reason=session_expired";
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [user, timeoutMinutes, signOut]);

  return {
    isActive,
    remainingTime,
    formatTime: (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, "0")}`;
    },
  };
}
