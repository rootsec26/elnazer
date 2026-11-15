import { useState, useEffect, useCallback, useMemo, memo } from "react";
import {
  Users, Mail, GraduationCap, Search, RefreshCw,
  User, Shield, Lock, ChevronUp,
  BrainCircuit, Play, FileText, BarChart3, Trophy,
  X, CheckCircle2, AlertCircle, Clock, BookOpen,
  Film, Download, TrendingUp, Activity,
  Sparkles, ChevronDown, Smartphone,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useStudentDetailedAnalytics } from "../hooks/useStudentDetailedAnalytics";
import { VirtualList } from "./VirtualList";
import { StudentOverrideHub } from "./StudentOverrideHub";
import { isDeveloperEmail, DEVELOPER_EMAIL } from "../constants/developer";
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
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 bg-white dark:bg-[#0B1530] hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg border border-slate-200 dark:border-white/10 hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-300"
          >
            <X className="w-3.5 h-3.5" />
            Close Details
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* QUIZZES SECTION */}
          <div className="bg-white dark:bg-[#0B1530] rounded-xl overflow-hidden border border-slate-100 dark:border-white/10">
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

const ROW_HEIGHT = 57;
const COL_TEMPLATE_SUPER = "200px minmax(160px,1fr) 90px 90px 90px 110px 130px";
const COL_TEMPLATE_REGULAR = "200px 90px 90px 90px 110px 130px";

function getColTemplate(isSuper: boolean) {
  return isSuper ? COL_TEMPLATE_SUPER : COL_TEMPLATE_REGULAR;
}

