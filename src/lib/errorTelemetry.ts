import { supabase, SUPABASE_API_ERROR_EVENT, type SupabaseApiErrorDetail } from './supabase';

/**
 * Internal monitoring telemetry — feeds the /dev-monitor dashboard.
 *
 * Captures (never keylogs, never records input/keystrokes, never sends
 * message bodies or credentials):
 *  - window.onerror / unhandledrejection
 *  - every failed Supabase REST/RPC/Edge-Function call (with latency)
 *  - suspicious patterns → internal_security_events
 *    (repeated RPC failures, HTTP 429s, repeated 401/403, community send bursts)
 *
 * All writes go through the locked-down RPCs
 * (log_internal_client_error / log_internal_security_event /
 * log_internal_audit_event) — direct table access is denied by RLS.
 */

export type InternalSourceApp = 'platform' | 'vertex';
export type InternalSeverity = 'warn' | 'error' | 'fatal';
export type InternalSecurityEventType =
  | 'spam_burst'
  | 'rate_limit'
  | 'unauthorized_access'
  | 'failed_rpc';

const SOURCE_APP: InternalSourceApp = 'platform';

let started = false;
let reporting = false; // recursion guard — a failed log call must not log itself

const ERROR_DEDUPE_MS = 10_000;
const lastReported = new Map<string, number>();

function clientMeta(extra?: Record<string, unknown>): Record<string, unknown> {
  return {
    route: window.location.pathname,
    ua: navigator.userAgent,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    lang: navigator.language,
    ...extra,
  };
}

function shouldReport(key: string): boolean {
  const now = Date.now();
  const last = lastReported.get(key) ?? 0;
  if (now - last < ERROR_DEDUPE_MS) return false;
  lastReported.set(key, now);
  if (lastReported.size > 500) lastReported.clear();
  return true;
}

function rpcCall(fn: string, params: Record<string, unknown>): void {
  if (reporting) return;
  reporting = true;
  void Promise.resolve(supabase.rpc(fn, params))
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      reporting = false;
    });
}

/** Report a client-side error to internal_error_logs. */
export function logClientError(
  message: string,
  options?: {
    stack?: string;
    severity?: InternalSeverity;
    route?: string;
    meta?: Record<string, unknown>;
  }
): void {
  if (!message) return;
  const severity = options?.severity ?? 'error';
  const route = options?.route ?? window.location.pathname;
  const key = `${severity}|${route}|${message.slice(0, 120)}`;
  if (!shouldReport(key)) return;

  rpcCall('log_internal_client_error', {
    p_source_app: SOURCE_APP,
    p_route: route,
    p_error_message: message.slice(0, 4000),
    p_stack_trace: (options?.stack ?? '').slice(0, 12000) || null,
    p_severity: severity,
    p_meta: clientMeta(options?.meta),
  });
}

/** Report a suspicious-behaviour event to internal_security_events. */
export function logSecurityEvent(
  eventType: InternalSecurityEventType,
  details?: Record<string, unknown>
): void {
  const key = `sec|${eventType}|${JSON.stringify(details ?? {}).slice(0, 120)}`;
  if (!shouldReport(key)) return;
  rpcCall('log_internal_security_event', {
    p_source_app: SOURCE_APP,
    p_event_type: eventType,
    p_details: clientMeta(details),
  });
}

/** Report an audit event to internal_audit_logs (technical events only). */
export function logAuditEvent(
  action: string,
  options?: {
    entityType?: string;
    entityId?: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    meta?: Record<string, unknown>;
  }
): void {
  rpcCall('log_internal_audit_event', {
    p_source_app: SOURCE_APP,
    p_action: action,
    p_entity_type: options?.entityType ?? null,
    p_entity_id: options?.entityId ?? null,
    p_before: options?.before ?? null,
    p_after: options?.after ?? null,
    p_meta: clientMeta(options?.meta),
  });
}

// ---------------------------------------------------------------
// Failure-pattern tracking → security events
// ---------------------------------------------------------------
const API_FAILURE_WINDOW_MS = 60_000;
const apiFailures: Array<SupabaseApiErrorDetail & { __t: number }> = [];
const SECURITY_NOTIFY_COOLDOWN_MS = 5 * 60_000;
const lastSecurityNotify = new Map<string, number>();

