import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { LOCAL_MONITOR_ENABLED, isDeveloperEmail } from "../constants/developer";
import { getCommunityAdminMessages, type CommunityAdminMessageRow } from "../lib/communityApi";
import { Student360Drawer, type StudentDirectoryEntry } from "./Student360Drawer";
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
  MessageSquare,
  MonitorSmartphone,
  Smartphone,
  Tablet,
  Monitor,
  Search,
  Users,
  Globe,
} from "lucide-react";

/**
 * Owner Monitor — dev-only observability page (?tab=owner-monitor).
 * Renders ONLY when ALL of these hold:
 *   1. Vite dev server (import.meta.env.DEV) — stripped in production builds.
 *   2. VITE_ENABLE_LOCAL_MONITOR === 'true' in .env.local.
 *   3. Signed-in user's email matches VITE_OWNER_MONITOR_EMAIL.
 * The owner email is never hardcoded (public repo).
 *
 * Sections (sub-tabs):
 *   - Overview : Health & Status, Live Activity Feed, Student Ambitions
 *   - Chats    : recent community messages across all groups
 *   - Devices  : user_session_telemetry — device/OS/browser per student
 */

type MonitorTab = "overview" | "chats" | "devices";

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

interface TelemetryRow {
  user_id: string;
  session_key: string;
  device_type: string | null;
  os_name: string | null;
  browser_name: string | null;
  screen_resolution: string | null;
  user_agent: string | null;
  created_at: string | null;
  last_seen_at: string | null;
}

interface ProfileInfo {
  username: string | null;
  full_name: string | null;
}

interface UserTelemetry {
  userId: string;
  name: string;
  username: string | null;
  deviceType: string;
  osName: string;
  browserName: string;
  screen: string | null;
  userAgent: string | null;
  deviceCount: number;
  lastSeen: string | null;
  rows: TelemetryRow[];
}

const DEVICE_FINGERPRINT = (r: TelemetryRow) =>
  [r.device_type, r.os_name, r.browser_name, r.screen_resolution].join("|");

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

function timeFull(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString();
}

