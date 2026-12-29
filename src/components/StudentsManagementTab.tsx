import { useState, useEffect, useCallback, useMemo, memo } from "react";
import {
  Users, Mail, GraduationCap, Search, RefreshCw,
  User, Shield, Lock, ChevronUp, ChevronDown, ChevronLeft, ChevronRight,
  BrainCircuit, Play, FileText, BarChart3, Trophy,
  X, CheckCircle2, AlertCircle, Clock, BookOpen,
  Film, Download, TrendingUp, Activity,
  Sparkles, Smartphone, UserRoundSearch, Loader2,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useStudentDetailedAnalytics } from "../hooks/useStudentDetailedAnalytics";
import { useStudent360, type StudentSearchRow } from "../hooks/useStudent360";
import { StudentProfileDrawer } from "./admin/students/StudentProfileDrawer";
import { StudentOverrideHub } from "./StudentOverrideHub";
import { isDeveloperEmail, DEVELOPER_EMAIL } from "../constants/developer";
import { dismissModeratorRequest } from "../lib/studentModerator";
import toast from "react-hot-toast";
import type {
  StudentDetailedAnalytics,
  StudentAggregateStats,
} from "../hooks/useStudentDetailedAnalytics";

interface StudentProfile {
  user_id: string;
  email: string;
  signup_date: string;
  last_sign_in_at: string | null;
  first_name: string | null;
  last_name: string | null;
  student_phone: string | null;
  parent_phone: string | null;
  academic_level: string | null;
  secondary_level: string | null;
  is_moderator?: boolean;
  moderator_request_at?: string | null;
}

interface StudentRowData {
  profile: StudentProfile;
  stats?: StudentAggregateStats;
}

const ProgressRing = memo(function ProgressRing({ percentage, size = 40, strokeWidth = 3, color }: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (percentage / 100) * circumference;
  const strokeColor = color || (
    percentage >= 80 ? '#10B981' :
    percentage >= 60 ? '#E2B755' :
    percentage >= 40 ? '#F97316' :
    '#EF4444'
  );

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
          filter="url(#glow)"
        />
      </svg>
      <svg width="0" height="0" className="absolute">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="1" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
      </svg>
      <span className="absolute text-[10px] font-semibold text-white">
        {Math.round(percentage)}%
      </span>
    </div>
  );
});