function notifySecurityOnce(eventType: InternalSecurityEventType, key: string, details: Record<string, unknown>): void {
  const now = Date.now();
  const last = lastSecurityNotify.get(key) ?? 0;
  if (now - last < SECURITY_NOTIFY_COOLDOWN_MS) return;
  lastSecurityNotify.set(key, now);
  logSecurityEvent(eventType, details);
}

function classifyApiFailure(detail: SupabaseApiErrorDetail): void {
  // 429 → rate limiting
  if (detail.status === 429) {
    logClientError(`Rate limited: ${detail.rpc ?? detail.functionName ?? detail.url}`, {
      severity: 'warn',
      meta: { kind: 'rate_limit', status: detail.status, durationMs: detail.durationMs },
    });
    notifySecurityOnce('rate_limit', 'rate_limit', {
      endpoint: detail.rpc ?? detail.functionName ?? detail.url,
      status: detail.status,
    });
    return;
  }

  // Repeated auth failures → unauthorized access attempts
  if (detail.status === 401 || detail.status === 403) {
    notifySecurityOnce('unauthorized_access', `unauth|${detail.status}|${detail.rpc ?? detail.functionName ?? 'rest'}`, {
      endpoint: detail.rpc ?? detail.functionName ?? detail.url,
      status: detail.status,
      error: detail.errorMessage,
    });
  }

  // Repeated failures on the same RPC/function → failed_rpc
  const endpoint = detail.rpc ?? detail.functionName;
  if (!endpoint) return;
  const count = apiFailures.filter((f) => (f.rpc ?? f.functionName) === endpoint).length;
  if (count >= 5) {
    notifySecurityOnce('failed_rpc', `failed_rpc|${endpoint}`, {
      endpoint,
      failures_in_window: count,
      last_status: detail.status,
      last_error: detail.errorMessage,
    });
  }
}

function onApiError(event: Event): void {
  const detail = (event as CustomEvent<SupabaseApiErrorDetail>).detail;
  if (!detail) return;

  const endpoint = detail.rpc ?? detail.functionName;
  const label = endpoint ? `${endpoint}() ` : '';
  const message = `${label}HTTP ${detail.status} after ${detail.durationMs}ms${detail.errorMessage ? ` — ${detail.errorMessage}` : ''}`;

  // Log every failed RPC / Edge Function call (REST table calls are noisy,
  // so they only feed the security heuristics below).
  if (detail.rpc || detail.functionName) {
    logClientError(message, {
      severity: detail.status >= 500 ? 'error' : 'warn',
      meta: {
        kind: 'supabase_api',
        status: detail.status,
        durationMs: detail.durationMs,
        endpoint,
        url: detail.url,
      },
    });
  }

  const now = Date.now();
  apiFailures.push({ ...detail, __t: now });
  while (apiFailures.length && now - apiFailures[0].__t > API_FAILURE_WINDOW_MS) {
    apiFailures.shift();
  }
  classifyApiFailure(detail);
}

// ---------------------------------------------------------------
// Global JS error capture
// ---------------------------------------------------------------
function onWindowError(event: ErrorEvent): void {
  const message = event.message || 'Unknown error';
  const stack = event.error instanceof Error ? event.error.stack : undefined;
  logClientError(message, {
    stack,
    severity: 'error',
    meta: {
      kind: 'window_error',
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    },
  });
}

function onUnhandledRejection(event: PromiseRejectionEvent): void {
  const reason = event.reason;
  const message =
    reason instanceof Error
      ? reason.message
      : typeof reason === 'string'
        ? reason
        : 'Unhandled promise rejection';
  const stack = reason instanceof Error ? reason.stack : undefined;
  logClientError(message, {
    stack,
    severity: 'error',
    meta: { kind: 'unhandled_rejection' },
  });
}

/** Initialise global capture. Idempotent — safe to call once at startup. */
export function initInternalTelemetry(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);
  window.addEventListener(SUPABASE_API_ERROR_EVENT, onApiError);
}
