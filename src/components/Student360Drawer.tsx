import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { getCommunityAdminMessages, type CommunityAdminMessageRow } from "../lib/communityApi";
import {
  X,
  RefreshCw,
  Loader2,
  User,
  MonitorSmartphone,
  Smartphone,
  Tablet,
  Monitor,
  Sparkles,
  Target,
  Heart,
  Quote,
  Trophy,
  AlertTriangle,
  MessageSquare,
  Eye,
  EyeOff,
  CalendarDays,
  Clock,
  Ban,
} from "lucide-react";

/**
 * Student 360 Drawer — lazy-loaded per-student overview opened from the
 * local Owner Monitor (?tab=owner-monitor). Every query is fire-and-
 * forget tolerant: a denied/failed source just renders an empty state.
 */

export interface StudentDirectoryEntry {
  name: string;
  email: string | null;
  role: string | null;
  last_sign_in_at: string | null;
  created_at: string | null;
}

interface Props {
  userId: string | null;
  directory?: Map<string, StudentDirectoryEntry>;
  onClose: () => void;
  onViewChats?: (userId: string) => void;
}

interface ProfileData {
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  academic_level: string | null;
  academic_system: string | null;
  website: string | null;
  created_at: string | null;
  points: number | null;
  streak_days: number | null;
}

interface StudentProfileData {
  first_name: string | null;
  last_name: string | null;
  academic_level: string | null;
  secondary_level: string | null;
  student_phone: string | null;
  parent_phone: string | null;
}

interface ActivationData {
  account_status: string | null;
  student_phone: string | null;
  parent_phone: string | null;
  activated_at: string | null;
}

interface AmbitionData {
  dream_title: string | null;
  target_score_or_goal: string | null;
  why_i_started: string | null;
  favorite_things: string[] | null;
  motivation_quote: string | null;
  is_private: boolean | null;
  updated_at: string | null;
}

interface TelemetryItem {
  id: string;
  device_type: string | null;
  os_name: string | null;
  browser_name: string | null;
  screen_resolution: string | null;
  user_agent: string | null;
  created_at: string | null;
  last_seen_at: string | null;
}

interface AttemptItem {
  id: string;
  score: number | null;
  total_questions: number | null;
  percentage_score: number | null;
  cheat_violations: number | null;
  finished_at: string | null;
  quiz_title: string | null;
}

interface BanItem {
  id: string;
  ban_type: string | null;
  ban_reason: string | null;
  banned_at: string | null;
  ban_expires_at: string | null;
  is_active: boolean | null;
  violation_count: number | null;
}

function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0 || isNaN(diff)) return "—";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

function deviceIcon(type: string | null) {
  if (type === "Mobile") return Smartphone;
  if (type === "Tablet") return Tablet;
  return Monitor;
}

const sectionTitle = "text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1.5";
const chip = "text-[10px] font-semibold px-2 py-0.5 rounded-full border";

