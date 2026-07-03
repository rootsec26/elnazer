import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import type { SecurityNotificationProps } from "../components/SecurityShieldUI";

// Types
export interface SecurityAlert {
  id: string;
  alert_type: string;
  severity: "low" | "medium" | "high" | "critical";
  user_id: string | null;
  user_email: string | null;
  title: string;
  description: string;
  details: Record<string, unknown>;
  ip_address: string | null;
  device_info: Record<string, unknown>;
  is_resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
  created_at: string;
  user_name?: string;
}

export interface SecurityStats {
  unresolved_critical: number;
  unresolved_high: number;
  total_alerts: number;
  suspicious_logins: number;
  brute_force_attempts: number;
  new_devices: number;
  period_days: number;
}

export interface LoginAttempt {
  id: string;
  user_id: string | null;
  email: string | null;
  ip_address: string | null;
  device_fingerprint: string | null;
  device_info: Record<string, unknown>;
  user_agent: string | null;
  country: string | null;
  city: string | null;
  attempt_type: "success" | "failed" | "suspicious" | "blocked";
  failure_reason: string | null;
  risk_score: number;
  is_new_device: boolean;
  is_new_location: boolean;
  is_brute_force_attempt: boolean;
  created_at: string;
}

interface UseSecurityAlertsReturn {
  // Security Alerts
  alerts: SecurityAlert[];
  unreadCount: number;
  criticalCount: number;
  highCount: number;
  loading: boolean;
  error: string | null;
  
  // Security Stats
  stats: SecurityStats | null;
  statsLoading: boolean;
  
  // Notifications (for UI)
  notifications: SecurityNotificationProps[];
  
  // Functions
  fetchAlerts: (params?: {
    severity?: string;
    resolved?: boolean;
    alertType?: string;
    limit?: number;
    offset?: number;
  }) => Promise<void>;
  
  resolveAlert: (alertId: string, resolutionNotes?: string) => Promise<boolean>;
  
  dismissNotification: (notificationId: string) => void;
  
  refreshStats: () => Promise<void>;
  
  // Real-time subscription
  subscribeToAlerts: () => () => void;
}