const KIND_META: Record<ActivityItem["kind"], { icon: typeof CreditCard; label: string; cls: string }> = {
  payment: { icon: CreditCard, label: "Payment", cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20" },
  appeal: { icon: Flag, label: "Appeal", cls: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20" },
  ticket: { icon: LifeBuoy, label: "Ticket", cls: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/20" },
  ambition: { icon: Sparkles, label: "Ambition", cls: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10 border-violet-200 dark:border-violet-500/20" },
};

const card = "rounded-2xl border border-slate-100 dark:border-white/10 bg-white dark:bg-[#131c2e] shadow-sm dark:shadow-none";

const pillBtn = (active: boolean) =>
  `px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
    active
      ? "bg-emerald-600 text-white shadow-sm"
      : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
  }`;

function deviceIcon(type: string | null) {
  if (type === "Mobile") return Smartphone;
  if (type === "Tablet") return Tablet;
  return Monitor;
}

export function OwnerMonitorPage() {
  const { user } = useAuth();
  const allowed = LOCAL_MONITOR_ENABLED && isDeveloperEmail(user?.email);

  const [tab, setTab] = useState<MonitorTab>("overview");
  const [loading, setLoading] = useState(false);
  const [loadedTabs, setLoadedTabs] = useState<Set<MonitorTab>>(new Set());

  // ── Overview state ──
  const [ambitions, setAmbitions] = useState<AmbitionRow[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [health, setHealth] = useState<HealthState>({
    supabase: "unknown",
    pendingPayments: 0,
    pendingAppeals: 0,
    openTickets: 0,
  });
  const [names, setNames] = useState<Map<string, string>>(new Map());
  const [profiles, setProfiles] = useState<Map<string, ProfileInfo>>(new Map());
  const [directory, setDirectory] = useState<Map<string, StudentDirectoryEntry>>(new Map());
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);
  const [chatUserFilter, setChatUserFilter] = useState<string | null>(null);

  // ── Chats state ──
  const [chats, setChats] = useState<CommunityAdminMessageRow[]>([]);
  const [chatsError, setChatsError] = useState(false);

  // ── Devices state ──
  const [telemetry, setTelemetry] = useState<TelemetryRow[]>([]);
  const [telemetryLoaded, setTelemetryLoaded] = useState(false);
  const [telemetryError, setTelemetryError] = useState(false);
  const [search, setSearch] = useState("");
  const [multiOnly, setMultiOnly] = useState(false);

  const markLoaded = useCallback((t: MonitorTab) => {
    setLoadedTabs((prev) => (prev.has(t) ? prev : new Set(prev).add(t)));
  }, []);

  // ── Overview loader (Health + Activity + Ambitions) ──
  const loadOverview = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    const [ambRes, payRes, appRes, tktRes, usersRes, profRes] = await Promise.allSettled([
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
      supabase.from("profiles").select("id, username, full_name"),
    ]);

    const ok = [ambRes, payRes, appRes, tktRes].every(
      (r) => r.status === "fulfilled" && !r.value.error
    );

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

    const map = new Map<string, string>();
    const dirMap = new Map<string, StudentDirectoryEntry>();
    if (usersRes.status === "fulfilled" && !usersRes.value.error) {
      for (const u of (usersRes.value.data ?? []) as { user_id: string; email: string | null; first_name: string | null; last_name: string | null; user_role?: string | null; role?: string | null; last_sign_in_at?: string | null; created_at?: string | null; registered_at?: string | null }[]) {
        map.set(u.user_id, [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email || "—");
        dirMap.set(u.user_id, {
          name: [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email || "—",
          email: u.email ?? null,
          role: u.user_role ?? u.role ?? null,
          last_sign_in_at: u.last_sign_in_at ?? null,
          created_at: u.registered_at ?? u.created_at ?? null,
        });
      }
    }
    setNames(map);
    setDirectory(dirMap);

    const pmap = new Map<string, ProfileInfo>();
    if (profRes.status === "fulfilled" && !profRes.value.error) {
      for (const p of (profRes.value.data ?? []) as { id: string; username: string | null; full_name: string | null }[]) {
        pmap.set(p.id, { username: p.username, full_name: p.full_name });
      }
    }
    setProfiles(pmap);

    markLoaded("overview");
    setLoading(false);
  }, [allowed, markLoaded]);

  // ── Chats loader ──
  const loadChats = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setChatsError(false);
    try {
      const rows = await getCommunityAdminMessages(null, 40);
      setChats(rows);
    } catch {
      setChatsError(true);
    } finally {
      markLoaded("chats");
      setLoading(false);
    }
  }, [allowed, markLoaded]);

  // ── Devices loader ──
  const loadTelemetry = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    setTelemetryError(false);
    const { data, error } = await supabase
      .from("user_session_telemetry")
      .select("user_id, session_key, device_type, os_name, browser_name, screen_resolution, user_agent, created_at, last_seen_at")
      .order("last_seen_at", { ascending: false })
      .limit(2000);
    if (error) {
      setTelemetryError(true);
      setTelemetry([]);
    } else {
      setTelemetry((data ?? []) as TelemetryRow[]);
    }
    setTelemetryLoaded(true);
    markLoaded("devices");
    setLoading(false);
  }, [allowed, markLoaded]);

  const refresh = useCallback(() => {
    if (tab === "overview") void loadOverview();
    else if (tab === "chats") void loadChats();
    else void loadTelemetry();
  }, [tab, loadOverview, loadChats, loadTelemetry]);

  // Load overview on mount; load other tabs lazily on first visit.
  useEffect(() => {
    if (allowed) void loadOverview();
  }, [allowed, loadOverview]);

  useEffect(() => {
    if (!allowed || loadedTabs.has(tab)) return;
    if (tab === "chats") void loadChats();
    else if (tab === "devices") void loadTelemetry();
  }, [allowed, tab, loadedTabs, loadChats, loadTelemetry]);

  // ── Telemetry aggregation ──
  const userTelemetry = useMemo<UserTelemetry[]>(() => {
    const byUser = new Map<string, TelemetryRow[]>();
    for (const r of telemetry) {
      const list = byUser.get(r.user_id) ?? [];
      list.push(r);
      byUser.set(r.user_id, list);
    }
    const out: UserTelemetry[] = [];
    for (const [userId, rows] of byUser) {
      const sorted = [...rows].sort(
        (a, b) => new Date(b.last_seen_at ?? 0).getTime() - new Date(a.last_seen_at ?? 0).getTime()
      );
      const latest = sorted[0];
      const profile = profiles.get(userId);
      const name =
        profile?.full_name ||
        names.get(userId) ||
        (profile?.username ? `@${profile.username}` : null) ||
        "Unknown";
      out.push({
        userId,
        name,
        username: profile?.username ?? null,
        deviceType: latest.device_type ?? "—",
        osName: latest.os_name ?? "—",
        browserName: latest.browser_name ?? "—",
        screen: latest.screen_resolution,
        userAgent: latest.user_agent,
        deviceCount: new Set(sorted.map(DEVICE_FINGERPRINT)).size,
        lastSeen: latest.last_seen_at,
        rows: sorted,
      });
    }
    return out.sort((a, b) => new Date(b.lastSeen ?? 0).getTime() - new Date(a.lastSeen ?? 0).getTime());
  }, [telemetry, names, profiles]);

  const telemetrySummary = useMemo(() => {
    const deviceCounts = { Mobile: 0, Tablet: 0, Desktop: 0, Other: 0 };
    const osCounts = new Map<string, number>();
    for (const u of userTelemetry) {
      const dt = u.deviceType === "Mobile" || u.deviceType === "Tablet" || u.deviceType === "Desktop" ? u.deviceType : "Other";
      deviceCounts[dt] += 1;
      const os = u.osName || "Other";
      osCounts.set(os, (osCounts.get(os) ?? 0) + 1);
    }
    const total = userTelemetry.length || 1;
    const topOs = [...osCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const multiDevice = userTelemetry.filter((u) => u.deviceCount > 1).length;
    return { deviceCounts, total: userTelemetry.length, topOs, multiDevice, pct: (n: number) => Math.round((n / total) * 100) };
  }, [userTelemetry]);

  const filteredTelemetry = useMemo(() => {
    const q = search.trim().toLowerCase();
    return userTelemetry.filter((u) => {
      if (multiOnly && u.deviceCount <= 1) return false;
      if (!q) return true;
      return [u.name, u.username ?? "", u.deviceType, u.osName, u.browserName, u.screen ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [userTelemetry, search, multiOnly]);

  const visibleChats = useMemo(
    () => (chatUserFilter ? chats.filter((m) => m.sender_id === chatUserFilter) : chats),
    [chats, chatUserFilter]
  );

  const openStudent = useCallback((userId: string) => setDrawerUserId(userId), []);
  const closeDrawer = useCallback(() => setDrawerUserId(null), []);

  const viewChatsFor = useCallback(
    (userId: string) => {
      setChatUserFilter(userId);
      setDrawerUserId(null);
      setTab("chats");
      if (!loadedTabs.has("chats")) void loadChats();
    },
    [loadedTabs, loadChats]
  );

  if (!allowed) return null;

  const tabLoading = loading && !loadedTabs.has(tab);

  return (
    <div className="space-y-5" dir="ltr">
      {/* Header */}
      <div className={`${card} px-5 py-4 flex items-center justify-between gap-3 flex-wrap`}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Radar className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Owner Monitor</h2>
              <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                LOCAL ONLY
              </span>
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500">Private observability — never visible in production</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Sub-tabs */}
          <div className="flex gap-1 bg-slate-100 dark:bg-white/[0.05] rounded-xl p-1">
            <button className={pillBtn(tab === "overview")} onClick={() => setTab("overview")}>
              Overview
            </button>
            <button className={pillBtn(tab === "chats")} onClick={() => setTab("chats")}>
              Chats Monitor
            </button>
            <button className={pillBtn(tab === "devices")} onClick={() => setTab("devices")}>
              Device Telemetry
            </button>
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Refresh
          </button>
        </div>
      </div>

      {tabLoading && (
        <div className={`${card} p-8 flex items-center justify-center gap-2 text-sm text-slate-400 dark:text-slate-500`}>
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      )}

      {/* ══════════ OVERVIEW ══════════ */}
      {!tabLoading && tab === "overview" && (
        <section className={card}>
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
                {activity.length === 0 && (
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
                {ambitions.length === 0 && (
                  <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">No ambitions written yet</p>
                )}
                {ambitions.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => openStudent(a.user_id)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2 cursor-pointer hover:border-emerald-300 dark:hover:border-emerald-500/30 transition-colors"
                    title="Open student 360"
                  >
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
      )}

      {/* ══════════ CHATS MONITOR ══════════ */}
      {!tabLoading && tab === "chats" && (
        <section className={card}>
          <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-white/10 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Chats Monitor</h3>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Latest community messages across all groups
                {chatUserFilter && (
                  <button
                    onClick={() => setChatUserFilter(null)}
                    className="ms-2 text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    · filtered to one student ✕
                  </button>
                )}
              </p>
            </div>
          </div>
          <div className="p-5">
            {chatsError ? (
              <p className="text-xs text-rose-500 dark:text-rose-400 py-6 text-center">Failed to load chats — check permissions</p>
            ) : visibleChats.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 py-6 text-center">No messages found</p>
            ) : (
              <div className="space-y-2 max-h-[32rem] overflow-y-auto pe-1">
                {visibleChats.map((m) => (
                  <div
                    key={m.id}
                    onClick={() => openStudent(m.sender_id)}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2.5 cursor-pointer hover:border-emerald-300 dark:hover:border-emerald-500/30 transition-colors"
                    title="Open student 360"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {m.sender_display_name || m.sender_username || "Unknown"}
                        </span>
                        {m.sender_username && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">@{m.sender_username}</span>
                        )}
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400">
                          {m.group_name_en || m.group_slug}
                        </span>
                        {m.is_deleted && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                            deleted
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 break-words line-clamp-3">
                        {m.is_deleted ? <span className="italic">[deleted message]</span> : (m.content || `[${m.message_type}]`)}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500 pt-0.5" title={timeFull(m.created_at)}>
                      {timeAgo(m.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ══════════ DEVICE & SESSION TELEMETRY ══════════ */}
      {!tabLoading && tab === "devices" && (
        <div className="space-y-5">
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`${card} p-4`}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                <Users className="w-3.5 h-3.5" /> Students tracked
              </div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{telemetrySummary.total}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{telemetrySummary.multiDevice} with multiple devices</div>
            </div>
            <div className={`${card} p-4`}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                <Smartphone className="w-3.5 h-3.5" /> Mobile
              </div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{telemetrySummary.pct(telemetrySummary.deviceCounts.Mobile)}%</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{telemetrySummary.deviceCounts.Mobile} students</div>
            </div>
            <div className={`${card} p-4`}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                <Monitor className="w-3.5 h-3.5" /> Desktop
              </div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{telemetrySummary.pct(telemetrySummary.deviceCounts.Desktop)}%</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{telemetrySummary.deviceCounts.Desktop} students</div>
            </div>
            <div className={`${card} p-4`}>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                <Globe className="w-3.5 h-3.5" /> Top OS
              </div>
              <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{telemetrySummary.topOs?.[0] ?? "—"}</div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                {telemetrySummary.topOs ? `${telemetrySummary.topOs[1]} students` : "No data yet"}
              </div>
            </div>
          </div>

          {/* Table */}
          <section className={card}>
            <div className="px-5 pt-5 pb-4 border-b border-slate-100 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-3 flex-1">
                <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <MonitorSmartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Device &amp; Session Telemetry</h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {filteredTelemetry.length} of {userTelemetry.length} students · one row per account (latest session)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute start-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, @username, OS, browser…"
                    className="ps-8 pe-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 w-56"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={multiOnly}
                    onChange={(e) => setMultiOnly(e.target.checked)}
                    className="rounded border-slate-300 dark:border-white/20 accent-emerald-600"
                  />
                  Multi-device only
                </label>
              </div>
            </div>

            <div className="p-5">
              {telemetryError ? (
                <p className="text-xs text-rose-500 dark:text-rose-400 py-6 text-center">
                  Failed to load telemetry — the user_session_telemetry migration may not be applied yet.
                </p>
              ) : filteredTelemetry.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500 py-6 text-center">
                  {telemetryLoaded ? "No telemetry recorded yet — students appear after their first session." : "Loading…"}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-white/10">
                        <th className="text-start py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">Student</th>
                        <th className="text-start py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">Device</th>
                        <th className="text-start py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">OS</th>
                        <th className="text-start py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">Browser</th>
                        <th className="text-center py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">Devices</th>
                        <th className="text-start py-2.5 px-2 text-slate-500 dark:text-slate-400 font-medium">Last seen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                      {filteredTelemetry.map((u) => {
                        const Icon = deviceIcon(u.deviceType);
                        return (
                          <tr
                            key={u.userId}
                            onClick={() => openStudent(u.userId)}
                            className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors cursor-pointer"
                            title="Open student 360"
                          >
                            <td className="py-2.5 px-2">
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 truncate hover:underline">{u.name}</p>
                                {u.username && (
                                  <p className="text-[10px] text-slate-400 dark:text-slate-500">@{u.username}</p>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2">
                              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                                <Icon className="w-3.5 h-3.5 text-slate-400" />
                                {u.deviceType}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-xs text-slate-600 dark:text-slate-300">{u.osName}</td>
                            <td className="py-2.5 px-2">
                              <span className="text-xs text-slate-600 dark:text-slate-300" title={u.userAgent ?? undefined}>
                                {u.browserName}
                              </span>
                              {u.screen && (
                                <span className="block text-[10px] text-slate-400 dark:text-slate-500">{u.screen}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                u.deviceCount > 1
                                  ? "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-500/30"
                                  : "bg-slate-50 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10"
                              }`}>
                                {u.deviceCount}
                              </span>
                            </td>
                            <td className="py-2.5 px-2">
                              <span className="text-xs text-slate-500 dark:text-slate-400" title={timeFull(u.lastSeen)}>
                                {timeAgo(u.lastSeen)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Student 360 drawer */}
      <Student360Drawer
        userId={drawerUserId}
        directory={directory}
        onClose={closeDrawer}
        onViewChats={viewChatsFor}
      />
    </div>
  );
}

export default OwnerMonitorPage;
