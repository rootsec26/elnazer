import { supabase } from './supabase';

type TelemetryPayload = Record<string, unknown>;

const DB = {
  sessions: 'user_sessions' as const,
  devices: 'user_devices' as const,
  logins: 'login_attempts' as const,
  logs: 'ai_monitoring_logs' as const,
  alerts: 'ai_monitoring_alerts' as const,
  threats: 'security_threats' as const,
  analytics: 'analytics' as const,
  audit: 'audit_logs' as const,
  terms: 'student_terms_acceptance' as const,
  access: 'video_access_logs' as const,
};

const RPC = {
  checkBan: 'check_student_ban_status',
  trackDevice: 'track_device_and_check_switch',
  trackLogout: 'track_logout_and_check_ban',
  validateCode: 'validate_lecture_code_with_attempts',
  violationsSummary: 'get_student_violations_summary',
  adminAction: 'log_admin_action',
  auditTrail: 'get_target_audit_trail',
  recentActions: 'get_recent_admin_actions',
  isBanned: 'is_student_banned',
  userInitialData: 'get_user_initial_data',
};

function defer(fn: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => fn(), { timeout: 2000 });
  } else {
    setTimeout(fn, 500);
  }
}

async function silentDbInsert(table: string, payload: TelemetryPayload): Promise<void> {
  try {
    await supabase.from(table).insert(payload);
  } catch { /* noop */ }
}

async function silentRpc<T>(fnName: string, params: Record<string, unknown>): Promise<T | null> {
  try {
    const { data, error } = await supabase.rpc(fnName, params);
    if (error) return null;
    return data as T;
  } catch {
    return null;
  }
}

export const GhostTelemetry = {
  recordSession(payload: TelemetryPayload): void {
    defer(() => silentDbInsert(DB.sessions, payload));
  },

  recordLogin(payload: TelemetryPayload): void {
    defer(() => silentDbInsert(DB.logins, payload));
  },

  recordThreat(payload: TelemetryPayload): void {
    defer(() => silentDbInsert(DB.threats, payload));
  },

  recordAnalytics(payload: TelemetryPayload): void {
    defer(() => silentDbInsert(DB.analytics, payload));
  },

  recordAccess(payload: TelemetryPayload): void {
    defer(() => silentDbInsert(DB.access, payload));
  },

  async checkBanStatus(studentId: string) {
    return silentRpc<any[]>(RPC.checkBan, { p_student_id: studentId });
  },

  async trackDevice(studentId: string, fingerprint: string) {
    return silentRpc<any[]>(RPC.trackDevice, {
      p_student_id: studentId,
      p_device_fingerprint: fingerprint,
      p_ip_address: null,
    });
  },

  async trackLogout(studentId: string, fingerprint: string) {
    return silentRpc<any[]>(RPC.trackLogout, {
      p_student_id: studentId,
      p_ip_address: null,
      p_device_fingerprint: fingerprint,
    });
  },

  async getViolationsSummary(studentId: string) {
    return silentRpc<any[]>(RPC.violationsSummary, { p_student_id: studentId });
  },

  async getUserInitialData(userId: string) {
    return silentRpc<any>(RPC.userInitialData, { p_user_id: userId });
  },

  async logAdminAction(params: Record<string, unknown>) {
    return silentRpc<any>(RPC.adminAction, params);
  },

  async getAuditTrail(params: Record<string, unknown>) {
    return silentRpc<any[]>(RPC.auditTrail, params);
  },

  async getRecentActions(params: Record<string, unknown>) {
    return silentRpc<any[]>(RPC.recentActions, params);
  },

  async isBanned(studentId: string) {
    return silentRpc<any[]>(RPC.isBanned, { p_student_id: studentId });
  },
};

export { defer };
