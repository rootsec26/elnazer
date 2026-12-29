import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabase";
import {
  Users,
  Sparkles,
  Home,
  Activity,
  GraduationCap,
  Zap,
  Trophy,
  Medal,
  TrendingUp,
  X,
  Clock,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { isDeveloperEmail } from "../constants/developer";
import { LocalOwnerMonitor } from "../components/LocalOwnerMonitor";

interface AdminAnalyticsPageProps {
  onNavigate: (page: string) => void;
}

interface PlatformStats {
  active_today: number;
  total_students: number;
  total_points_awarded: number;
  total_messages: number;
  total_views: number;
}

interface UserView {
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: string | null;
  academic_year: string | null;
  academic_level: string | null;
  points: number | null;
  streak_days: number | null;
  last_sign_in_at: string | null;
  created_at: string | null;
  is_new_7h: boolean;
}

const ACTIVE_BUCKETS_CONFIG = [
  {
    label: "Active Now (Last 5 minutes)",
    key: "now",
    relativeLabel: () => "Currently online",
  },
  {
    label: "10 minutes ago",
    key: "10m",
    relativeLabel: (ms: number) => {
      const m = Math.floor(ms / 60000);
      return `${m} minutes ago`;
    },
  },
  {
    label: "1 hour or more ago",
    key: "1h",
    relativeLabel: (ms: number) => {
      const h = Math.floor(ms / 3600000);
      return `${h} hours ago`;
    },
  },
];

function computeAcademicLevelBreakdown(users: UserView[]) {
  const levels = new Map<string, number>();
  users.forEach((u) => {
    const key = u.academic_year || u.academic_level || "Unknown";
    levels.set(key, (levels.get(key) || 0) + 1);
  });
  const total = users.length || 1;
  return Array.from(levels.entries())
    .map(([label, count]) => ({ label, count, pct: (count / total) * 100 }))
    .sort((a, b) => b.count - a.count);
}

function computeStreakLeaders(users: UserView[]) {
  return users
    .filter((u) => (u.streak_days || 0) > 0 || (u.points || 0) > 0)
    .sort((a, b) => (b.streak_days || 0) - (a.streak_days || 0) || (b.points || 0) - (a.points || 0))
    .slice(0, 5);
}

function computeActiveUsersBuckets(users: UserView[]) {
  const now = Date.now();
  const buckets = ACTIVE_BUCKETS_CONFIG.map((cfg) => ({ ...cfg, users: [] as UserView[] }));

  users.forEach((u) => {
    if (!u.last_sign_in_at) return;
    const signInTime = new Date(u.last_sign_in_at).getTime();
    if (isNaN(signInTime) || signInTime < 0) return;
    const diff = now - signInTime;
    if (diff < 0) return;
    if (diff <= 5 * 60 * 1000) {
      buckets[0].users.push(u);
    } else if (diff <= 10 * 60 * 1000) {
      buckets[1].users.push(u);
    } else if (diff <= 24 * 60 * 60 * 1000) {
      buckets[2].users.push(u);
    }
  });

  return buckets;
}

const LoadingSkeleton = () => (
  <div className="space-y-6 animate-pulse">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-white/[0.10]" />
      <div className="space-y-2">
        <div className="h-5 w-48 bg-slate-200 dark:bg-white/[0.10] rounded" />
        <div className="h-3 w-32 bg-slate-200 dark:bg-white/[0.10] rounded" />
      </div>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 space-y-3">
          <div className="h-3 w-20 bg-slate-200 dark:bg-white/[0.10] rounded" />
          <div className="h-8 w-16 bg-slate-200 dark:bg-white/[0.10] rounded" />
          <div className="h-2 w-28 bg-slate-200 dark:bg-white/[0.10] rounded" />
        </div>
      ))}
    </div>
    <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 space-y-3">
      <div className="h-4 w-40 bg-slate-200 dark:bg-white/[0.10] rounded" />
      <div className="h-8 w-full bg-slate-200 dark:bg-white/[0.10] rounded" />
      <div className="h-8 w-full bg-slate-200 dark:bg-white/[0.10] rounded" />
      <div className="h-8 w-full bg-slate-200 dark:bg-white/[0.10] rounded" />
    </div>
  </div>
);

