import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { isDeveloperEmail } from "../constants/developer";
import {
  Radar,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  CreditCard,
  Flag,
  LifeBuoy,
  Sparkles,
  Loader2,
} from "lucide-react";

/**
 * Local Owner Monitor — dev-only observability panel.
 * Renders ONLY when ALL of these hold:
 *   1. Vite dev server (import.meta.env.DEV) — stripped in production builds.
 *   2. VITE_ENABLE_LOCAL_MONITOR === 'true' in .env.local.
 *   3. Signed-in user's email matches VITE_OWNER_MONITOR_EMAIL.
 * The owner email is never hardcoded (public repo).
 */

const MONITOR_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_LOCAL_MONITOR === "true";

interface AmbitionRow {
  id: string;
  user_id: string;
  dream_title: string | null;
  is_private: boolean | null;
  updated_at: string | null;
}

interface ActivityItem {
  id: string;
  kind: "payment" | "appeal" | "ticket" | "ambition";
  label: string;
  status: string | null;
  at: string | null;
}

interface HealthState {
  supabase: "ok" | "error" | "unknown";
  pendingPayments: number;
  pendingAppeals: number;
  openTickets: number;
}

function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return "just now";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const KIND_META: Record<ActivityItem["kind"], { icon: typeof CreditCard; label: string; cls: string }> = {
  payment: { icon: CreditCard, label: "Payment", cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20" },
  appeal: { icon: Flag, label: "Appeal", cls: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20" },
  ticket: { icon: LifeBuoy, label: "Ticket", cls: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20" },
  ambition: { icon: Sparkles, label: "Ambition", cls: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10 border-violet-200 dark:border-violet-500/20" },
};

export function LocalOwnerMonitor() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [ambitions, setAmbitions] = useState<AmbitionRow[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [health, setHealth] = useState<HealthState>({
    supabase: "unknown",
    pendingPayments: 0,
    pendingAppeals: 0,
    openTickets: 0,
  });
  const [names, setNames] = useState<Map<string, string>>(new Map());

  const allowed = MONITOR_ENABLED && isDeveloperEmail(user?.email);

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [ambRes, payRes, appRes, tktRes, usersRes] = await Promise.allSettled([
      supabase
        .from("student_ambitions")
        .select("id, user_id, dream_title, is_private, updated_at")
        .order("updated_at", { ascending: false })
        .limit(8),
      supabase
        .from("payment_requests")
        .select("id, status, created_at, courses(title)")
        .order("created_at", { ascending: false })
        .limit(6),
      supabase
        .from("appeals")
        .select("id, status, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
      supabase
        .from("support_tickets")
        .select("id, status, subject, created_at")
        .order("created_at", { ascending: false })
        .limit(6),
      supabase.rpc("admin_all_users").select("user_id,email,first_name,last_name"),
    ]);

    const ok = [ambRes, payRes, appRes, tktRes].every(
      (r) => r.status === "fulfilled" && !r.value.error
    );
    setHealth((h) => ({ ...h, supabase: ok ? "ok" : "error" }));

    if (ambRes.status === "fulfilled" && !ambRes.value.error) {
      setAmbitions((ambRes.value.data ?? []) as AmbitionRow[]);
    } else {
      setAmbitions([]);
    }

    const items: ActivityItem[] = [];
    if (payRes.status === "fulfilled" && !payRes.value.error) {
      for (const r of payRes.value.data ?? []) {
        const course = (r as { courses?: { title?: string } | { title?: string }[] }).courses;
        const title = Array.isArray(course) ? course[0]?.title : course?.title;
        items.push({
          id: `pay-${r.id}`, kind: "payment",
          label: title ? `Payment · ${title}` : "Payment request",
          status: r.status, at: r.created_at,
        });
      }
    }
    if (appRes.status === "fulfilled" && !appRes.value.error) {
      for (const r of appRes.value.data ?? []) {
        items.push({
          id: `app-${r.id}`, kind: "appeal",
          label: `Appeal · ${(r.reason ?? "").slice(0, 60)}`,
          status: r.status, at: r.created_at,
        });
      }
    }
    if (tktRes.status === "fulfilled" && !tktRes.value.error) {
      for (const r of tktRes.value.data ?? []) {
        items.push({
          id: `tkt-${r.id}`, kind: "ticket",
          label: `Ticket · ${(r.subject ?? "").slice(0, 60)}`,
          status: r.status, at: r.created_at,
        });
      }
    }
    items.sort((x, y) => new Date(y.at ?? 0).getTime() - new Date(x.at ?? 0).getTime());
    setActivity(items.slice(0, 12));

    const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
      const r = await q;
      return r.error ? 0 : (r.count ?? 0);
    };
    const [pp, pa, ot] = await Promise.all([
      count(supabase.from("payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending")),
      count(supabase.from("appeals").select("id", { count: "exact", head: true }).eq("status", "pending")),
      count(supabase.from("support_tickets").select("id", { count: "exact", head: true }).eq("status", "open")),
    ]);
    setHealth({ supabase: ok ? "ok" : "error", pendingPayments: pp, pendingAppeals: pa, openTickets: ot });

    if (usersRes.status === "fulfilled" && !usersRes.value.error) {
      const map = new Map<string, string>();
      for (const u of (usersRes.value.data ?? []) as { user_id: string; email: string | null; first_name: string | null; last_name: string | null }[]) {
        map.set(u.user_id, [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email || "—");
      }
      setNames(map);
    }
    setLoaded(true);
    setLoading(false);
  }, [allowed]);

  useEffect(() => {
    if (allowed) void load();
  }, [allowed, load]);

  if (!allowed) return null;

  const card = "rounded-2xl border border-slate-100 dark:border-white/10 bg-white dark:bg-[#131c2e] shadow-sm dark:shadow-none";

  return (
    <section className={card}>
      <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Local Owner Monitor</h2>
              <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                LOCAL ONLY
              </span>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500">Private observability feed — never visible in production</p>
          </div>
        </div>
        <button
          onClick={() => void load()}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0 divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-white/10">
        {/* Health */}
        <div className="p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
            {health.supabase === "ok" ? <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> : <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />}
            Health &amp; Status
          </h3>
          <div className="flex items-center gap-2 text-sm">
            <span className={`w-2 h-2 rounded-full ${health.supabase === "ok" ? "bg-emerald-500" : health.supabase === "error" ? "bg-rose-500" : "bg-slate-300 dark:bg-slate-600"}`} />
            <span className="text-slate-700 dark:text-slate-200 font-medium">
              Supabase: {health.supabase === "ok" ? "Connected" : health.supabase === "error" ? "Error" : "Checking…"}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Pending payments", v: health.pendingPayments },
              { label: "Pending appeals", v: health.pendingAppeals },
              { label: "Open tickets", v: health.openTickets },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/5 px-2 py-2.5">
                <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{s.v}</div>
                <div className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Live activity */}
        <div className="p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">Live Activity Feed</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pe-1">
            {!loaded && loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400 py-4 justify-center"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…</div>
            )}
            {loaded && activity.length === 0 && (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">No recent activity</p>
            )}
            {activity.map((a) => {
              const meta = KIND_META[a.kind];
              const Icon = meta.icon;
              return (
                <div key={a.id} className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2">
                  <span className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center ${meta.cls}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{a.label}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">{meta.label}{a.status ? ` · ${a.status}` : ""} · {timeAgo(a.at)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Student ambitions */}
        <div className="p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">Student Ambitions</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto pe-1">
            {loaded && ambitions.length === 0 && (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">No ambitions written yet</p>
            )}
            {ambitions.map((a) => (
              <div key={a.id} className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2">
                <span className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center ${a.is_private
                  ? "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10 border-violet-200 dark:border-violet-500/20"
                  : "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20"}`}>
                  {a.is_private ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{a.dream_title || "Untitled dream"}</p>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                    {names.get(a.user_id) ?? "Student"} · {timeAgo(a.updated_at)}
                  </p>
                </div>
                <span className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${a.is_private
                  ? "text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10"
                  : "text-sky-600 dark:text-sky-300 border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10"}`}>
                  {a.is_private ? "Private" : "Public"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