export function Student360Drawer({ userId, directory, onClose, onViewChats }: Props) {
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfileData | null>(null);
  const [activation, setActivation] = useState<ActivationData | null>(null);
  const [ambition, setAmbition] = useState<AmbitionData | null>(null);
  const [devices, setDevices] = useState<TelemetryItem[]>([]);
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [attemptsCount, setAttemptsCount] = useState(0);
  const [attemptsError, setAttemptsError] = useState(false);
  const [bans, setBans] = useState<BanItem[]>([]);
  const [chats, setChats] = useState<CommunityAdminMessageRow[]>([]);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setLoaded(false);

    const [profRes, spRes, actRes, ambRes, telRes, attRes, banRes, chatRes] = await Promise.allSettled([
      supabase
        .from("profiles")
        .select("username, full_name, avatar_url, email, academic_level, academic_system, website, created_at, points, streak_days")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("student_profiles")
        .select("first_name, last_name, academic_level, secondary_level, student_phone, parent_phone")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("student_activation_profiles")
        .select("account_status, student_phone, parent_phone, activated_at")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("student_ambitions")
        .select("dream_title, target_score_or_goal, why_i_started, favorite_things, motivation_quote, is_private, updated_at")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("user_session_telemetry")
        .select("id, device_type, os_name, browser_name, screen_resolution, user_agent, created_at, last_seen_at")
        .eq("user_id", userId)
        .order("last_seen_at", { ascending: false })
        .limit(20),
      supabase
        .from("quiz_attempts")
        .select("id, score, total_questions, percentage_score, cheat_violations, finished_at, quizzes(title)", { count: "exact" })
        .eq("user_id", userId)
        .order("finished_at", { ascending: false, nullsFirst: false })
        .limit(8),
      supabase
        .from("student_bans")
        .select("id, ban_type, ban_reason, banned_at, ban_expires_at, is_active, violation_count")
        .eq("student_id", userId)
        .order("banned_at", { ascending: false })
        .limit(5),
      getCommunityAdminMessages(null, 150),
    ]);

    if (profRes.status === "fulfilled" && !profRes.value.error) setProfile((profRes.value.data as ProfileData | null) ?? null);
    if (spRes.status === "fulfilled" && !spRes.value.error) setStudentProfile((spRes.value.data as StudentProfileData | null) ?? null);
    if (actRes.status === "fulfilled" && !actRes.value.error) setActivation((actRes.value.data as ActivationData | null) ?? null);
    if (ambRes.status === "fulfilled" && !ambRes.value.error) setAmbition((ambRes.value.data as AmbitionData | null) ?? null);
    if (telRes.status === "fulfilled" && !telRes.value.error) setDevices((telRes.value.data ?? []) as TelemetryItem[]);
    if (banRes.status === "fulfilled" && !banRes.value.error) setBans((banRes.value.data ?? []) as BanItem[]);

    if (attRes.status === "fulfilled" && !attRes.value.error) {
      setAttemptsError(false);
      setAttemptsCount(attRes.value.count ?? 0);
      const rows = (attRes.value.data ?? []) as Array<Record<string, unknown>>;
      setAttempts(
        rows.map((r) => {
          const quiz = r.quizzes as { title?: string } | { title?: string }[] | null;
          const title = Array.isArray(quiz) ? quiz[0]?.title : quiz?.title;
          return {
            id: String(r.id),
            score: r.score != null ? Number(r.score) : null,
            total_questions: r.total_questions != null ? Number(r.total_questions) : null,
            percentage_score: r.percentage_score != null ? Number(r.percentage_score) : null,
            cheat_violations: r.cheat_violations != null ? Number(r.cheat_violations) : null,
            finished_at: r.finished_at != null ? String(r.finished_at) : null,
            quiz_title: title ?? null,
          };
        })
      );
    } else {
      setAttemptsError(true);
      setAttempts([]);
      setAttemptsCount(0);
    }

    if (chatRes.status === "fulfilled") {
      setChats(chatRes.value.filter((m) => m.sender_id === userId).slice(0, 8));
    } else {
      setChats([]);
    }

    setLoaded(true);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (userId) void load();
  }, [userId, load]);

  // Esc to close
  useEffect(() => {
    if (!userId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [userId, onClose]);

  if (!userId) return null;

  const dirEntry = directory?.get(userId);
  const displayName =
    profile?.full_name ||
    [studentProfile?.first_name, studentProfile?.last_name].filter(Boolean).join(" ") ||
    dirEntry?.name ||
    "Student";
  const username = profile?.username ?? null;
  const email = profile?.email ?? dirEntry?.email ?? null;
  const avatarUrl = profile?.avatar_url ?? null;
  const phone = activation?.student_phone ?? studentProfile?.student_phone ?? null;
  const parentPhone = activation?.parent_phone ?? studentProfile?.parent_phone ?? null;
  const memberSince = profile?.created_at ?? dirEntry?.created_at ?? null;
  const lastSignIn = dirEntry?.last_sign_in_at ?? null;
  const academic = studentProfile?.academic_level || profile?.academic_level || null;
  const academicSystem = studentProfile?.secondary_level || profile?.academic_system || null;
  const status = activation?.account_status ?? null;
  const activeBan = bans.find((b) => b.is_active);

  const deviceFingerprints = new Set(
    devices.map((d) => [d.device_type, d.os_name, d.browser_name, d.screen_resolution].join("|"))
  );
  const multiDevice = deviceFingerprints.size > 1;

  const pctValues = attempts.map((a) => a.percentage_score).filter((v): v is number => v != null);
  const avgPct = pctValues.length ? Math.round(pctValues.reduce((s, v) => s + v, 0) / pctValues.length) : null;
  const totalViolations = attempts.reduce((s, a) => s + (a.cheat_violations ?? 0), 0);

  const statusBadge = (() => {
    if (!status) return { label: "Unknown", cls: "text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.06] border-slate-200 dark:border-white/10" };
    if (status === "active") return { label: "Active", cls: "text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30" };
    if (status === "pending") return { label: "Pending", cls: "text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30" };
    if (status === "suspended") return { label: "Suspended", cls: "text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30" };
    return { label: status, cls: "text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-white/[0.06] border-slate-200 dark:border-white/10" };
  })();

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} />

      {/* Panel */}
      <aside className="absolute inset-y-0 end-0 w-full max-w-md bg-white dark:bg-[#0d1424] border-s border-slate-200 dark:border-white/10 shadow-2xl flex flex-col animate-[slideIn_0.25s_ease-out]">
        <style>{`@keyframes slideIn { from { transform: translateX(40px); opacity: 0 } to { transform: translateX(0); opacity: 1 } }`}</style>

        {/* Header */}
        <div className="flex items-start gap-3 p-5 border-b border-slate-100 dark:border-white/10 shrink-0">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-center overflow-hidden shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <User className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 truncate">{displayName}</h3>
              {username && <span className="text-xs text-slate-400 dark:text-slate-500">@{username}</span>}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">{email || userId}</p>
            <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.cls}`}>{statusBadge.label}</span>
              {multiDevice && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30">
                  {deviceFingerprints.size} devices
                </span>
              )}
              {activeBan && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 inline-flex items-center gap-1">
                  <Ban className="w-2.5 h-2.5" /> Banned
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => void load()}
              disabled={loading}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors disabled:opacity-50"
              title="Refresh"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loading && !loaded ? (
            <div className="space-y-4 animate-pulse">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <div className="h-3 w-24 bg-slate-200 dark:bg-white/[0.08] rounded" />
                  <div className="h-16 bg-slate-100 dark:bg-white/[0.04] rounded-xl" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* ── Profile ── */}
              <section className="space-y-2.5">
                <h4 className={sectionTitle}><User className="w-3.5 h-3.5" /> Profile</h4>
                <div className="rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] divide-y divide-slate-100 dark:divide-white/5">
                  {[
                    ["Academic level", academic],
                    ["System / stage", academicSystem],
                    ["Phone", phone],
                    ["Parent phone", parentPhone],
                    ["Member since", fmtDate(memberSince)],
                    ["Last sign-in", `${fmtDate(lastSignIn)} (${timeAgo(lastSignIn)})`],
                    ["XP / streak", profile ? `${profile.points ?? 0} XP · ${profile.streak_days ?? 0}d` : null],
                  ].filter(([, v]) => v).map(([k, v]) => (
                    <div key={k as string} className="flex items-center justify-between px-3 py-2 text-xs">
                      <span className="text-slate-400 dark:text-slate-500">{k}</span>
                      <span className="text-slate-700 dark:text-slate-200 font-medium text-end truncate max-w-[60%]">{v}</span>
                    </div>
                  ))}
                  {!profile && !studentProfile && !activation && (
                    <p className="px-3 py-3 text-[11px] text-slate-400 dark:text-slate-500">No profile data found</p>
                  )}
                </div>
              </section>

              {/* ── Devices & Telemetry ── */}
              <section className="space-y-2.5">
                <h4 className={sectionTitle}>
                  <MonitorSmartphone className="w-3.5 h-3.5" /> Devices &amp; Telemetry
                  {multiDevice && (
                    <span className="text-amber-500 dark:text-amber-400 normal-case font-semibold">· shared account?</span>
                  )}
                </h4>
                {devices.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-3 py-3 text-center">
                    No device sessions recorded yet
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {devices.map((d) => {
                      const Icon = deviceIcon(d.device_type);
                      return (
                        <div key={d.id} className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2">
                          <span className="shrink-0 w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 flex items-center justify-center">
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                              {d.device_type ?? "—"} · {d.os_name ?? "—"} · {d.browser_name ?? "—"}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                              {d.screen_resolution ?? ""} · seen {timeAgo(d.last_seen_at)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ── Ambitions ── */}
              <section className="space-y-2.5">
                <h4 className={sectionTitle}>
                  <Sparkles className="w-3.5 h-3.5" /> My Ambitions
                  {ambition && (
                    <span className={`${chip} ${ambition.is_private
                      ? "text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-500/30 bg-violet-50 dark:bg-violet-500/10"
                      : "text-sky-600 dark:text-sky-300 border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10"}`}>
                      {ambition.is_private ? <EyeOff className="w-2.5 h-2.5 inline -mt-0.5" /> : <Eye className="w-2.5 h-2.5 inline -mt-0.5" />} {ambition.is_private ? "Private" : "Public"}
                    </span>
                  )}
                </h4>
                {!ambition ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-3 py-3 text-center">
                    No ambitions written yet
                  </p>
                ) : (
                  <div className="rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] p-3.5 space-y-2.5">
                    {ambition.dream_title && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-0.5">Big dream</p>
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{ambition.dream_title}</p>
                      </div>
                    )}
                    {ambition.target_score_or_goal && (
                      <div className="flex items-start gap-2">
                        <Target className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Near goal</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">{ambition.target_score_or_goal}</p>
                        </div>
                      </div>
                    )}
                    {ambition.why_i_started && (
                      <div className="flex items-start gap-2">
                        <Heart className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Why I started</p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">{ambition.why_i_started}</p>
                        </div>
                      </div>
                    )}
                    {(ambition.favorite_things?.length ?? 0) > 0 && (
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">Favorite things</p>
                        <div className="flex flex-wrap gap-1">
                          {ambition.favorite_things!.map((t, i) => (
                            <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300">{t}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {ambition.motivation_quote && (
                      <div className="flex items-start gap-2 rounded-lg bg-amber-50/60 dark:bg-amber-500/[0.06] border border-amber-100 dark:border-amber-500/15 px-2.5 py-2">
                        <Quote className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <p className="text-xs italic text-slate-600 dark:text-slate-300">{ambition.motivation_quote}</p>
                      </div>
                    )}
                    {ambition.updated_at && (
                      <p className="text-[10px] text-slate-400 dark:text-slate-500">Updated {timeAgo(ambition.updated_at)}</p>
                    )}
                  </div>
                )}
              </section>

              {/* ── Activity & Quizzes ── */}
              <section className="space-y-2.5">
                <h4 className={sectionTitle}>
                  <Trophy className="w-3.5 h-3.5" /> Activity &amp; Quizzes
                  {totalViolations > 0 && (
                    <span className="text-rose-500 dark:text-rose-400 normal-case font-semibold inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> {totalViolations} cheat flag{totalViolations > 1 ? "s" : ""}
                    </span>
                  )}
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Quizzes", v: attemptsCount },
                    { label: "Avg score", v: avgPct != null ? `${avgPct}%` : "—" },
                    { label: "Streak", v: profile?.streak_days != null ? `${profile.streak_days}d` : "—" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-100 dark:border-white/5 px-2 py-2.5 text-center">
                      <div className="text-base font-bold text-slate-800 dark:text-slate-100">{s.v}</div>
                      <div className="text-[10px] text-slate-400 dark:text-slate-500">{s.label}</div>
                    </div>
                  ))}
                </div>
                {attemptsError ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-3 py-3 text-center">Quiz data unavailable</p>
                ) : attempts.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-3 py-3 text-center">No quiz attempts yet</p>
                ) : (
                  <div className="space-y-1.5">
                    {attempts.map((a) => (
                      <div key={a.id} className="flex items-center gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{a.quiz_title || "Quiz"}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">{timeAgo(a.finished_at)}</p>
                        </div>
                        <div className="text-end shrink-0">
                          <p className="text-xs font-bold text-blue-600 dark:text-blue-300">{a.percentage_score != null ? `${Math.round(a.percentage_score)}%` : "—"}</p>
                          {(a.cheat_violations ?? 0) > 0 && (
                            <p className="text-[9px] font-bold text-rose-500">{a.cheat_violations} flags</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {bans.length > 0 && (
                  <div className="space-y-1.5">
                    {bans.map((b) => (
                      <div key={b.id} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${b.is_active
                        ? "border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/[0.06]"
                        : "border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02]"}`}>
                        <Ban className={`w-3.5 h-3.5 shrink-0 ${b.is_active ? "text-rose-500" : "text-slate-400"}`} />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">{b.ban_reason || b.ban_type || "Ban"}</p>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500">
                            {b.ban_type} · {timeAgo(b.banned_at)}{b.is_active ? " · ACTIVE" : ""}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* ── Recent Chats ── */}
              <section className="space-y-2.5">
                <h4 className={sectionTitle}>
                  <MessageSquare className="w-3.5 h-3.5" /> Recent Chats
                  {onViewChats && (
                    <button
                      onClick={() => onViewChats(userId)}
                      className="ms-auto normal-case font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Open in Chats Monitor →
                    </button>
                  )}
                </h4>
                {chats.length === 0 ? (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 rounded-xl border border-dashed border-slate-200 dark:border-white/10 px-3 py-3 text-center">
                    No recent community messages
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {chats.map((m) => (
                      <div key={m.id} className="flex items-start gap-2.5 rounded-xl border border-slate-100 dark:border-white/5 bg-slate-50/60 dark:bg-white/[0.02] px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400">{m.group_name_en || m.group_slug}</span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500">{timeAgo(m.created_at)}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 break-words line-clamp-2">
                            {m.is_deleted ? <span className="italic">[deleted]</span> : (m.content || `[${m.message_type}]`)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 dark:border-white/10 shrink-0 flex items-center justify-between">
          <span className="text-[10px] text-slate-400 dark:text-slate-500 inline-flex items-center gap-1">
            <CalendarDays className="w-3 h-3" /> {userId.slice(0, 8)}…
          </span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> {loading ? "refreshing…" : loaded ? "loaded" : "idle"}
          </span>
        </div>
      </aside>
    </div>
  );
}

export default Student360Drawer;
