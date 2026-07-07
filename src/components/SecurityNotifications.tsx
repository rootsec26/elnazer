import { useSecurityAlerts } from "../hooks/useSecurityAlerts";
import { SecurityShieldContainer } from "./SecurityShieldUI";
import { useAuth } from "../contexts/AuthContext";

/**
 * Security Notifications Component
 * 
 * This component displays real-time security notifications to admin users.
 * It uses the SecurityShieldContainer to show professional security alerts
 * when suspicious activities are detected.
 * 
 * Features:
 * - Real-time notifications via Supabase subscriptions
 * - Only visible to admin users
 * - Auto-dismiss for low severity alerts
 * - Manual actions for high/critical alerts
 */
export function SecurityNotifications() {
  const { isAdmin } = useAuth();
  const { notifications } = useSecurityAlerts();

  // Don't render anything if user is not an admin
  if (!isAdmin) {
    return null;
  }

  return (
    <SecurityShieldContainer
      notifications={notifications}
      position="top-right"
      maxNotifications={5}
    />
  );
}

export default SecurityNotifications;