export function useSecurityAlerts(): UseSecurityAlertsReturn {
  const { user, isAdmin } = useAuth();
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [stats, setStats] = useState<SecurityStats | null>(null);
  const [notifications, setNotifications] = useState<SecurityNotificationProps[]>([]);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subscriptionRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Calculate counts
  const unreadCount = alerts.filter(a => !a.is_resolved).length;
  const criticalCount = alerts.filter(a => !a.is_resolved && a.severity === "critical").length;
  const highCount = alerts.filter(a => !a.is_resolved && a.severity === "high").length;

  // Fetch security alerts
  const fetchAlerts = useCallback(async (params?: {
    severity?: string;
    resolved?: boolean;
    alertType?: string;
    limit?: number;
    offset?: number;
  }) => {
    if (!isAdmin) return;

    setLoading(true);
    setError(null);

    try {
      const { data, error: rpcError } = await supabase.rpc("get_security_alerts", {
        p_limit: params?.limit || 50,
        p_offset: params?.offset || 0,
        p_severity: params?.severity || null,
        p_resolved: params?.resolved !== undefined ? params.resolved : null,
        p_alert_type: params?.alertType || null,
      });

      if (rpcError) throw rpcError;

      setAlerts(data || []);
    } catch (err) {
      console.error("Error fetching security alerts:", err);
      setError(err instanceof Error ? err.message : "Failed to fetch alerts");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  // Fetch security stats
  const refreshStats = useCallback(async (days: number = 7) => {
    if (!isAdmin) return;

    setStatsLoading(true);

    try {
      const { data, error: rpcError } = await supabase.rpc("get_security_stats", {
        p_days: days,
      });

      if (rpcError) throw rpcError;

      setStats(data);
    } catch (err) {
      console.error("Error fetching security stats:", err);
    } finally {
      setStatsLoading(false);
    }
  }, [isAdmin]);

  // Resolve a security alert
  const resolveAlert = useCallback(async (alertId: string, resolutionNotes?: string): Promise<boolean> => {
    if (!isAdmin) return false;

    try {
      const { error: rpcError } = await supabase.rpc("resolve_security_alert", {
        p_alert_id: alertId,
        p_resolution_notes: resolutionNotes || null,
      });

      if (rpcError) throw rpcError;

      // Update local state
      setAlerts(prev => prev.map(alert =>
        alert.id === alertId
          ? { ...alert, is_resolved: true, resolved_at: new Date().toISOString(), resolution_notes: resolutionNotes || null }
          : alert
      ));

      return true;
    } catch (err) {
      console.error("Error resolving alert:", err);
      return false;
    }
  }, [isAdmin]);

  // Dismiss a notification
  const dismissNotification = useCallback((notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
  }, []);

  // Add notification
  const addNotification = useCallback((alert: SecurityAlert) => {
    const notification: SecurityNotificationProps = {
      id: alert.id,
      title: alert.title,
      message: alert.description,
      level: alert.severity,
      status: alert.severity === "critical" || alert.severity === "high" ? "danger" : "warning",
      timestamp: new Date(alert.created_at),
      onDismiss: () => dismissNotification(alert.id),
      autoDismiss: alert.severity === "low" ? 10 : undefined,
      actions: [
        {
          label: "View Details",
          onClick: () => {
            // Navigate to security alert details or open modal
            console.log("View alert details:", alert.id);
          },
          variant: "primary",
        },
        {
          label: "Resolve Alert",
          onClick: async () => {
            await resolveAlert(alert.id, "Resolved from notification");
            dismissNotification(alert.id);
          },
          variant: alert.severity === "critical" ? "danger" : "secondary",
        },
      ],
    };

    setNotifications(prev => {
      // Avoid duplicates
      if (prev.some(n => n.id === notification.id)) {
        return prev;
      }
      return [notification, ...prev].slice(0, 5); // Keep max 5 notifications
    });
  }, [dismissNotification, resolveAlert]);

  // Subscribe to real-time security alerts
  const subscribeToAlerts = useCallback(() => {
    if (!isAdmin || !user) return () => {};

    // Clean up existing subscription
    if (subscriptionRef.current) {
      subscriptionRef.current.unsubscribe();
    }

    const channel = supabase
      .channel("security-alerts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "security_alerts",
        },
        (payload) => {
          const newAlert = payload.new as SecurityAlert;
          
          // Add to alerts list
          setAlerts(prev => [newAlert, ...prev]);
          
          // Show notification for high/critical alerts
          if (newAlert.severity === "high" || newAlert.severity === "critical") {
            addNotification(newAlert);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "security_alerts",
        },
        (payload) => {
          const updatedAlert = payload.new as SecurityAlert;
          setAlerts(prev =>
            prev.map(alert =>
              alert.id === updatedAlert.id ? updatedAlert : alert
            )
          );
        }
      )
      .subscribe((status) => {
        console.log("Security alerts subscription status:", status);
      });

    subscriptionRef.current = channel;

    // Return cleanup function
    return () => {
      channel.unsubscribe();
    };
  }, [isAdmin, user, addNotification]);

  // Initial fetch
  useEffect(() => {
    if (isAdmin) {
      fetchAlerts();
      refreshStats();
    }
  }, [isAdmin, fetchAlerts, refreshStats]);

  // Set up real-time subscription
  useEffect(() => {
    const cleanup = subscribeToAlerts();
    return cleanup;
  }, [subscribeToAlerts]);

  return {
    alerts,
    unreadCount,
    criticalCount,
    highCount,
    loading,
    error,
    stats,
    statsLoading,
    notifications,
    fetchAlerts,
    resolveAlert,
    dismissNotification,
    refreshStats,
    subscribeToAlerts,
  };
}

// Hook for user's own security activity
export function useUserSecurityActivity(userId?: string) {
  const [loginAttempts, setLoginAttempts] = useState<LoginAttempt[]>([]);
  const [devices, setDevices] = useState<Array<{
    id: string;
    device_fingerprint: string;
    device_name: string | null;
    device_type: string | null;
    browser: string | null;
    os: string | null;
    first_seen_at: string;
    last_seen_at: string;
    is_trusted: boolean;
    login_count: number;
  }>>([]);
  const [loading, setLoading] = useState(false);

  const fetchLoginAttempts = useCallback(async (targetUserId: string, limit: number = 20) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("login_attempts")
        .select("*")
        .eq("user_id", targetUserId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      setLoginAttempts(data || []);
    } catch (err) {
      console.error("Error fetching login attempts:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDevices = useCallback(async (targetUserId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("user_devices")
        .select("*")
        .eq("user_id", targetUserId)
        .order("last_seen_at", { ascending: false });

      if (error) throw error;
      setDevices(data || []);
    } catch (err) {
      console.error("Error fetching devices:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const trustDevice = useCallback(async (deviceId: string, trusted: boolean) => {
    try {
      const { error } = await supabase
        .from("user_devices")
        .update({ is_trusted: trusted })
        .eq("id", deviceId);

      if (error) throw error;

      setDevices(prev =>
        prev.map(device =>
          device.id === deviceId ? { ...device, is_trusted: trusted } : device
        )
      );

      return true;
    } catch (err) {
      console.error("Error updating device trust:", err);
      return false;
    }
  }, []);

  const removeDevice = useCallback(async (deviceId: string) => {
    try {
      const { error } = await supabase
        .from("user_devices")
        .delete()
        .eq("id", deviceId);

      if (error) throw error;

      setDevices(prev => prev.filter(device => device.id !== deviceId));
      return true;
    } catch (err) {
      console.error("Error removing device:", err);
      return false;
    }
  }, []);

  useEffect(() => {
    if (userId) {
      fetchLoginAttempts(userId);
      fetchDevices(userId);
    }
  }, [userId, fetchLoginAttempts, fetchDevices]);

  return {
    loginAttempts,
    devices,
    loading,
    fetchLoginAttempts,
    fetchDevices,
    trustDevice,
    removeDevice,
  };
}

// Hook for recording login attempts
export function useLoginRecorder() {
  const recordAttempt = useCallback(async ({
    userId,
    email,
    deviceFingerprint,
    deviceInfo,
    userAgent,
    attemptType,
    failureReason,
  }: {
    userId?: string;
    email: string;
    deviceFingerprint: string;
    deviceInfo: Record<string, string>;
    userAgent: string;
    attemptType: "success" | "failed" | "suspicious" | "blocked";
    failureReason?: string;
  }) => {
    try {
      // Get IP address (this will be handled by the edge function or RPC)
      const { data, error } = await supabase.rpc("record_login_attempt", {
        p_user_id: userId || null,
        p_email: email,
        p_device_fingerprint: deviceFingerprint,
        p_device_info: deviceInfo,
        p_user_agent: userAgent,
        p_attempt_type: attemptType,
        p_failure_reason: failureReason || null,
      });

      if (error) throw error;

      return data;
    } catch (err) {
      console.error("Error recording login attempt:", err);
      return null;
    }
  }, []);

  return { recordAttempt };
}

export default useSecurityAlerts;
