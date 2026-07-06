import { useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";

interface AuditLogParams {
  actionType: string;
  actionDescription: string;
  targetType: string;
  targetId?: string;
  targetIdentifier?: string;
  previousState?: Record<string, any>;
  newState?: Record<string, any>;
  changesSummary?: string;
  confirmationText?: string;
}

interface CriticalActionConfig {
  actionType: string;
  actionLabel: string;
  confirmationTemplate: string;
  description: string;
  riskLevel: "medium" | "high" | "critical";
}

// Predefined critical actions
export const CRITICAL_ACTIONS: Record<string, CriticalActionConfig> = {
  ban_user: {
    actionType: "ban_user",
    actionLabel: "Ban User",
    confirmationTemplate: "CONFIRM BAN USER",
    description: "Permanently ban this user from the platform. They will not be able to access their account.",
    riskLevel: "critical",
  },
  unban_user: {
    actionType: "unban_user",
    actionLabel: "Unban User",
    confirmationTemplate: "CONFIRM UNBAN USER",
    description: "Restore access for this banned user.",
    riskLevel: "high",
  },
  delete_quiz: {
    actionType: "delete_quiz",
    actionLabel: "Delete Quiz",
    confirmationTemplate: "CONFIRM DELETE QUIZ",
    description: "Permanently delete this quiz and all associated data including attempts and questions.",
    riskLevel: "critical",
  },
  delete_course: {
    actionType: "delete_course",
    actionLabel: "Delete Course",
    confirmationTemplate: "CONFIRM DELETE COURSE",
    description: "Permanently delete this course and all content including videos, files, and enrollments.",
    riskLevel: "critical",
  },
  delete_user: {
    actionType: "delete_user",
    actionLabel: "Delete User",
    confirmationTemplate: "CONFIRM DELETE USER",
    description: "Permanently delete this user account and all associated data.",
    riskLevel: "critical",
  },
  modify_payment: {
    actionType: "modify_payment",
    actionLabel: "Modify Payment",
    confirmationTemplate: "CONFIRM MODIFY PAYMENT",
    description: "Change payment status or amount. This action is irreversible.",
    riskLevel: "critical",
  },
  publish_results: {
    actionType: "publish_results",
    actionLabel: "Publish Results",
    confirmationTemplate: "CONFIRM PUBLISH RESULTS",
    description: "Make quiz results visible to all students who attempted the quiz.",
    riskLevel: "high",
  },
  change_visibility: {
    actionType: "change_visibility",
    actionLabel: "Change Quiz Visibility",
    confirmationTemplate: "CONFIRM CHANGE VISIBILITY",
    description: "Modify quiz visibility settings. Students may see different content.",
    riskLevel: "high",
  },
  delete_content: {
    actionType: "delete_content",
    actionLabel: "Delete Content",
    confirmationTemplate: "CONFIRM DELETE CONTENT",
    description: "Remove this educational content permanently.",
    riskLevel: "high",
  },
  modify_settings: {
    actionType: "modify_settings",
    actionLabel: "Modify Platform Settings",
    confirmationTemplate: "CONFIRM MODIFY SETTINGS",
    description: "Change platform configuration. This may affect all users.",
    riskLevel: "critical",
  },
};

export function useAuditLog() {
  const { user } = useAuth();

  const logAction = useCallback(
    async (params: AuditLogParams) => {
      if (!user) {
        console.error("No authenticated user for audit logging");
        return null;
      }

      try {
        // Get admin info
        const { data: adminData } = await supabase
          .from("admins")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (!adminData) {
          console.error("User is not an admin");
          return null;
        }

        // Get IP address
        const ipResponse = await fetch("https://api.ipify.org?format=json").catch(
          () => ({ json: () => ({ ip: "unknown" }) })
        );
        const ipData = await ipResponse.json();

        // Log the action
        const { data, error } = await supabase.rpc("log_admin_action", {
          p_admin_id: user.id,
          p_admin_email: user.email,
          p_action_type: params.actionType,
          p_action_description: params.actionDescription,
          p_target_type: params.targetType,
          p_target_id: params.targetId || null,
          p_target_identifier: params.targetIdentifier || null,
          p_previous_state: params.previousState || null,
          p_new_state: params.newState || null,
          p_changes_summary: params.changesSummary || null,
          p_ip_address: ipData.ip,
          p_user_agent: navigator.userAgent,
          p_session_id: user.id,
          p_confirmation_text: params.confirmationText || null,
        });

        if (error) {
          console.error("Audit log error:", error);
          return null;
        }

        return data;
      } catch (error) {
        console.error("Failed to log audit action:", error);
        return null;
      }
    },
    [user]
  );

  const logCriticalAction = useCallback(
    async (
      actionConfig: CriticalActionConfig,
      targetId: string,
      targetIdentifier: string,
      previousState: Record<string, any>,
      newState: Record<string, any>,
      confirmationText: string
    ) => {
      // Build changes summary
      const changes: string[] = [];
      for (const key of Object.keys(newState)) {
        if (JSON.stringify(previousState[key]) !== JSON.stringify(newState[key])) {
          changes.push(
            `${key}: "${previousState[key]}" → "${newState[key]}"`
          );
        }
      }

      return logAction({
        actionType: actionConfig.actionType,
        actionDescription: actionConfig.description,
        targetType: actionConfig.actionType.split("_").pop() || "unknown",
        targetId,
        targetIdentifier,
        previousState,
        newState,
        changesSummary: changes.join("; "),
        confirmationText,
      });
    },
    [logAction]
  );

  const getAuditTrail = useCallback(
    async (targetType: string, targetId: string, limit: number = 50) => {
      const { data, error } = await supabase.rpc("get_target_audit_trail", {
        p_target_type: targetType,
        p_target_id: targetId,
        p_limit: limit,
      });

      if (error) {
        console.error("Failed to fetch audit trail:", error);
        return [];
      }

      return data || [];
    },
    []
  );

  const getRecentActions = useCallback(
    async (adminId?: string, limit: number = 100) => {
      const { data, error } = await supabase.rpc("get_recent_admin_actions", {
        p_admin_id: adminId || null,
        p_limit: limit,
      });

      if (error) {
        console.error("Failed to fetch recent actions:", error);
        return [];
      }

      return data || [];
    },
    []
  );

  return {
    logAction,
    logCriticalAction,
    getAuditTrail,
    getRecentActions,
    CRITICAL_ACTIONS,
  };
}
