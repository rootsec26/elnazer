import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users, Search, RefreshCw, User, Mail, Phone,
  GraduationCap, AlertTriangle, BookOpen, Film,
  Calendar, Clock, ExternalLink,   ChevronDown,
  ChevronUp, Layers, Eye, Ban, Crown, CheckCircle,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { isDeveloperEmail } from "../constants/developer";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import toast from "react-hot-toast";

interface InactiveStudent {
  user_id: string;
  email: string;
  last_sign_in_at: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  academic_level: string | null;
}

interface CourseBacklog {
  course_id: string;
  course_title: string;
  total_videos: number;
  watched_videos: number;
  unwatched_videos: number;
}

interface FreeUnitBacklog {
  unit_name: string;
  secondary_level: string;
  total_items: number;
  completed_items: number;
  untouched_items: number;
}

interface StudentBacklog {
  student: InactiveStudent;
  inactivityDays: number;
  inactivityLabel: string;
  courseBacklogs: CourseBacklog[];
  totalUnwatched: number;
  freeBacklogs: FreeUnitBacklog[];
  totalUntouchedFree: number;
  expanded: boolean;
}

type SortKey = "inactivity" | "backlog";
type GradeFilter = "" | "1st Secondary" | "2nd Secondary" | "3rd Secondary" | "Azhari 1st Secondary" | "Azhari 2nd Secondary" | "Azhari 3rd Secondary" | "Baccalaureate 2nd Secondary" | "1st Preparatory" | "2nd Preparatory" | "3rd Preparatory";

function getInactivityLabel(lastSignIn: string | null): { days: number; label: string } {
  if (!lastSignIn) return { days: Infinity, label: "Never logged in" };
  const now = Date.now();
  const signIn = new Date(lastSignIn).getTime();
  const diffMs = now - signIn;
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (days < 7) return { days, label: `${days} day${days !== 1 ? 's' : ''}` };
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return { days, label: `غايب من ${weeks} أسبوع${weeks > 1 ? 'ين' : ''}` };
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return { days, label: `غايب من ${months} شهر${months > 1 ? 'ين' : ''}` };
  }
  const years = Math.floor(days / 365);
  return { days, label: `غايب من ${years} سنة${years > 1 ? 'ين' : ''}` };
}

function getInactiveColor(days: number): string {
  if (days >= 60) return "bg-red-50 text-red-600 border-red-200";
  if (days >= 30) return "bg-orange-50 text-orange-600 border-orange-200";
  if (days >= 14) return "bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-500/30";
  return "bg-yellow-50 text-yellow-600 border-yellow-200";
}