const ExpandedAnalyticsPanel = memo(function ExpandedAnalyticsPanel({
  analytics,
  loading,
  onClose,
}: {
  analytics: StudentDetailedAnalytics | null;
  loading: boolean;
  onClose: () => void;
}) {
  if (loading) {
    return (
      <div className="px-4 py-12">
        <div className="flex items-center justify-center gap-3">
          <div className="relative">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-blue-200 dark:border-blue-400/30 border-t-blue-600" />
          </div>
          <span className="text-sm text-slate-500 dark:text-slate-400">Loading detailed analytics...</span>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="px-4 py-8 text-center">
        <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Failed to load analytics data</p>
      </div>
    );
  }

  const { quizStats, videoStats, fileStats } = analytics;

  return (
    <div className="px-4 py-6">
      <div className="space-y-6">
        {/* Close button */}
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 bg-white dark:bg-[#131c2e] hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg border border-slate-200 dark:border-white/10 hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-300"
          >
            <X className="w-3.5 h-3.5" />
            Close Details
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* QUIZZES SECTION */}
          <div className="bg-white dark:bg-[#131c2e] rounded-xl overflow-hidden border border-slate-100 dark:border-white/10">
            <div className="p-4 border-b border-slate-100 dark:border-white/10">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10">
                    <BrainCircuit className="w-4 h-4 text-blue-500" />
                  </div>
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Quiz Performance</span>
                </div>
                <ProgressRing
                  percentage={quizStats.totalAvailable > 0 ? (quizStats.totalTaken / quizStats.totalAvailable) * 100 : 0}
                  size={36}
                  strokeWidth={3}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-white/[0.04]">
                  <div className="text-lg font-bold text-blue-600">{quizStats.averageScore.toFixed(1)}%</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Avg Score</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-white/[0.04]">
                  <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{quizStats.totalTaken}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Taken</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-white/[0.04]">
                  <div className="text-lg font-bold text-red-500">{quizStats.missedQuizzes}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Missed</div>
                </div>
              </div>
              {quizStats.totalTaken > 0 && (
                <div className="flex items-center gap-3 mt-3 text-xs">
                  <div className="flex items-center gap-1">
                    <Trophy className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-600">{quizStats.passedCount} Passed</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 text-red-500" />
                    <span className="text-red-500">{quizStats.failedCount} Failed</span>
                  </div>
                </div>
              )}
            </div>
            <div className="max-h-48 overflow-y-auto admin-scrollbar">
              {quizStats.details.length === 0 && quizStats.unopened.length === 0 ? (
                <div className="p-4 text-center">
                  <BookOpen className="w-6 h-6 text-slate-300 mx-auto mb-1" />
                  <p className="text-xs text-slate-400 dark:text-slate-500">No quiz data available</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {quizStats.details.map((q) => (
                    <div key={q.quiz_id} className="flex items-center justify-between px-4 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {q.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 text-red-400 shrink-0" />
                        )}
                        <span className="text-xs text-gray-300 truncate">{q.quiz_title}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-xs font-semibold ${q.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                          {q.percentage.toFixed(0)}%
                        </span>
                        <span className="text-[10px] text-gray-600 dark:text-gray-400">
                          {q.score}/{q.total_questions}
                        </span>
                      </div>
                    </div>
                  ))}
                  {quizStats.unopened.map((q) => (
                    <div key={q.id} className="flex items-center gap-2 px-4 py-2 hover:bg-white/[0.03] transition-colors">
                      <Clock className="w-3.5 h-3.5 text-gray-600 dark:text-gray-400 shrink-0" />
                      <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{q.title}</span>
                      <span className="text-[10px] text-gray-600 dark:text-gray-400 ml-auto shrink-0">Not attempted</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* VIDEOS SECTION */}
          <div className="glass-premium rounded-xl overflow-hidden border-white/[0.06]">
            <div className="p-4 border-b border-white/[0.06]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-blue-500/20">
                    <Film className="w-4 h-4 text-blue-400" />
                  </div>
                  <span className="text-sm font-semibold text-white">Video Engagement</span>
                </div>
                <ProgressRing percentage={videoStats.watchRate} size={36} strokeWidth={3} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-blue-400">{videoStats.totalWatched}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">Watched</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-gold">{videoStats.totalInProgress}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">In Progress</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-white">{videoStats.totalAvailable}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">Total</div>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                <Play className="w-3 h-3" />
                Watched {videoStats.totalWatched} / {videoStats.totalAvailable} videos
                {videoStats.unopened.length > 0 && (
                  <span className="text-red-400 ml-1">
                    ({videoStats.unopened.length} unopened)
                  </span>
                )}
              </div>
            </div>
            <div className="max-h-48 overflow-y-auto admin-scrollbar">
              {videoStats.details.length === 0 && videoStats.unopened.length === 0 ? (
                <div className="p-4 text-center">
                  <Film className="w-6 h-6 text-gray-600 dark:text-gray-400 mx-auto mb-1" />
                  <p className="text-xs text-gray-500 dark:text-gray-400">No video data available</p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {videoStats.details.map((v) => (
                    <div key={v.video_id} className="flex items-center justify-between px-4 py-2 hover:bg-white/[0.03] transition-colors">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        {v.is_completed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-gold shrink-0" />
                        )}
                        <span className="text-xs text-gray-300 truncate">{v.video_title}</span>
                      </div>
                      <span className={`text-[10px] shrink-0 ${v.is_completed ? 'text-emerald-400' : 'text-gold'}`}>
                        {v.is_completed ? 'Completed' : 'In Progress'}
                      </span>
                    </div>
                  ))}
                  {videoStats.unopened.map((v) => (
                    <div key={v.id} className="flex items-center gap-2 px-4 py-2 hover:bg-white/[0.03] transition-colors">
                      <Clock className="w-3.5 h-3.5 text-gray-600 dark:text-gray-400 shrink-0" />
                      <span className="text-xs text-gray-500 dark:text-gray-400 truncate">{v.title}</span>
                      <span className="text-[10px] text-gray-600 dark:text-gray-400 ml-auto shrink-0">Not opened</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* FILES SECTION */}
          <div className="glass-premium rounded-xl overflow-hidden border-white/[0.06]">
            <div className="p-4 border-b border-white/[0.06]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-500/20">
                    <FileText className="w-4 h-4 text-emerald-400" />
                  </div>
                  <span className="text-sm font-semibold text-white">Files / Notes</span>
                </div>
                <ProgressRing percentage={fileStats.openRate} size={36} strokeWidth={3} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-emerald-400">{fileStats.totalOpened}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">Opened</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-gold">{fileStats.totalAvailable - fileStats.totalOpened}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">Unopened</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-white/[0.03]">
                  <div className="text-lg font-bold text-white">{fileStats.totalAvailable}</div>
                  <div className="text-[10px] text-gray-500 dark:text-gray-400">Total</div>
                </div>
              </div>
              <div className="mt-3 text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
                <Download className="w-3 h-3" />
                Downloaded {fileStats.totalOpened} / {fileStats.totalAvailable} files
              </div>
            </div>
            <div className="p-4 text-center text-xs text-gray-500 dark:text-gray-400">
              <FileText className="w-6 h-6 text-gray-600 dark:text-gray-400 mx-auto mb-1" />
              {fileStats.totalAvailable === 0
                ? 'No files available on the platform'
                : `${fileStats.totalOpened} of ${fileStats.totalAvailable} files accessed`
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const SortableTh = ({ label, k, sortKey, sortDir, onSort, center }: {
  label: string; k: "registered_at" | "name" | "email" | "last_sign_in" | "avg_score" | "quizzes" | "courses";
  sortKey: string; sortDir: "asc" | "desc"; onSort: (k: any) => void; center?: boolean;
}) => (
  <th className={`px-4 py-3 ${center ? "text-center" : "text-left"}`}>
    <button
      onClick={() => onSort(k)}
      className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-amber-600 dark:hover:text-amber-400 ${center ? "justify-center" : ""}`}
    >
      {label}
      {sortKey === k && (sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
    </button>
  </th>
);

const S360Row = memo(function S360Row({
  row, isSuperAdmin, isAdmin, expandedStudentId, handleAnalyze, handleOverride, onOpen360, profiles,
  onToggleModerator, onDismissModeratorRequest, moderatorBusy,
}: {
  row: StudentSearchRow;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  expandedStudentId: string | null;
  handleAnalyze: (id: string) => void;
  handleOverride: (profile: StudentProfile) => void;
  onOpen360: (userId: string) => void;
  profiles: StudentProfile[];
  onToggleModerator?: (userId: string, enable: boolean) => void;
  onDismissModeratorRequest?: (userId: string) => void;
  moderatorBusy?: boolean;
}) {
  const name = `${row.first_name} ${row.last_name}`.trim() || row.email || "Unnamed";
  const status = row.is_banned ? "banned" : row.active_enrollments > 0 ? "active" : row.expired_enrollments > 0 ? "expired" : "inactive";
  const statusCls = status === "banned" ? "bg-red-500/15 text-red-400 border-red-500/30"
    : status === "active" ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
    : status === "expired" ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
    : "bg-slate-500/15 text-slate-400 border-slate-500/30";
  const profile = profiles.find(p => p.user_id === row.user_id);
  const watchHrs = (row.watch_seconds / 3600).toFixed(1);
  return (
    <tr className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
      <td className="px-4 py-3">
        <button onClick={() => onOpen360(row.user_id)} className="flex items-center gap-3 text-left">
          <div className="bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold rounded-full w-9 h-9 flex items-center justify-center shrink-0 text-sm">
            {(row.first_name?.[0] || row.last_name?.[0] || "?").toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[180px] flex items-center gap-1.5">
              {name}
              {profile?.is_moderator && (
                <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-px text-[9px] font-black uppercase tracking-wide text-emerald-500" title="Student moderator">
                  Mod
                </span>
              )}
              {profile?.moderator_request_at && !profile?.is_moderator && (
                <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-px text-[9px] font-black uppercase tracking-wide text-amber-500" title="Pending moderator upgrade request">
                  طلب ترقية
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 dark:text-slate-500">{row.academic_level || "—"}</div>
          </div>
        </button>
      </td>
      {isSuperAdmin && (
        <td className="px-4 py-3">
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px] block">{row.email || "—"}</span>
        </td>
      )}
      <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600 dark:text-slate-300">{row.enrollments_count}</td>
      <td className="px-4 py-3 text-center">
        <span className={`text-xs font-bold ${row.avg_quiz_score > 0 ? "text-amber-500" : "text-slate-400"}`}>
          {row.quizzes_taken > 0 ? `${Math.round(row.avg_quiz_score)}%` : "—"}
        </span>
      </td>
      <td className="px-4 py-3 text-center text-xs text-slate-600 dark:text-slate-300">{row.quizzes_taken}</td>
      <td className="px-4 py-3 text-center text-xs text-slate-600 dark:text-slate-300">{parseFloat(watchHrs) > 0 ? `${watchHrs}h` : "—"}</td>
      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{row.registered_at ? new Date(row.registered_at).toLocaleDateString() : "—"}</td>
      <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{row.last_sign_in_at ? new Date(row.last_sign_in_at).toLocaleDateString() : "—"}</td>
      <td className="px-4 py-3 text-center">
        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${statusCls}`}>{status}</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-center gap-1.5">
          <button
            onClick={() => onOpen360(row.user_id)}
            className="rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-500 transition hover:bg-amber-500/25"
            title="Open Student 360"
          >
            360
          </button>
          {isSuperAdmin && (
            <button
              onClick={() => handleAnalyze(row.user_id)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                expandedStudentId === row.user_id
                  ? "bg-gold/20 text-gold"
                  : "bg-white/[0.04] text-slate-400 hover:text-amber-500"
              }`}
            >
              Analysis
            </button>
          )}
          {isAdmin && profile && !isDeveloperEmail(profile.email) && (
            <button
              onClick={() => handleOverride(profile)}
              className="rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 transition hover:text-blue-400"
              title="Student override options"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          )}
          {isAdmin && profile && !isDeveloperEmail(profile.email) && onToggleModerator && (
            <button
              onClick={() => onToggleModerator(row.user_id, !profile.is_moderator)}
              disabled={moderatorBusy}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
                profile.is_moderator
                  ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                  : "bg-white/[0.04] text-slate-400 hover:text-emerald-400"
              }`}
              title={profile.is_moderator ? "Remove student moderator (student_mod)" : "Promote to student moderator (student_mod)"}
            >
              {moderatorBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Shield className="h-3.5 w-3.5" />}
            </button>
          )}
          {isAdmin && profile && !isDeveloperEmail(profile.email) && profile.moderator_request_at && !profile.is_moderator && onDismissModeratorRequest && (
            <button
              onClick={() => onDismissModeratorRequest(row.user_id)}
              disabled={moderatorBusy}
              className="rounded-lg bg-white/[0.04] px-2 py-1.5 text-[11px] font-bold text-slate-400 transition hover:bg-red-500/15 hover:text-red-400 disabled:opacity-50"
              title="Dismiss moderator upgrade request"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </td>
    </tr>
  );
});

export function StudentsManagementTab() {
  const { adminRole, isRoot } = useAuth();
  const isSuperAdmin = adminRole === "super_admin";
  const isAdmin = adminRole === "admin" || adminRole === "super_admin";
  const [overrideTarget, setOverrideTarget] = useState<StudentProfile | null>(null);

  const {
    fetchDetailedAnalytics,
    fetchAllStudentsAggregateStats,
    fetchTotalCounts,
  } = useStudentDetailedAnalytics();

  const [students, setStudents] = useState<StudentRowData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [expandedAnalytics, setExpandedAnalytics] = useState<StudentDetailedAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [totalCounts, setTotalCounts] = useState({ totalQuizzes: 0, totalVideos: 0, totalFiles: 0 });
  const [overallStats, setOverallStats] = useState({
    totalStudents: 0,
    avgQuizScore: 0,
    avgVideoWatchRate: 0,
    avgFileOpenRate: 0,
  });

  // ---- Student 360: server-side list (RPC admin_student_search) ----
  const { searchStudents } = useStudent360();
  const [s360Rows, setS360Rows] = useState<StudentSearchRow[]>([]);
  const [s360Total, setS360Total] = useState(0);
  const [s360Page, setS360Page] = useState(1);
  const [s360Loading, setS360Loading] = useState(true);
  const [s360Error, setS360Error] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "expired" | "banned" | "inactive">("");
  const [inactiveDays, setInactiveDays] = useState<number | null>(null);
  const [courseFilter, setCourseFilter] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortKey, setSortKey] = useState<"registered_at" | "name" | "email" | "last_sign_in" | "avg_score" | "quizzes" | "courses">("registered_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [drawerStudentId, setDrawerStudentId] = useState<string | null>(null);
  const [moderatorBusy, setModeratorBusy] = useState<string | null>(null);
  const [courseOptions, setCourseOptions] = useState<{ id: string; title: string }[]>([]);
  const PAGE_SIZE = 25;

  // Debounce the search box before hitting the RPC
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm), 400);
    return () => clearTimeout(t);
  }, [searchTerm]);

  // Reset to page 1 whenever filters/sort/search change
  useEffect(() => { setS360Page(1); }, [debouncedSearch, statusFilter, inactiveDays, courseFilter, filterLevel, sortKey, sortDir]);

  const loadS360Page = useCallback(async () => {
    setS360Loading(true);
    setS360Error("");
    try {
      const res = await searchStudents({
        search: isSuperAdmin ? debouncedSearch : "",
        courseId: courseFilter || null,
        status: statusFilter,
        level: filterLevel || "",
        inactiveDays,
        sort: sortKey,
        dir: sortDir,
        page: s360Page,
        pageSize: PAGE_SIZE,
      });
      setS360Rows(res.rows || []);
      setS360Total(res.total || 0);
    } catch (e: any) {
      setS360Error(e?.message || "Failed to load students");
    } finally {
      setS360Loading(false);
    }
  }, [searchStudents, debouncedSearch, isSuperAdmin, courseFilter, statusFilter, filterLevel, inactiveDays, sortKey, sortDir, s360Page]);

  useEffect(() => { loadS360Page(); }, [loadS360Page]);

  // Course options for the filter dropdown (once)
  useEffect(() => {
    supabase.from("courses").select("id, title").order("title").limit(500)
      .then(({ data }) => setCourseOptions((data || []) as { id: string; title: string }[]));
  }, []);

  const s360TotalPages = Math.max(1, Math.ceil(s360Total / PAGE_SIZE));

  const handleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir(d => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
  };

  const exportS360Csv = async () => {
    try {
      const all: StudentSearchRow[] = [];
      let page = 1;
      // cap at 40 pages (1000 students) to stay reasonable
      while (page <= 40) {
        const res = await searchStudents({
          search: isSuperAdmin ? debouncedSearch : "",
          courseId: courseFilter || null,
          status: statusFilter,
          level: filterLevel || "",
          inactiveDays,
          sort: sortKey,
          dir: sortDir,
          page,
          pageSize: 200,
        });
        const rows = res.rows || [];
        all.push(...rows);
        if (rows.length < 200 || all.length >= (res.total || 0)) break;
        page++;
      }
      const header = ["name", "first_name", "last_name", "email", "phone", "level", "registered_at", "last_sign_in_at", "last_activity_at", "enrollments", "active_enrollments", "expired_enrollments", "quizzes_taken", "avg_quiz_score", "videos_completed", "watch_hours", "status"];
      const csv = [header.join(",")].concat(all.map(r => [
        `"${`${r.first_name} ${r.last_name}`.trim().replace(/"/g, '""')}"`,
        r.first_name, r.last_name, r.email, r.phone, r.academic_level,
        r.registered_at, r.last_sign_in_at || "", r.last_activity_at || "",
        r.enrollments_count, r.active_enrollments, r.expired_enrollments,
        r.quizzes_taken, r.avg_quiz_score, r.videos_completed,
        (r.watch_seconds / 3600).toFixed(2),
        r.is_banned ? "banned" : r.active_enrollments > 0 ? "active" : r.expired_enrollments > 0 ? "expired" : "inactive",
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))).join("\n");
      const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `students-360-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${all.length} students`);
    } catch (e: any) {
      toast.error(e?.message || "Export failed");
    }
  };

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      // Fetch profiles, auth users, and stats all in parallel
      const [
        { data: profilesData, error: profilesError },
        { data: authData, error: authError },
        [counts, aggStatsMap],
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, display_name, academic_level, avatar_url, updated_at, is_moderator, moderator_request_at")
          .order("updated_at", { ascending: false }),
        supabase.rpc("admin_all_users"),
        Promise.all([
          fetchTotalCounts(),
          fetchAllStudentsAggregateStats(),
        ]),
      ]);

      if (profilesError) throw profilesError;

      // If all_users_view fails, try to get auth data differently
      let authUsers: any[] = [];
      if (!authError && authData) {
        authUsers = (authData as any[]).filter((a) => a.user_role === "student");
      }

      // Combine profiles with auth data — ghost owner is hidden from
      // every student list/count for all admins (including himself).
      const profiles = (profilesData || []).map(p => {
        const authUser = authUsers.find((a: any) => a.user_id === p.id);
        return {
          user_id: p.id,
          email: authUser?.email || "",
          signup_date: authUser?.registered_at || p.updated_at || "",
          last_sign_in_at: authUser?.last_sign_in_at || null,
          first_name: authUser?.first_name || p.display_name?.split(" ")[0] || null,
          last_name: authUser?.last_name || p.display_name?.split(" ").slice(1).join(" ") || null,
          student_phone: null,
          parent_phone: null,
          academic_level: p.academic_level || null,
          secondary_level: null,
          is_moderator: !!(p as { is_moderator?: boolean }).is_moderator,
          moderator_request_at: (p as { moderator_request_at?: string | null }).moderator_request_at ?? null,
        };
      }).filter(p => !isDeveloperEmail(p.email));

      setTotalCounts(counts);

      const rows: StudentRowData[] = profiles.map(p => ({
        profile: p,
        stats: aggStatsMap.get(p.user_id),
      }));

      setStudents(rows);

      const studentsWithStats = rows.filter(r => r.stats);
      const avgQuiz = studentsWithStats.length > 0
        ? studentsWithStats.reduce((s, r) => s + (r.stats?.average_quiz_score || 0), 0) / studentsWithStats.length
        : 0;
      const avgVideoRate = counts.totalVideos > 0
        ? studentsWithStats.reduce((s, r) => s + ((r.stats?.total_videos_watched || 0) / counts.totalVideos) * 100, 0) / (studentsWithStats.length || 1)
        : 0;
      const avgFileRate = counts.totalFiles > 0
        ? studentsWithStats.reduce((s, r) => s + ((r.stats?.total_files_opened || 0) / counts.totalFiles) * 100, 0) / (studentsWithStats.length || 1)
        : 0;

      const nonDevProfiles = profiles.filter(p => !isDeveloperEmail(p.email));
      setOverallStats({
        totalStudents: nonDevProfiles.length,
        avgQuizScore: Math.round(avgQuiz * 100) / 100,
        avgVideoWatchRate: Math.round(avgVideoRate),
        avgFileOpenRate: Math.round(avgFileRate),
      });
    } catch (err: any) {
      setError(err.message || "Failed to fetch students");
    } finally {
      setLoading(false);
    }
  }, [fetchTotalCounts, fetchAllStudentsAggregateStats]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const handleCloseAnalytics = useCallback(() => {
    setExpandedStudentId(null);
    setExpandedAnalytics(null);
  }, []);

  const handleOverride = useCallback((profile: StudentProfile) => {
    if (isDeveloperEmail(profile.email)) {
      console.warn("Unauthorized: Developer account override is strictly protected.");
      return;
    }
    setOverrideTarget(profile);
  }, []);

  const handleToggleModerator = useCallback(async (userId: string, enable: boolean) => {
    setModeratorBusy(userId);
    try {
      const { data, error } = await supabase.rpc("admin_set_student_moderator", {
        p_user_id: userId,
        p_enabled: enable,
      });
      if (error) throw error;
      if (data && typeof data === "object" && (data as { success?: boolean }).success === false) {
        throw new Error((data as { error?: string }).error || "Failed to update moderator role");
      }
      setStudents(prev => prev.map(s =>
        s.profile.user_id === userId
          ? { ...s, profile: { ...s.profile, is_moderator: enable, moderator_request_at: null } }
          : s
      ));
      toast.success(enable ? "Student moderator enabled" : "Student moderator removed");
    } catch (e: any) {
      toast.error(e?.message || "Failed to update moderator role");
    } finally {
      setModeratorBusy(null);
    }
  }, []);

  const handleDismissModeratorRequest = useCallback(async (userId: string) => {
    setModeratorBusy(userId);
    try {
      await dismissModeratorRequest(userId);
      setStudents(prev => prev.map(s =>
        s.profile.user_id === userId
          ? { ...s, profile: { ...s.profile, moderator_request_at: null } }
          : s
      ));
      toast.success("Moderator request dismissed");
    } catch (e: any) {
      toast.error(e?.message || "Failed to dismiss request");
    } finally {
      setModeratorBusy(null);
    }
  }, []);

  const handleAnalyze = useCallback(async (studentId: string) => {
    if (expandedStudentId === studentId) {
      setExpandedStudentId(null);
      setExpandedAnalytics(null);
      return;
    }

    setExpandedStudentId(studentId);
    setAnalyticsLoading(true);
    setExpandedAnalytics(null);

    const data = await fetchDetailedAnalytics(studentId);
    setExpandedAnalytics(data);
    setAnalyticsLoading(false);
  }, [expandedStudentId, fetchDetailedAnalytics]);

  const academicLevels = useMemo(
    () => [...new Set(students.map(s => s.profile.academic_level).filter(Boolean))] as string[],
    [students],
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="relative">
          <div className="animate-spin rounded-full h-14 w-14 border-2 border-gold/30 border-t-gold" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-gold" />
          </div>
        </div>
        <div className="text-sm text-gray-400 dark:text-gray-500">Loading student analytics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <div className="p-4 rounded-full bg-red-500/10">
          <AlertCircle className="w-8 h-8 text-red-400" />
        </div>
        <div className="text-red-400 text-sm">{error}</div>
        <button
          onClick={fetchStudents}
          className="btn-gold-outline px-5 py-2 rounded-lg text-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20">
            <Users className="w-5 h-5 text-gold" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              Student Analytics & Tracking
              <Sparkles className="w-4 h-4 text-gold" />
            </h2>
            <p className="text-xs text-slate-400 dark:text-slate-500">Comprehensive academic performance monitoring</p>
          </div>
          <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-500/10 text-blue-600 text-xs rounded-full border border-blue-200 dark:border-blue-400/30 font-medium">
            {students.length} enrolled
          </span>
          {isSuperAdmin ? (
            <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 text-xs rounded-full border border-indigo-200 dark:border-indigo-400/30 flex items-center gap-1">
              <Shield className="w-3 h-3" />
              Super Admin
            </span>
          ) : isAdmin ? (
            <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-500/10 text-blue-600 text-xs rounded-full border border-blue-200 dark:border-blue-400/30 flex items-center gap-1">
              <Lock className="w-3 h-3" />
              Admin View
            </span>
          ) : null}
        </div>
        <button
          onClick={fetchStudents}
          className="flex items-center gap-2 px-4 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-blue-600 bg-white dark:bg-[#131c2e] hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg border border-slate-200 dark:border-white/10 hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-300"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Overview Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#131c2e] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Students</span>
            <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10">
              <Users className="w-3.5 h-3.5 text-blue-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.totalStudents}</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Registered on platform</div>
        </div>

        <div className="bg-white dark:bg-[#131c2e] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Avg Quiz Score</span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10">
              <BrainCircuit className="w-3.5 h-3.5 text-indigo-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.avgQuizScore}%</div>
          <div className="flex items-center gap-1 mt-1">
            <TrendingUp className={`w-3 h-3 ${overallStats.avgQuizScore >= 60 ? 'text-emerald-500' : 'text-red-500'}`} />
            <span className={`text-[10px] ${overallStats.avgQuizScore >= 60 ? 'text-emerald-600' : 'text-red-500'}`}>
              {overallStats.avgQuizScore >= 60 ? 'Above threshold' : 'Needs improvement'}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#131c2e] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Avg Video Watch Rate</span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10">
              <Play className="w-3.5 h-3.5 text-indigo-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.avgVideoWatchRate}%</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Of total {totalCounts.totalVideos} videos</div>
        </div>

        <div className="bg-white dark:bg-[#131c2e] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Avg File Open Rate</span>
            <div className="p-1.5 rounded-lg bg-emerald-50">
              <FileText className="w-3.5 h-3.5 text-emerald-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.avgFileOpenRate}%</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Of total {totalCounts.totalFiles} files</div>
        </div>
      </div>

      {/* Filters — server-side via admin_student_search RPC */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isSuperAdmin ? "Search name, email, or phone..." : "Search by student name..."}
            className="bg-white dark:bg-[#131c2e] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-white/10 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 pl-10 font-medium shadow-sm dark:shadow-none w-full text-sm"
          />
        </div>
        <select
          value={filterLevel}
          onChange={(e) => setFilterLevel(e.target.value)}
          className="bg-white dark:bg-[#131c2e] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm"
        >
          <option value="">All Levels</option>
          {academicLevels.map((level) => (
            <option key={level} value={level}>{level}</option>
          ))}
        </select>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="bg-white dark:bg-[#131c2e] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm"
        >
          <option value="">All Courses</option>
          {courseOptions.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="bg-white dark:bg-[#131c2e] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="active">Active enrollment</option>
          <option value="expired">Expired only</option>
          <option value="banned">Banned</option>
          <option value="inactive">Inactive 30d+</option>
        </select>
        <select
          value={inactiveDays ?? ""}
          onChange={(e) => setInactiveDays(e.target.value ? parseInt(e.target.value, 10) : null)}
          className="bg-white dark:bg-[#131c2e] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 focus:border-amber-500 rounded-xl px-3 py-2.5 text-sm"
        >
          <option value="">Any last login</option>
          <option value="7">No login 7d+</option>
          <option value="14">No login 14d+</option>
          <option value="30">No login 30d+</option>
          <option value="60">No login 60d+</option>
        </select>
        <button
          onClick={exportS360Csv}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 hover:border-amber-400 hover:text-amber-600 dark:border-white/10 dark:bg-[#131c2e] dark:text-slate-300"
          title="Export filtered list as CSV"
        >
          <Download className="w-4 h-4" /> CSV
        </button>
      </div>

      {/* Results count */}
      <div className="text-xs text-slate-400 dark:text-slate-500">
        {s360Loading ? "Loading…" : `${s360Total} students · page ${s360Page} of ${s360TotalPages}`}
      </div>

      {/* Student 360 table — server-paginated */}
      <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                <SortableTh label="Student" k="name" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                {isSuperAdmin && <th className="px-4 py-3">Email</th>}
                <SortableTh label="Courses" k="courses" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} center />
                <SortableTh label="Quiz Avg" k="avg_score" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} center />
                <SortableTh label="Quizzes" k="quizzes" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} center />
                <th className="px-4 py-3 text-center">Watch</th>
                <SortableTh label="Registered" k="registered_at" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh label="Last Login" k="last_sign_in" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {s360Loading ? (
                <tr><td colSpan={10} className="px-4 py-14 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-500" />
                </td></tr>
              ) : s360Error ? (
                <tr><td colSpan={10} className="px-4 py-14 text-center text-sm text-red-500">
                  {s360Error} <button onClick={loadS360Page} className="ml-2 font-bold text-amber-600">Retry</button>
                </td></tr>
              ) : s360Rows.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-14 text-center">
                  <Search className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                  <p className="text-sm text-slate-400">No students match the current filters.</p>
                </td></tr>
              ) : s360Rows.map(r => (
                <S360Row
                  key={r.user_id}
                  row={r}
                  isSuperAdmin={isSuperAdmin}
                  isAdmin={isAdmin}
                  expandedStudentId={expandedStudentId}
                  handleAnalyze={handleAnalyze}
                  handleOverride={handleOverride}
                  onOpen360={setDrawerStudentId}
                  profiles={students.map(s => s.profile)}
                  onToggleModerator={handleToggleModerator}
                  onDismissModeratorRequest={handleDismissModeratorRequest}
                  moderatorBusy={moderatorBusy === r.user_id}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {s360TotalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 dark:border-white/10">
            <button
              onClick={() => setS360Page(p => Math.max(1, p - 1))}
              disabled={s360Page <= 1 || s360Loading}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40 dark:border-white/10 dark:text-slate-300"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {s360Page} / {s360TotalPages}
            </span>
            <button
              onClick={() => setS360Page(p => Math.min(s360TotalPages, p + 1))}
              disabled={s360Page >= s360TotalPages || s360Loading}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40 dark:border-white/10 dark:text-slate-300"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Expanded Analytics Panel - Super Admin Only */}
      {expandedStudentId && isSuperAdmin && (
        <div className="rounded-xl border border-gold/20 overflow-hidden glass-premium">
          <ExpandedAnalyticsPanel
            analytics={expandedAnalytics}
            loading={analyticsLoading}
            onClose={handleCloseAnalytics}
          />
        </div>
      )}

      {/* Student 360 Profile Drawer */}
      {drawerStudentId && (
        <StudentProfileDrawer
          studentId={drawerStudentId}
          onClose={() => setDrawerStudentId(null)}
          onChanged={loadS360Page}
        />
      )}

      {/* Student Override Hub Modal */}
      {overrideTarget && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto glass-premium rounded-2xl border border-white/[0.06] p-6 shadow-[0_8px_32px_rgba(0,0,0,0.5)]">
            <button
              onClick={() => setOverrideTarget(null)}
              className="absolute top-4 right-4 p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
            >
              <X className="w-4 h-4" />
            </button>
            <StudentOverrideHub initialStudentId={overrideTarget.user_id} initialStudentEmail={overrideTarget.email} />
          </div>
        </div>
      )}
    </div>
  );
}
