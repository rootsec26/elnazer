import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bug,
  ChevronDown,
  Filter,
  Loader2,
  Radio,
  ScrollText,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

/**
 * Dev Command Center — /dev-monitor
 *
 * HARD GATE (all three required):
 *   1. import.meta.env.DEV === true        (route is never registered in prod)
 *   2. hostname is localhost / 127.0.0.1   (never reachable on a deployed URL)
 *   3. caller is owner/admin               (admins.role IN super_admin|admin,
 *                                            re-verified server-side by RLS + RPCs)
 */

const IS_LOCALHOST = ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

type Tab = "audit" | "errors" | "security";
type SourceFilter = "all" | "platform" | "vertex";

interface AuditRow {
  id: string;
  created_at: string;
  source_app: "platform" | "vertex";
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  before_data: Record<string, unknown> | null;
  after_data: Record<string, unknown> | null;
  meta: Record<string, unknown>;
}

interface ErrorRow {
  id: string;
  created_at: string;
  source_app: "platform" | "vertex";
  user_id: string | null;
  route: string | null;
  error_message: string | null;
  stack_trace: string | null;
  severity: "warn" | "error" | "fatal";
  meta: Record<string, unknown>;
}

interface SecurityRow {
  id: string;
  created_at: string;
  source_app: "platform" | "vertex";
  user_id: string | null;
  event_type: "spam_burst" | "rate_limit" | "unauthorized_access" | "failed_rpc";
  details: Record<string, unknown>;
}