const StudentRow = memo(function StudentRow({
  profile,
  stats,
  isSuperAdmin,
  isAdmin,
  totalCounts,
  expandedStudentId,
  handleAnalyze,
  handleOverride,
}: {
  profile: StudentProfile;
  stats?: StudentAggregateStats;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  totalCounts: { totalQuizzes: number; totalVideos: number; totalFiles: number };
  expandedStudentId: string | null;
  handleAnalyze: (id: string) => void;
  handleOverride?: (profile: StudentProfile) => void;
}) {
  return (
    <div
      className="grid items-center px-4 border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors"
      style={{ gridTemplateColumns: getColTemplate(isSuperAdmin), height: ROW_HEIGHT }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold rounded-full w-10 h-10 flex items-center justify-center shrink-0">
          <span className="text-sm">
            {(profile.first_name?.[0] || profile.last_name?.[0] || '?').toUpperCase()}
          </span>
        </div>
        <div className="min-w-0">
          <div className="font-bold text-slate-900 dark:text-slate-100 text-base truncate">
            {profile.first_name && profile.last_name
              ? `${profile.first_name} ${profile.last_name}`
              : profile.first_name || profile.last_name || "N/A"}
          </div>
          {!isSuperAdmin && <div className="text-[10px] text-gray-500 dark:text-gray-400">Student</div>}
        </div>
      </div>

      {isSuperAdmin && (
        <div className="min-w-0">
          <a href={`mailto:${profile.email}`} className="text-slate-600 dark:text-slate-400 font-mono text-sm hover:text-amber-600 dark:hover:text-amber-300 hover:underline truncate block">
            {profile.email}
          </a>
        </div>
      )}

      <div className="flex flex-col items-center gap-1">
        <ProgressRing percentage={stats?.average_quiz_score || 0} size={32} strokeWidth={2.5} />
        <span className="text-[10px] text-gray-500 dark:text-gray-400">{stats?.total_quizzes_taken || 0} quizzes</span>
      </div>

      <div className="flex flex-col items-center gap-1">
        <ProgressRing
          percentage={totalCounts.totalVideos > 0 ? ((stats?.total_videos_watched || 0) / totalCounts.totalVideos) * 100 : 0}
          size={32} strokeWidth={2.5} color="#3B82F6"
        />
        <span className="text-[10px] text-gray-500 dark:text-gray-400">{stats?.total_videos_watched || 0} / {totalCounts.totalVideos}</span>
      </div>

      <div className="flex flex-col items-center gap-1">
        <ProgressRing
          percentage={totalCounts.totalFiles > 0 ? ((stats?.total_files_opened || 0) / totalCounts.totalFiles) * 100 : 0}
          size={32} strokeWidth={2.5} color="#10B981"
        />
        <span className="text-[10px] text-gray-500 dark:text-gray-400">{stats?.total_files_opened || 0} / {totalCounts.totalFiles}</span>
      </div>

      <div>
        {(() => {
          const displayLevel = isDeveloperEmail(profile.email) ? 'Developer' : (profile.academic_level || null);
          return displayLevel ? (
            <span className={`inline-flex items-center px-3 py-1 rounded-full font-semibold text-xs border ${
              isDeveloperEmail(profile.email)
                ? 'bg-blue-50 text-blue-700 border-blue-100'
                : 'bg-indigo-50 text-indigo-700 border-indigo-100'
            }`}>
              {displayLevel}
            </span>
          ) : (
            <span className="text-[10px] text-gray-500 dark:text-gray-400 italic">Not set</span>
          );
        })()}
      </div>

      <div className="flex justify-center gap-1.5">
        {isSuperAdmin ? (
          <button
            onClick={() => handleAnalyze(profile.user_id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ${
              expandedStudentId === profile.user_id
                ? 'bg-gold/20 text-gold border border-gold/30 shadow-[0_0_12px_rgba(226,183,85,0.08)]'
                : 'bg-white/[0.03] text-gray-400 border border-white/[0.06] hover:bg-gold/10 hover:text-gold hover:border-gold/30'
            }`}
            title="Full student analysis"
          >
            {expandedStudentId === profile.user_id ? (
              <><ChevronUp className="w-3.5 h-3.5" /> Close</>
            ) : (
              <><BarChart3 className="w-3.5 h-3.5" /> Full Analysis</>
            )}
          </button>
        ) : null}
        {isAdmin && handleOverride && !isDeveloperEmail(profile.email) && (
          <button
            onClick={() => handleOverride(profile)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 bg-white/[0.03] text-gray-400 dark:text-gray-500 border border-white/[0.06] hover:bg-blue-500/10 hover:text-blue-400 hover:border-blue-500/30"
            title="Student override options"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Override
          </button>
        )}
        {!isSuperAdmin && !isAdmin && (
          <span className="text-[10px] text-gray-600 dark:text-gray-400 italic">No actions</span>
        )}
      </div>
    </div>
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
          .select("id, full_name, display_name, academic_level, avatar_url, updated_at")
          .order("updated_at", { ascending: false }),
        supabase
          .from("all_users_view")
          .select("user_id, email, first_name, last_name, last_sign_in_at, registered_at")
          .eq("user_role", "student"),
        Promise.all([
          fetchTotalCounts(),
          fetchAllStudentsAggregateStats(),
        ]),
      ]);

      if (profilesError) throw profilesError;

      // If all_users_view fails, try to get auth data differently
      let authUsers: any[] = [];
      if (!authError && authData) {
        authUsers = authData;
      }

      // Combine profiles with auth data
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
        };
      });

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

  const filteredStudents = useMemo(() => students.filter(({ profile }) => {
    const fullName = `${profile.first_name || ""} ${profile.last_name || ""}`.toLowerCase();
    const matchesSearch = isSuperAdmin
      ? fullName.includes(searchTerm.toLowerCase()) ||
        profile.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        profile.student_phone?.includes(searchTerm) ||
        profile.parent_phone?.includes(searchTerm)
      : fullName.includes(searchTerm.toLowerCase());
    const matchesLevel = !filterLevel || profile.academic_level === filterLevel;
    return matchesSearch && matchesLevel;
  }), [students, searchTerm, filterLevel, isSuperAdmin]);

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
          className="flex items-center gap-2 px-4 py-2 text-sm text-slate-500 dark:text-slate-400 hover:text-blue-600 bg-white dark:bg-[#0B1530] hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg border border-slate-200 dark:border-white/10 hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-300"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Overview Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#0B1530] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Total Students</span>
            <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10">
              <Users className="w-3.5 h-3.5 text-blue-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.totalStudents}</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Registered on platform</div>
        </div>

        <div className="bg-white dark:bg-[#0B1530] rounded-xl p-4 border border-slate-100 dark:border-white/10">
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

        <div className="bg-white dark:bg-[#0B1530] rounded-xl p-4 border border-slate-100 dark:border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Avg Video Watch Rate</span>
            <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10">
              <Play className="w-3.5 h-3.5 text-indigo-500" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-800 dark:text-slate-100">{overallStats.avgVideoWatchRate}%</div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Of total {totalCounts.totalVideos} videos</div>
        </div>

        <div className="bg-white dark:bg-[#0B1530] rounded-xl p-4 border border-slate-100 dark:border-white/10">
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

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isSuperAdmin ? "Search by name, email, or phone..." : "Search by student name only..."}
            className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-white/10 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 pl-10 font-medium shadow-sm dark:shadow-none w-full text-sm"
          />
        </div>
        <select
          value={filterLevel}
          onChange={(e) => setFilterLevel(e.target.value)}
          className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 font-medium shadow-sm dark:shadow-none text-sm"
        >
          <option value="">All Levels</option>
          {academicLevels.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </div>

      {/* Results count */}
      {searchTerm || filterLevel ? (
        <div className="text-xs text-slate-400 dark:text-slate-500">
          Showing {filteredStudents.length} of {students.length} students
        </div>
      ) : null}

      {/* Premium Data Table — Virtualized */}
      <div className="overflow-hidden rounded-xl border border-slate-100 dark:border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full text-sm luxury-table">
            <thead>
              <tr className="bg-gradient-to-r from-blue-50/50 via-white dark:via-white/[0.05] to-transparent border-b border-slate-100 dark:border-white/10"
                style={{ gridTemplateColumns: getColTemplate(isSuperAdmin), display: 'grid' }}>
                <th className="px-4 py-3.5 text-left font-semibold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    Student
                  </div>
                </th>
                {isSuperAdmin && (
                  <th className="px-4 py-3.5 text-left font-semibold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                    <div className="flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      Email
                    </div>
                  </th>
                )}
                <th className="px-4 py-3.5 text-center font-semibold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <div className="flex items-center justify-center gap-1.5">
                    <BrainCircuit className="w-3.5 h-3.5" />
                    Quiz Avg
                  </div>
                </th>
                <th className="px-4 py-3.5 text-center font-semibold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <div className="flex items-center justify-center gap-1.5">
                    <Play className="w-3.5 h-3.5" />
                    Videos
                  </div>
                </th>
                <th className="px-4 py-3.5 text-center font-semibold text-slate-500 dark:text-slate-400 text-xs uppercase tracking-wider">
                  <div className="flex items-center justify-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Files
                  </div>
                </th>
                <th className="px-4 py-3.5 text-left font-semibold text-gray-300 text-xs uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5" />
                    Level
                  </div>
                </th>
                <th className="px-4 py-3.5 text-center font-semibold text-gray-300 text-xs uppercase tracking-wider">
                  <div className="flex items-center justify-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" />
                    Actions
                  </div>
                </th>
              </tr>
            </thead>
          </table>

          {filteredStudents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12">
              <Search className="w-6 h-6 text-gray-600 dark:text-gray-400" />
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {students.length === 0
                  ? "No students found. Students will appear here after they register with complete profiles."
                  : "No students match your search criteria."}
              </p>
            </div>
          ) : (
            <VirtualList
              items={filteredStudents}
              itemHeight={ROW_HEIGHT}
              containerHeight={500}
              keyExtractor={(item: StudentRowData) => item.profile.user_id}
              renderItem={({ profile, stats }: StudentRowData) => (
                <StudentRow
                  profile={profile}
                  stats={stats}
                  isSuperAdmin={isSuperAdmin}
                  isAdmin={isAdmin}
                  totalCounts={totalCounts}
                  expandedStudentId={expandedStudentId}
                  handleAnalyze={handleAnalyze}
                  handleOverride={handleOverride}
                />
              )}
            />
          )}
        </div>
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