const ErrorState = ({ error, onRetry }: { error: string; onRetry: () => void }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-4">
    <div className="p-4 rounded-full bg-red-50">
      <span className="text-red-500 text-sm">{error}</span>
    </div>
    <button
      onClick={onRetry}
      className="px-5 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
    >
      Retry
    </button>
  </div>
);

const MetricCard = ({ label, value, icon: Icon, iconBg, iconColor, desc }: {
  label: string; value: number; icon: React.ComponentType<{ className?: string }>;
  iconBg: string; iconColor: string; desc: string;
}) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
    <div className="flex items-center justify-between mb-3">
      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</span>
      <div className={`p-2 rounded-lg ${iconBg}`}>
        <Icon className={`w-4 h-4 ${iconColor}`} />
      </div>
    </div>
    <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{value}</div>
    <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{desc}</div>
  </div>
);

const LevelDistribution = ({ levels }: { levels: { label: string; count: number; pct: number }[] }) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
    <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
      <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
      Academic Level Distribution
    </h2>
    {levels.length === 0 ? (
      <p className="text-slate-400 dark:text-slate-500 text-center py-4 text-sm">No student data available</p>
    ) : (
      <div className="space-y-3">
        {levels.map(({ label, count, pct }) => (
          <div key={label}>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-600 dark:text-slate-400">{label}</span>
              <span className="text-slate-400 dark:text-slate-500">{count} ({pct.toFixed(1)}%)</span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-white/[0.07] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500 transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const StreakLeadersWidget = ({ leaders }: { leaders: UserView[] }) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
    <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2">
      <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-300" />
      Streak Leaders
    </h2>
    {leaders.length === 0 ? (
      <p className="text-slate-400 dark:text-slate-500 text-center py-4 text-sm">No streak data available yet</p>
    ) : (
      <div className="space-y-2">
        {leaders.map((user, i) => (
          <div
            key={user.user_id}
            className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors"
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
              i === 0 ? "bg-amber-100 text-amber-600" :
              i === 1 ? "bg-slate-100 text-slate-600" :
              i === 2 ? "bg-amber-50 text-amber-700" :
              "bg-slate-50 text-slate-500"
            }`}>
              {i === 0 ? <Trophy className="w-4 h-4" /> :
               i === 1 ? <Medal className="w-4 h-4" /> :
               i === 2 ? <Medal className="w-4 h-4" /> :
               `#${i + 1}`}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{user.full_name || user.email || "Unknown"}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">{user.academic_year || "N/A"}</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1 text-amber-500 dark:text-amber-300">
                <TrendingUp className="w-3 h-3" />
                {user.streak_days || 0}d
              </span>
              <span className="text-blue-600 font-medium">{user.points || 0} XP</span>
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const CheatingReportWidget = ({ report }: { report: { user_name: string; quiz_title: string; violations: number }[] }) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
    <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2 mb-4">
      <Activity className="w-4 h-4 text-red-500" />
      Cheating Report
      <span className="text-xs font-normal text-slate-400 dark:text-slate-500">({report.length} student{report.length !== 1 ? "s" : ""})</span>
    </h2>
    {report.length === 0 ? (
      <p className="text-slate-400 dark:text-slate-500 text-center py-4 text-sm">No cheating detected</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 dark:border-white/10">
              <th className="text-left py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Student Name</th>
              <th className="text-left py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Quiz Title</th>
              <th className="text-center py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Violations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {report.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
                <td className="py-3 px-2 text-slate-700 dark:text-slate-200">{r.user_name}</td>
                <td className="py-3 px-2 text-slate-600 dark:text-slate-400">{r.quiz_title}</td>
                <td className="py-3 px-2 text-center">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-600 text-xs font-semibold">
                    {r.violations} violation{r.violations !== 1 ? "s" : ""}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

const UserDirectoryTable = ({ users, userTab, onTabChange }: {
  users: UserView[];
  userTab: "all" | "new";
  onTabChange: (tab: "all" | "new") => void;
}) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-2">
        <Users className="w-4 h-4 text-blue-500" />
        Unified User Directory
        <span className="text-xs font-normal text-slate-400 dark:text-slate-500">({users.length} users)</span>
      </h2>
      <div className="flex gap-1 bg-slate-100 dark:bg-white/[0.07] rounded-lg p-1">
        <button
          onClick={() => onTabChange("all")}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            userTab === "all" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          All Users
        </button>
        <button
          onClick={() => onTabChange("new")}
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            userTab === "new" ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          New Users (Last 7 hours)
        </button>
      </div>
    </div>
    {users.length === 0 ? (
      <p className="text-slate-400 dark:text-slate-500 text-center py-6 text-sm">
        {userTab === "new" ? "No new users joined in the last 7 hours" : "No users found"}
      </p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 dark:border-white/10">
              <th className="text-left py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Name</th>
              <th className="text-left py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Email</th>
              <th className="text-left py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Level</th>
              <th className="text-center py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Streak</th>
              <th className="text-center py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">XP</th>
              <th className="text-center py-3 px-2 text-slate-500 dark:text-slate-400 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.user_id} className="hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
                <td className="py-3 px-2">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700 dark:text-slate-200 font-medium">{u.full_name || u.email?.split('@')[0] || "N/A"}</span>
                    {u.is_new_7h === true && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        New – 7h
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-2 text-slate-500 dark:text-slate-400 text-xs">{u.email || "No Email"}</td>
                <td className="py-3 px-2 text-slate-600 dark:text-slate-400 text-xs">{u.academic_level || u.academic_year || "Not Specified"}</td>
                <td className="py-3 px-2 text-center">
                  <span className="text-amber-500 dark:text-amber-300 text-xs font-medium">{u.streak_days || 0}d</span>
                </td>
                <td className="py-3 px-2 text-center text-blue-600 text-xs font-medium">{u.points || 0}</td>
                <td className="py-3 px-2 text-center">
                  <span className={`inline-flex items-center gap-1 text-[10px] ${u.is_new_7h === true ? "text-emerald-600" : "text-slate-400"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${u.is_new_7h === true ? "bg-emerald-500" : "bg-slate-300"}`} />
                    {u.is_new_7h === true ? "New" : "Existing"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

const ActiveUsersModal = ({ isOpen, onClose, users }: {
  isOpen: boolean;
  onClose: () => void;
  users: UserView[];
}) => {
  const buckets = useMemo(() => computeActiveUsersBuckets(users), [users]);
  const empty = buckets.every((b) => b.users.length === 0);

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-white/10 w-full max-w-2xl max-h-[80vh] flex flex-col shadow-xl dark:shadow-none" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-500" />
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Activity Details (Last 24 hours)</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 space-y-5">
          {empty ? (
            <p className="text-slate-400 dark:text-slate-500 text-center py-8 text-sm">No active users in the last 24 hours</p>
          ) : buckets.map((bucket) => (
            <div key={bucket.key} className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                {bucket.key === "now" ? (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                ) : <Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" />}
                {bucket.label}
                <span className="text-xs font-normal text-slate-400 dark:text-slate-500">({bucket.users.length})</span>
              </h3>
              {bucket.users.length === 0 ? (
                <p className="text-slate-400 dark:text-slate-500 text-sm py-2 px-3 rounded-lg bg-slate-50 dark:bg-white/[0.04]">No users in this period</p>
              ) : (
                <div className="space-y-1">
                  {bucket.users.map((u) => {
                    const signInTime = new Date(u.last_sign_in_at!).getTime();
                    const diff = isNaN(signInTime) ? Infinity : Date.now() - signInTime;
                    return (
                      <div key={u.user_id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          {bucket.key === "now" && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">{u.full_name || "—"}</p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 truncate">{u.email || "—"}</p>
                          </div>
                        </div>
                        <span className="text-[11px] text-emerald-600 shrink-0 ml-2">{bucket.relativeLabel(diff)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="p-4 border-t border-slate-100 dark:border-white/10 flex justify-center shrink-0">
          <button onClick={onClose} className="px-6 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminAnalyticsPage = ({
  onNavigate,
}: AdminAnalyticsPageProps) => {
  const { isAdmin, isAdminLoading, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [users, setUsers] = useState<UserView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userTab, setUserTab] = useState<"all" | "new">("all");
  const [isActiveDetailsOpen, setActiveDetailsOpen] = useState(false);
  const [cheatReport, setCheatReport] = useState<{ user_name: string; quiz_title: string; violations: number }[]>([]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      if (!isAdmin) {
        setError("You are not authorized to access this page");
        return;
      }
      const [statsResult, usersResult, profilesResult] = await Promise.all([
        supabase.rpc("get_platform_analytics"),
        supabase.rpc("admin_all_users"),
        supabase
          .from("profiles")
          .select("id, academic_level, points, streak_days"),
      ]);
      if (statsResult.error) throw statsResult.error;
      if (usersResult.error) throw usersResult.error;
      if (profilesResult.error) throw profilesResult.error;
      const rawStats = statsResult.data as PlatformStats;
      setStats(rawStats);

      // Build profile lookup by user id (academic_level, points, streak_days live on profiles, not on all_users_view)
      const profileMap = new Map<string, { academic_level: string | null; points: number | null; streak_days: number | null }>();
      for (const p of (profilesResult.data || []) as Array<Record<string, unknown>>) {
        profileMap.set(String(p.id ?? ""), {
          academic_level: p.academic_level != null ? String(p.academic_level) : null,
          points: p.points != null ? Number(p.points) : null,
          streak_days: p.streak_days != null ? Number(p.streak_days) : null,
        });
      }

      const rawUsers = ((usersResult.data || []) as Record<string, unknown>[])
        .sort((a, b) => String(b.registered_at ?? b.created_at ?? "").localeCompare(String(a.registered_at ?? a.created_at ?? "")))
        .slice(0, 200);
      const processedUsers = rawUsers.map((u) => {
        const first = u.first_name != null ? String(u.first_name) : "";
        const last = u.last_name != null ? String(u.last_name) : "";
        const meta = (u.user_metadata ?? u.raw_user_meta_data ?? {}) as Record<string, unknown>;
        const metaFullName = meta.full_name != null ? String(meta.full_name) : "";
        const regAt = (u.registered_at ?? u.created_at ?? "") as string;
        const userId = String(u.user_id ?? u.id ?? "");
        const profile = profileMap.get(userId);
        return {
          user_id: userId,
          email: u.email != null ? String(u.email) : null,
          full_name: u.full_name
            ? String(u.full_name)
            : metaFullName || first || last
              ? `${metaFullName || first} ${!metaFullName && last ? last : ""}`.trim()
              : null,
          role: String(u.user_role ?? u.role ?? ""),
          academic_year: profile?.academic_level ?? (u.academic_year != null ? String(u.academic_year) : u.year != null ? String(u.year) : null),
          academic_level: profile?.academic_level ?? (u.academic_level != null ? String(u.academic_level) : null),
          points: profile?.points ?? (u.points != null ? Number(u.points) : null),
          streak_days: profile?.streak_days ?? (u.streak_days != null ? Number(u.streak_days) : null),
          last_sign_in_at: u.last_sign_in_at != null ? String(u.last_sign_in_at) : null,
          created_at: regAt || null,
          is_new_7h: regAt
            ? (Date.now() - new Date(regAt).getTime()) <= 7 * 60 * 60 * 1000
            : false,
        };
      });
      const filteredUsers = processedUsers.filter((u) => !isDeveloperEmail(u.email));
      const devExcluded = filteredUsers.length !== processedUsers.length;
      if (devExcluded && rawStats.total_students > 0) {
        setStats({ ...rawStats, total_students: rawStats.total_students - 1 });
      }
      setUsers(filteredUsers);

      // Fetch cheating report
      const { data: cheatData } = await supabase
        .from("quiz_attempts")
        .select("user_id, cheat_violations, quizzes(title)")
        .gt("cheat_violations", 0)
        .order("cheat_violations", { ascending: false });
      if (cheatData) {
        const report = await Promise.all(
          (cheatData as Array<Record<string, unknown>>).map(async (row) => {
            const uId = String(row.user_id ?? "");
            const quizRef = row.quizzes as Record<string, unknown> | undefined;
            const quizTitle = quizRef?.title ? String(quizRef.title) : "Unknown Quiz";
            let userName = "Unknown";
            try {
              const { data: profile } = await supabase
                .from("profiles")
                .select("full_name")
                .eq("id", uId)
                .maybeSingle();
              if (profile?.full_name) userName = String(profile.full_name);
              else {
                const { data: authUser } = await supabase.auth.admin.getUserById(uId);
                if (authUser?.user?.email) userName = authUser.user.email;
              }
            } catch { /* noop */ }
            return {
              user_name: userName,
              quiz_title: quizTitle,
              violations: Number(row.cheat_violations ?? 0),
            };
          })
        );
        setCheatReport(report);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("AdminAnalyticsPage load error:", msg);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const levels = useMemo(() => computeAcademicLevelBreakdown(users), [users]);
  const leaders = useMemo(() => computeStreakLeaders(users), [users]);
  const filteredUsers = useMemo(
    () => (userTab === "new" ? users.filter((u) => u.is_new_7h === true) : users),
    [users, userTab],
  );

  const handleTabChange = useCallback((tab: "all" | "new") => setUserTab(tab), []);
  const handleCloseModal = useCallback(() => setActiveDetailsOpen(false), []);

  if (authLoading || isAdminLoading || loading) return <LoadingSkeleton />;
  if (error) return <ErrorState error={error} onRetry={loadData} />;

  return (
    <div className="space-y-6" dir="ltr">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">Admin Analytics Dashboard</h1>
          <p className="text-sm text-slate-400 dark:text-slate-500">Live platform metrics powered by Supabase</p>
        </div>
      </div>

      <LocalOwnerMonitor />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          onClick={() => setActiveDetailsOpen(true)}
          className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none cursor-pointer hover:shadow-md dark:hover:shadow-none transition-all duration-200 active:scale-[98%] text-left w-full"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Active Users (24h)</span>
            <div className="p-2 rounded-lg bg-emerald-50">
              <Activity className="w-4 h-4 text-emerald-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{stats?.active_today ?? 0}</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Users active in the last 24 hours</div>
        </button>
        <MetricCard label="Total Students" value={stats?.total_students ?? 0} icon={GraduationCap} iconBg="bg-blue-50 dark:bg-blue-500/10" iconColor="text-blue-600" desc="Registered student profiles" />
        <MetricCard label="Platform Engagement" value={stats?.total_points_awarded ?? 0} icon={Zap} iconBg="bg-amber-50 dark:bg-amber-500/10" iconColor="text-amber-600 dark:text-amber-300" desc="Total XP awarded to students" />
        <MetricCard label="AI Assistant Messages" value={stats?.total_messages ?? 0} icon={Sparkles} iconBg="bg-indigo-50 dark:bg-indigo-500/10" iconColor="text-indigo-600" desc="Total AI chat interactions" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <LevelDistribution levels={levels} />
        <StreakLeadersWidget leaders={leaders} />
        <CheatingReportWidget report={cheatReport} />
      </div>

      <UserDirectoryTable users={filteredUsers} userTab={userTab} onTabChange={handleTabChange} />

      <ActiveUsersModal isOpen={isActiveDetailsOpen} onClose={handleCloseModal} users={users} />

      <div className="flex justify-center">
        <button onClick={() => onNavigate("home")} className="px-6 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
          <Home className="w-4 h-4" />
          Return to Home
        </button>
      </div>
    </div>
  );
};