const PAGE_SIZE = 150;

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function JsonBlock({ data }: { data: unknown }) {
  if (data === null || data === undefined) {
    return <span className="text-brand-gray/50 italic">null</span>;
  }
  return (
    <pre className="text-[11px] leading-relaxed text-slate-300 bg-black/40 border border-white/[0.06] rounded-lg p-3 overflow-auto max-h-64 whitespace-pre-wrap break-all">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function DiffModal({ row, onClose }: { row: AuditRow; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-white/[0.08] bg-brand-navy shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div>
            <h3 className="text-white font-bold font-mono text-sm">{row.action}</h3>
            <p className="text-brand-gray text-xs mt-0.5">
              {row.entity_type ?? "—"} · {row.entity_id ?? "—"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-brand-gray hover:text-white text-xl leading-none px-2"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-0 divide-y md:divide-y-0 md:divide-x divide-white/[0.06]">
          <div className="p-4">
            <p className="text-[10px] uppercase tracking-widest text-red-400/80 mb-2 font-bold">
              Before
            </p>
            <JsonBlock data={row.before_data} />
          </div>
          <div className="p-4">
            <p className="text-[10px] uppercase tracking-widest text-emerald-400/80 mb-2 font-bold">
              After
            </p>
            <JsonBlock data={row.after_data} />
          </div>
        </div>
        {row.meta && Object.keys(row.meta).length > 0 && (
          <div className="px-4 pb-4">
            <p className="text-[10px] uppercase tracking-widest text-brand-gray mb-2 font-bold">
              Meta
            </p>
            <JsonBlock data={row.meta} />
          </div>
        )}
      </div>
    </div>
  );
}

export default function DevMonitorPage() {
  const { adminRole, isAdminLoading, user } = useAuth();

  const [tab, setTab] = useState<Tab>("audit");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [auditRows, setAuditRows] = useState<AuditRow[]>([]);
  const [errorRows, setErrorRows] = useState<ErrorRow[]>([]);
  const [securityRows, setSecurityRows] = useState<SecurityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [diffRow, setDiffRow] = useState<AuditRow | null>(null);
  const [expandedError, setExpandedError] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const canView = adminRole === "super_admin" || adminRole === "admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [a, e, s] = await Promise.all([
      supabase
        .from("internal_audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE),
      supabase
        .from("internal_error_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE),
      supabase
        .from("internal_security_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(PAGE_SIZE),
    ]);
    const firstError = a.error ?? e.error ?? s.error;
    if (firstError) setError(firstError.message);
    if (!a.error) setAuditRows((a.data ?? []) as AuditRow[]);
    if (!e.error) setErrorRows((e.data ?? []) as ErrorRow[]);
    if (!s.error) setSecurityRows((s.data ?? []) as SecurityRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!canView) return;
    void load();

    if (!live) return;
    const channel = supabase
      .channel("internal-monitor-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "internal_audit_logs" },
        (payload) => setAuditRows((prev) => [payload.new as AuditRow, ...prev].slice(0, PAGE_SIZE))
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "internal_error_logs" },
        (payload) => setErrorRows((prev) => [payload.new as ErrorRow, ...prev].slice(0, PAGE_SIZE))
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "internal_security_events" },
        (payload) =>
          setSecurityRows((prev) => [payload.new as SecurityRow, ...prev].slice(0, PAGE_SIZE))
      )
      .subscribe();
    channelRef.current = channel;
    return () => {
      void supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [canView, live, load]);

  const filteredAudit = useMemo(
    () =>
      sourceFilter === "all"
        ? auditRows
        : auditRows.filter((r) => r.source_app === sourceFilter),
    [auditRows, sourceFilter]
  );

  // Group errors by route+message for the "repetition count" column.
  const errorGroups = useMemo(() => {
    const map = new Map<string, { count: number; latest: ErrorRow; route: string | null }>();
    for (const row of errorRows) {
      const key = `${row.route ?? ""}|${row.error_message ?? ""}`.slice(0, 300);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { count: 1, latest: row, route: row.route });
      }
    }
    return [...map.entries()]
      .map(([key, v]) => ({ key, ...v }))
      .sort((a, b) => b.count - a.count);
  }, [errorRows]);

  if (!import.meta.env.DEV || !IS_LOCALHOST) {
    return <Navigate to="/" replace />;
  }

  if (isAdminLoading) {
    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-brand-blue animate-spin" />
      </div>
    );
  }

  if (!user || !canView) {
    return (
      <div className="min-h-screen bg-brand-black flex items-center justify-center p-4">
        <div className="rounded-2xl border border-white/[0.08] bg-brand-navy/80 p-8 max-w-md w-full text-center">
          <ShieldAlert className="w-14 h-14 text-red-400 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-white mb-2">Access denied</h1>
          <p className="text-brand-gray text-sm">
            /dev-monitor is restricted to the platform owner/admin and only exists on localhost
            development builds.
          </p>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string; icon: ReactNode; count: number }> = [
    { id: "audit", label: "Audit Timeline", icon: <ScrollText className="w-4 h-4" />, count: filteredAudit.length },
    { id: "errors", label: "Error Radar", icon: <Bug className="w-4 h-4" />, count: errorGroups.length },
    { id: "security", label: "Security Alerts", icon: <ShieldAlert className="w-4 h-4" />, count: securityRows.length },
  ];

  const severityStyle: Record<string, string> = {
    warn: "text-amber-300 border-amber-400/30 bg-amber-400/10",
    error: "text-red-300 border-red-400/30 bg-red-400/10",
    fatal: "text-red-200 border-red-400/50 bg-red-500/20",
  };

  const eventStyle: Record<string, string> = {
    spam_burst: "text-fuchsia-300 border-fuchsia-400/30 bg-fuchsia-400/10",
    rate_limit: "text-amber-300 border-amber-400/30 bg-amber-400/10",
    unauthorized_access: "text-red-300 border-red-400/30 bg-red-400/10",
    failed_rpc: "text-orange-300 border-orange-400/30 bg-orange-400/10",
  };

  return (
    <div className="min-h-screen bg-brand-black text-slate-200">
      {/* Header */}
      <div className="border-b border-white/[0.08] bg-brand-navy/60 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-brand-gold" />
            <h1 className="text-white font-bold text-lg tracking-tight">Dev Command Center</h1>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
              LOCALHOST ONLY
            </span>
          </div>
          <div className="flex-1" />
          <button
            onClick={() => setLive((v) => !v)}
            className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
              live
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border-white/10 bg-white/5 text-brand-gray"
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${live ? "animate-pulse" : ""}`} />
            {live ? "Live" : "Paused"}
          </button>
          <button
            onClick={() => void load()}
            className="text-xs px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 text-brand-gray hover:text-white transition-colors"
          >
            Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="max-w-7xl mx-auto px-4 flex gap-1 pb-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
                tab === t.id
                  ? "border-brand-gold text-white"
                  : "border-transparent text-brand-gray hover:text-white"
              }`}
            >
              {t.icon}
              {t.label}
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-brand-gray">
                {t.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {error && (
          <div className="mb-4 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> {error}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 text-brand-blue animate-spin" />
          </div>
        ) : tab === "audit" ? (
          /* ---------------- Audit Timeline ---------------- */
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Filter className="w-4 h-4 text-brand-gray" />
              {(["all", "platform", "vertex"] as SourceFilter[]).map((f) => (
                <button
                  key={f}
                  onClick={() => setSourceFilter(f)}
                  className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                    sourceFilter === f
                      ? "border-brand-gold/50 bg-brand-gold/10 text-brand-gold-bright"
                      : "border-white/10 bg-white/5 text-brand-gray hover:text-white"
                  }`}
                >
                  {f === "all" ? "الكل / All" : f === "platform" ? "المنصة / Platform" : "Vertex"}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-brand-navy/60 overflow-hidden">
              {filteredAudit.length === 0 && (
                <p className="text-center text-brand-gray py-16 text-sm">No audit events yet.</p>
              )}
              {filteredAudit.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start gap-3 px-4 py-3 border-b border-white/[0.05] last:border-0 hover:bg-white/[0.02]"
                >
                  <span
                    className={`mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${
                      row.source_app === "vertex"
                        ? "border-violet-400/30 bg-violet-400/10 text-violet-300"
                        : "border-sky-400/30 bg-sky-400/10 text-sky-300"
                    }`}
                  >
                    {row.source_app}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-white font-mono text-sm font-semibold">{row.action}</span>
                      {row.entity_type && (
                        <span className="text-[11px] text-brand-gray font-mono">
                          {row.entity_type}
                          {row.entity_id ? `:${row.entity_id.slice(0, 8)}…` : ""}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-brand-gray mt-0.5 font-mono">
                      {new Date(row.created_at).toLocaleString()} · {timeAgo(row.created_at)}
                      {row.actor_id ? ` · actor ${row.actor_id.slice(0, 8)}…` : " · system"}
                    </p>
                  </div>
                  {(row.before_data || row.after_data) && (
                    <button
                      onClick={() => setDiffRow(row)}
                      className="shrink-0 text-xs px-2.5 py-1 rounded-lg border border-white/10 bg-white/5 text-brand-gray hover:text-white hover:border-white/20 transition-colors"
                    >
                      Diff
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : tab === "errors" ? (
          /* ---------------- Error Radar ---------------- */
          <div className="rounded-2xl border border-white/[0.08] bg-brand-navy/60 overflow-hidden">
            {errorGroups.length === 0 && (
              <p className="text-center text-brand-gray py-16 text-sm flex items-center justify-center gap-2">
                <Activity className="w-4 h-4" /> All clear — no errors reported.
              </p>
            )}
            {errorGroups.map(({ key, count, latest }) => {
              const expanded = expandedError === key;
              return (
                <div key={key} className="border-b border-white/[0.05] last:border-0">
                  <button
                    onClick={() => setExpandedError(expanded ? null : key)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] text-left"
                  >
                    <ChevronDown
                      className={`w-4 h-4 text-brand-gray transition-transform ${expanded ? "rotate-180" : ""}`}
                    />
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${severityStyle[latest.severity] ?? severityStyle.error}`}
                    >
                      {latest.severity}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-white/10 bg-white/5 text-brand-gray shrink-0">
                      ×{count}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm text-white font-mono truncate">
                        {latest.route ?? "—"}
                      </span>
                      <span className="block text-xs text-brand-gray truncate">
                        {latest.error_message ?? "—"}
                      </span>
                    </span>
                    <span className="text-[10px] text-brand-gray font-mono shrink-0">
                      {timeAgo(latest.created_at)}
                    </span>
                  </button>
                  {expanded && (
                    <div className="px-4 pb-4 pl-11 space-y-2">
                      <p className="text-[11px] text-brand-gray font-mono">
                        {latest.source_app} · {new Date(latest.created_at).toLocaleString()}
                        {latest.user_id ? ` · user ${latest.user_id.slice(0, 8)}…` : ""}
                      </p>
                      {latest.stack_trace && (
                        <pre className="text-[11px] leading-relaxed text-slate-300 bg-black/40 border border-white/[0.06] rounded-lg p-3 overflow-auto max-h-72 whitespace-pre-wrap break-all">
                          {latest.stack_trace}
                        </pre>
                      )}
                      {Object.keys(latest.meta ?? {}).length > 0 && (
                        <JsonBlock data={latest.meta} />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* ---------------- Security Alerts ---------------- */
          <div>
            <div className="flex items-center gap-2 mb-4 text-xs text-brand-gray">
              <ShieldAlert className="w-4 h-4 text-brand-gold" />
              Live suspicious-activity feed — spam bursts, rate limits, rejected access, failed RPCs.
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-brand-navy/60 overflow-hidden">
              {securityRows.length === 0 && (
                <p className="text-center text-brand-gray py-16 text-sm">
                  No security events recorded.
                </p>
              )}
              {securityRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-start gap-3 px-4 py-3 border-b border-white/[0.05] last:border-0"
                >
                  <span
                    className={`mt-0.5 text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${eventStyle[row.event_type] ?? "border-white/10 text-brand-gray"}`}
                  >
                    {row.event_type}
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border shrink-0 ${
                      row.source_app === "vertex"
                        ? "border-violet-400/30 bg-violet-400/10 text-violet-300"
                        : "border-sky-400/30 bg-sky-400/10 text-sky-300"
                    }`}
                  >
                    {row.source_app}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-mono">{row.event_type}</p>
                    <p className="text-[11px] text-brand-gray font-mono mt-0.5">
                      {new Date(row.created_at).toLocaleString()} · {timeAgo(row.created_at)}
                      {row.user_id ? ` · user ${row.user_id.slice(0, 8)}…` : " · anonymous"}
                    </p>
                    {Object.keys(row.details ?? {}).length > 0 && (
                      <div className="mt-2">
                        <JsonBlock data={row.details} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {diffRow && <DiffModal row={diffRow} onClose={() => setDiffRow(null)} />}
    </div>
  );
}