export function InactiveBacklogRadar() {
  const { adminRole } = useAuth();
  const { levelOptions } = useAcademicSystems();
  const isSuperAdmin = adminRole === "super_admin";

  const [students, setStudents] = useState<InactiveStudent[]>([]);
  const [backlogs, setBacklogs] = useState<Map<string, StudentBacklog>>(new Map());
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [error, setError] = useState("");

  const [gradeFilter, setGradeFilter] = useState<GradeFilter>("");
  const [sortKey, setSortKey] = useState<SortKey>("inactivity");
  const [searchQuery, setSearchQuery] = useState("");

  const [stats, setStats] = useState({
    totalInactive: 0,
    totalBacklogVideos: 0,
    totalBacklogFree: 0,
  });

  const fetchStudents = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError("");

    try {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const { data: authRows, error: authError } = await supabase
        .rpc("admin_all_users");

      if (authError) throw authError;

      const authData = (authRows || [])
        .filter(
          (r: any) =>
            r.user_role === "student" &&
            r.last_sign_in_at &&
            new Date(r.last_sign_in_at).getTime() < new Date(sevenDaysAgo).getTime()
        )
        .sort(
          (a: any, b: any) =>
            new Date(a.last_sign_in_at).getTime() - new Date(b.last_sign_in_at).getTime()
        );

      setStudents(authData);
    } catch (err: any) {
      console.error("[InactiveBacklogRadar] Failed to fetch students:", err);
      setError(err.message || "Failed to load student data");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  const fetchBacklogs = useCallback(async (studentList: InactiveStudent[]) => {
    if (studentList.length === 0) {
      setBacklogs(new Map());
      setStats({ totalInactive: 0, totalBacklogVideos: 0, totalBacklogFree: 0 });
      return;
    }

    setLoadingDetails(true);
    const studentIds = studentList.map((s) => s.user_id);

    try {
      const [{ data: enrollments }, { data: videoProgress }, { data: courseVideos }, { data: contentItems }, { data: contentProgress }] = await Promise.all([
        supabase
          .from("enrollments")
          .select("id, student_id, course_id, status, courses!inner(id, title)")
          .in("student_id", studentIds)
          .eq("status", "active"),
        supabase
          .from("video_progress")
          .select("user_id, video_id, course_id, is_completed")
          .in("user_id", studentIds),
        supabase
          .from("course_videos")
          .select("id, course_id, title"),
        supabase
          .from("content_items")
          .select("id, unit_id, title, units!inner(unit_name, secondary_level)"),
        supabase
          .from("content_progress")
          .select("user_id, content_id, content_type, is_completed")
          .in("user_id", studentIds)
          .eq("content_type", "video"),
      ]);

      const enrollData = enrollments || [];
      const vpData = videoProgress || [];
      const cvData = courseVideos || [];
      const ciData = contentItems || [];
      const cpData = contentProgress || [];

      const enrollmentsByStudent = new Map<string, typeof enrollData>();
      for (const e of enrollData) {
        const list = enrollmentsByStudent.get(e.student_id) || [];
        list.push(e);
        enrollmentsByStudent.set(e.student_id, list);
      }

      const vpByStudent = new Map<string, Set<string>>();
      for (const vp of vpData) {
        const set = vpByStudent.get(vp.user_id) || new Set();
        if (vp.is_completed) set.add(vp.video_id);
        vpByStudent.set(vp.user_id, set);
      }

      const courseVideosByCourse = new Map<string, { id: string; title: string }[]>();
      for (const cv of cvData) {
        const list = courseVideosByCourse.get(cv.course_id) || [];
        list.push(cv);
        courseVideosByCourse.set(cv.course_id, list);
      }

      const cpByStudent = new Map<string, Set<string>>();
      for (const cp of cpData) {
        const set = cpByStudent.get(cp.user_id) || new Set();
        if (cp.is_completed) set.add(cp.content_id);
        cpByStudent.set(cp.user_id, set);
      }

      const contentByUnit = new Map<string, { unit_name: string; secondary_level: string; items: { id: string; title: string }[] }>();
      for (const ci of ciData) {
        const unit = (ci as any).units;
        if (!unit) continue;
        const key = `${unit.secondary_level || ''}:${unit.unit_name || ''}`;
        let entry = contentByUnit.get(key);
        if (!entry) {
          entry = { unit_name: unit.unit_name || '', secondary_level: unit.secondary_level || '', items: [] };
          contentByUnit.set(key, entry);
        }
        entry.items.push({ id: ci.id, title: ci.title });
      }

      const newBacklogs = new Map<string, StudentBacklog>();
      let totalUnwatchedAll = 0;
      let totalUntouchedFreeAll = 0;

      for (const s of studentList) {
        const studentEnrollments = enrollmentsByStudent.get(s.user_id) || [];
        const completedVideos = vpByStudent.get(s.user_id) || new Set();
        const completedContent = cpByStudent.get(s.user_id) || new Set();

        const courseBacklogs: CourseBacklog[] = [];
        let studentUnwatched = 0;

        for (const enr of studentEnrollments) {
          const cVideos = courseVideosByCourse.get(enr.course_id) || [];
          const watched = cVideos.filter((cv) => completedVideos.has(cv.id)).length;
          const unwatched = cVideos.length - watched;
          if (cVideos.length > 0) {
            courseBacklogs.push({
              course_id: enr.course_id,
              course_title: (enr as any).courses?.title || "Unknown Course",
              total_videos: cVideos.length,
              watched_videos: watched,
              unwatched_videos: unwatched,
            });
            studentUnwatched += unwatched;
          }
        }

        const freeBacklogs: FreeUnitBacklog[] = [];
        let studentUntouchedFree = 0;

        for (const [key, unit] of contentByUnit) {
          const completed = unit.items.filter((item) => completedContent.has(item.id)).length;
          const untouched = unit.items.length - completed;
          if (unit.items.length > 0) {
            freeBacklogs.push({
              unit_name: unit.unit_name,
              secondary_level: unit.secondary_level,
              total_items: unit.items.length,
              completed_items: completed,
              untouched_items: untouched,
            });
            studentUntouchedFree += untouched;
          }
        }

        totalUnwatchedAll += studentUnwatched;
        totalUntouchedFreeAll += studentUntouchedFree;

        const { days, label } = getInactivityLabel(s.last_sign_in_at);

        newBacklogs.set(s.user_id, {
          student: s,
          inactivityDays: days,
          inactivityLabel: label,
          courseBacklogs,
          totalUnwatched: studentUnwatched,
          freeBacklogs,
          totalUntouchedFree: studentUntouchedFree,
          expanded: false,
        });
      }

      setBacklogs(newBacklogs);
      setStats({
        totalInactive: studentList.length,
        totalBacklogVideos: totalUnwatchedAll,
        totalBacklogFree: totalUntouchedFreeAll,
      });
    } catch (err: any) {
      console.error("[InactiveBacklogRadar] Failed to fetch backlogs:", err);
      toast.error("Failed to load backlog data for some students");
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  useEffect(() => {
    if (isSuperAdmin) {
      fetchStudents();
    }
  }, [isSuperAdmin, fetchStudents]);

  useEffect(() => {
    if (students.length > 0) {
      fetchBacklogs(students);
    }
  }, [students, fetchBacklogs]);

  const toggleExpand = useCallback((userId: string) => {
    setBacklogs((prev) => {
      const next = new Map(prev);
      const entry = next.get(userId);
      if (entry) {
        next.set(userId, { ...entry, expanded: !entry.expanded });
      }
      return next;
    });
  }, []);

  const filteredStudents = useMemo(() => {
    let list = students;

    if (gradeFilter) {
      list = list.filter((s) => s.academic_level === gradeFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.email?.toLowerCase().includes(q) ||
          s.first_name?.toLowerCase().includes(q) ||
          s.last_name?.toLowerCase().includes(q) ||
          `${s.first_name || ''} ${s.last_name || ''}`.toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => {
      const ba = backlogs.get(a.user_id);
      const bb = backlogs.get(b.user_id);

      if (sortKey === "backlog") {
        const ca = ba?.totalUnwatched || 0;
        const cb = bb?.totalUnwatched || 0;
        return cb - ca;
      }

      const da = ba?.inactivityDays ?? Infinity;
      const db = bb?.inactivityDays ?? Infinity;
      return db - da;
    });
  }, [students, gradeFilter, searchQuery, sortKey, backlogs]);

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-20 h-20 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mb-6">
          <Ban className="w-10 h-10 text-red-400" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">Access Denied</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-md">Only Super Administrators can access the Inactive Students & Backlog Radar.</p>
      </div>
    );
  }

  const formatName = (s: InactiveStudent) => {
    if (s.first_name || s.last_name) return `${s.first_name || ''} ${s.last_name || ''}`.trim();
    return s.email?.split('@')[0] || 'Unknown';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-red-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">Inactive Students & Backlog Radar</h2>
          <p className="text-sm text-slate-400 dark:text-slate-500">Students inactive for &gt;7 days — رادار الطلبة الغائبين والمراكمات</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Inactive Students</p>
          <p className="text-2xl font-bold text-red-500">{stats.totalInactive}</p>
        </div>
        <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Unwatched Course Videos</p>
          <p className="text-2xl font-bold text-amber-500 dark:text-amber-300">{stats.totalBacklogVideos}</p>
        </div>
        <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Untouched Free Content</p>
          <p className="text-2xl font-bold text-blue-500">{stats.totalBacklogFree}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full pl-10 pr-4 py-2.5 border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition-colors"
          />
        </div>
        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value as GradeFilter)}
          className="px-3 py-2.5 border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition-colors"
        >
          <option value="">All Grades</option>
          {levelOptions.map((level) => (
            <option key={level.value} value={level.value}>{level.en}</option>
          ))}
        </select>
        <select
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="px-3 py-2.5 border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition-colors"
        >
          <option value="inactivity">Most Inactive First</option>
          <option value="backlog">Highest Backlog First</option>
        </select>
        <button
          onClick={() => { fetchStudents(); }}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-600 dark:text-slate-400 bg-white dark:bg-[#131c2e] hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-200 dark:border-blue-400/30 border-t-blue-600" />
        </div>
      ) : error ? (
        <div className="text-center py-12 text-red-500">
          <AlertTriangle className="w-12 h-12 mx-auto mb-3" />
          <p>{error}</p>
        </div>
      ) : filteredStudents.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-600 dark:text-slate-400 mb-2">
            {searchQuery || gradeFilter ? "No students match your filters" : "All students are active!"}
          </h3>
          <p className="text-sm text-slate-400 dark:text-slate-500">
            {searchQuery || gradeFilter ? "Try adjusting your search or filter criteria" : "Every student has logged in within the last 7 days."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStudents.map((s) => {
            const backlog = backlogs.get(s.user_id);
            if (!backlog) return null;
            const inactiveColor = getInactiveColor(backlog.inactivityDays);
            const name = formatName(s);

            return (
              <div
                key={s.user_id}
                className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-xl overflow-hidden hover:border-slate-200 dark:hover:border-white/10 transition-all"
              >
                <div
                  className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 cursor-pointer"
                  onClick={() => toggleExpand(s.user_id)}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-red-50 border border-red-100 flex items-center justify-center text-red-500 font-bold text-sm shrink-0">
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-slate-800 dark:text-slate-100 font-semibold text-sm truncate">{name}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400 dark:text-slate-500">
                        <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{s.email || '—'}</span>
                        {s.phone && (
                          <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{s.phone}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {s.academic_level && (
                      <span className="flex items-center gap-1 px-2 py-1 text-[10px] font-medium text-blue-600 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-400/30 rounded-full">
                        <GraduationCap className="w-3 h-3" />
                        {s.academic_level}
                      </span>
                    )}

                    <span className={`flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold rounded-full border ${inactiveColor}`}>
                      <Clock className="w-3 h-3" />
                      {backlog.inactivityLabel}
                    </span>

                    {backlog.totalUnwatched > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-full">
                        <Film className="w-3 h-3" />
                        {backlog.totalUnwatched} Muraakam
                      </span>
                    )}

                    {backlog.totalUntouchedFree > 0 && (
                      <span className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-medium text-blue-600 bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-400/30 rounded-full">
                        <BookOpen className="w-3 h-3" />
                        {backlog.totalUntouchedFree} Free
                      </span>
                    )}
                  </div>

                  <button className="text-gray-500 dark:text-gray-400 hover:text-gold transition-colors shrink-0">
                    {backlog.expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {backlog.expanded && (
                  <div className="px-4 pb-4 border-t border-white/[0.06] pt-3 space-y-4">
                    {loadingDetails ? (
                      <div className="flex items-center justify-center py-4">
                        <RefreshCw className="w-5 h-5 animate-spin text-gold" />
                      </div>
                    ) : (
                      <>
                        {backlog.courseBacklogs.length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold text-amber-400 mb-2 flex items-center gap-1.5">
                              <Film className="w-3.5 h-3.5" />
                              Paid Courses Backlog — المراكمات في الكورسات المدفوعة
                            </h4>
                            <div className="space-y-1.5">
                              {backlog.courseBacklogs.map((cb) => (
                                <div key={cb.course_id} className="flex items-center justify-between px-3 py-2 bg-white/[0.02] rounded-lg border border-white/[0.06]">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Layers className="w-3.5 h-3.5 text-amber-400/70 shrink-0" />
                                    <span className="text-sm text-gray-300 truncate">{cb.course_title}</span>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-xs text-gray-500 dark:text-gray-400">{cb.watched_videos}/{cb.total_videos} watched</span>
                                    {cb.unwatched_videos > 0 && (
                                      <span className="text-xs font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                                        {cb.unwatched_videos} unwatched
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {backlog.freeBacklogs.filter((fb) => fb.untouched_items > 0).length > 0 && (
                          <div>
                            <h4 className="text-xs font-semibold text-blue-400 mb-2 flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5" />
                              Free Units Backlog — المراكمات في المحتوى المجاني
                            </h4>
                            <div className="space-y-1.5">
                              {backlog.freeBacklogs.filter((fb) => fb.untouched_items > 0).map((fb, i) => (
                                <div key={i} className="flex items-center justify-between px-3 py-2 bg-white/[0.02] rounded-lg border border-white/[0.06]">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Layers className="w-3.5 h-3.5 text-blue-400/70 shrink-0" />
                                    <span className="text-sm text-gray-300 truncate">{fb.unit_name}</span>
                                    {fb.secondary_level && (
                                      <span className="text-[10px] text-gray-500 dark:text-gray-400">({fb.secondary_level})</span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-xs text-gray-500 dark:text-gray-400">{fb.completed_items}/{fb.total_items} done</span>
                                    {fb.untouched_items > 0 && (
                                      <span className="text-xs font-medium text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full">
                                        {fb.untouched_items} untouched
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {backlog.courseBacklogs.length === 0 && backlog.freeBacklogs.filter((fb) => fb.untouched_items > 0).length === 0 && (
                          <div className="text-center py-4">
                            <CheckCircle className="w-8 h-8 text-green-400/50 mx-auto mb-2" />
                            <p className="text-sm text-gray-500 dark:text-gray-400">No backlog detected for this student.</p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default InactiveBacklogRadar;
