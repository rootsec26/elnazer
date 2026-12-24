import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import {
  Unlock, Search, AlertTriangle, CheckCircle, User,
  RefreshCw, Shield, Ban, X, Clock, Phone, GraduationCap,
  Fingerprint, Calendar, BarChart3, BookOpen, Video, Trophy,
  Flame, ChevronDown, UserCheck
} from "lucide-react";
import { isDeveloperEmail } from "../constants/developer";
import { ConfirmActionModal, CRITICAL_ACTIONS } from "./ui/ConfirmActionModal";
import toast from "react-hot-toast";

const DEVELOPER_EMAIL = "rootsec68@gmail.com";

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface StudentProfile {
  id: string;
  email: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
  academic_level: string | null;
  phone: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  is_banned: boolean;
  points: number;
  level: number;
  streak_days: number;
}

interface BanRecord {
  id: string;
  student_id: string;
  ban_type: string;
  ban_reason: string;
  banned_at: string;
  ban_expires_at: string | null;
  is_active: boolean;
  violation_count: number;
}

interface StudentStats {
  total_quizzes: number;
  avg_score: number;
  total_videos: number;
  completed_videos: number;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getGradeLabel(level: string | null): string {
  if (!level) return "N/A";
  const map: Record<string, string> = {
    Grade10: "1st Secondary",
    Grade11: "2nd Secondary",
    Grade12: "3rd Secondary",
    Azhari10: "Azhari 1st Secondary",
    Azhari11: "Azhari 2nd Secondary",
    Azhari12: "Azhari 3rd Secondary",
    Bac2: "Baccalaureate 2nd Secondary",
    Prep1: "1st Preparatory",
    Prep2: "2nd Preparatory",
    Prep3: "3rd Preparatory",
    "1st Secondary": "1st Secondary",
    "2nd Secondary": "2nd Secondary",
    "3rd Secondary": "3rd Secondary",
    "Azhari 1st Secondary": "Azhari 1st Secondary",
    "Azhari 2nd Secondary": "Azhari 2nd Secondary",
    "Azhari 3rd Secondary": "Azhari 3rd Secondary",
    "Baccalaureate 2nd Secondary": "Baccalaureate 2nd Secondary",
    "1st Preparatory": "1st Preparatory",
    "2nd Preparatory": "2nd Preparatory",
    "3rd Preparatory": "3rd Preparatory",
  };
  return map[level] || level;
}

function getBanTypeLabel(type: string): string {
  const map: Record<string, string> = {
    account_switching: "Account Switching",
    wrong_lecture_code: "Wrong Lecture Code",
    device_switching: "Device Switching",
    code_sharing: "Code Sharing",
    manual: "Manual (Admin)",
  };
  return map[type] || type;
}

function getTimeAgo(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = now - date;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "N/A";
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CriticalUnbanPanel() {
  const [allStudents, setAllStudents] = useState<StudentProfile[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showBannedOnly, setShowBannedOnly] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);
  const [bans, setBans] = useState<BanRecord[]>([]);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const [showBanConfirm, setShowBanConfirm] = useState(false);
  const [showUnbanConfirm, setShowUnbanConfirm] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState<number | "">(14);
  const [isPermanent, setIsPermanent] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const debouncedSearch = useDebounce(searchTerm, 300);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isDeveloperSelected =
    selectedStudent?.email?.toLowerCase() === DEVELOPER_EMAIL;

  const loadAllStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const { data: profiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, display_name, avatar_url, email, academic_level, created_at, is_banned, points, level, streak_days")
        .order("created_at", { ascending: false });

      if (profilesError) throw profilesError;

      if (!profiles || profiles.length === 0) {
        setAllStudents([]);
        return;
      }

      const userIds = profiles.map((p: any) => p.id);

      const { data: authRows } = await supabase.rpc("admin_all_users");
      const idSet = new Set(userIds);
      const authData = ((authRows || []) as any[]).filter((a: any) => idSet.has(a.user_id));

      const authMap = new Map<string, any>((authData || []).map((a: any) => [a.user_id, a]));

      const merged: StudentProfile[] = profiles.map((p: any) => {
        const auth = authMap.get(p.id);
        return {
          id: p.id,
          email: p.email || auth?.email || "",
          full_name: p.full_name || p.display_name || auth?.email || "Unknown",
          display_name: p.display_name,
          avatar_url: p.avatar_url,
          academic_level: p.academic_level || null,
          phone: auth?.phone || null,
          created_at: p.created_at || "",
          last_sign_in_at: auth?.last_sign_in_at || null,
          is_banned: p.is_banned || false,
          points: p.points || 0,
          level: p.level || 1,
          streak_days: p.streak_days || 0,
        };
      });

      setAllStudents(merged);
    } catch (err) {
      console.error("Error loading students:", err);
      toast.error("Failed to load student data");
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    loadAllStudents();
  }, [loadAllStudents]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
          searchInputRef.current && !searchInputRef.current.contains(e.target as Node)) {
        setSearchTerm("");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const loadStudentDetails = useCallback(async (student: StudentProfile) => {
    setLoadingDetails(true);
    setSelectedStudent(student);
    setSearchTerm("");
    try {
      const { data: bansData } = await supabase
        .from("student_bans")
        .select("*")
        .eq("student_id", student.id)
        .order("banned_at", { ascending: false });

      setBans(bansData || []);

      const [{ data: quizData }, { data: videoData }] = await Promise.all([
        supabase
          .from("quiz_attempts")
          .select("score, total_questions")
          .eq("user_id", student.id)
          .not("finished_at", "is", null),
        supabase
          .from("video_progress")
          .select("is_completed")
          .eq("user_id", student.id),
      ]);

      const totalQuizzes = quizData?.length || 0;
      let totalScore = 0;
      let totalQ = 0;
      (quizData || []).forEach((q: any) => {
        totalScore += q.score || 0;
        totalQ += q.total_questions || 1;
      });

      const totalVideos = videoData?.length || 0;
      const completedVideos = (videoData || []).filter((v: any) => v.is_completed).length;

      setStats({
        total_quizzes: totalQuizzes,
        avg_score: totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : 0,
        total_videos: totalVideos,
        completed_videos: completedVideos,
      });
    } catch (err) {
      console.error("Error loading student details:", err);
      setStats(null);
    } finally {
      setLoadingDetails(false);
    }
  }, []);

  const handleUnban = async () => {
    if (!selectedStudent || isDeveloperSelected) return;
    setActionLoading(true);
    try {
      const { error } = await supabase.rpc("unban_student", {
        p_student_id: selectedStudent.id,
      });
      if (error) throw error;

      toast.success(`${selectedStudent.full_name} has been unbanned`);
      setShowUnbanConfirm(false);
      setBanReason("");
      setBans([]);
      if (selectedStudent) {
        const updated = { ...selectedStudent, is_banned: false };
        setSelectedStudent(updated);
        setAllStudents((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to unban student");
    } finally {
      setActionLoading(false);
    }
  };

  const handleBan = async () => {
    if (!selectedStudent || isDeveloperSelected || !banReason.trim()) return;
    setActionLoading(true);
    try {
      const { data, error } = await supabase.rpc("admin_ban_student", {
        p_student_id: selectedStudent.id,
        p_reason: banReason.trim(),
        p_ban_type: "manual",
        p_duration_days: isPermanent ? null : (banDuration || 14),
      });
      if (error) throw error;

      if (data && !data.success) {
        throw new Error(data.message || "Ban failed");
      }

      toast.success(`${selectedStudent.full_name} has been banned`);
      setShowBanConfirm(false);
      setBanReason("");
      setIsPermanent(false);
      setBanDuration(14);

      if (selectedStudent) {
        const updated = { ...selectedStudent, is_banned: true };
        setSelectedStudent(updated);
        setAllStudents((prev) =>
          prev.map((s) => (s.id === updated.id ? updated : s))
        );
      }
      await loadStudentDetails(selectedStudent);
    } catch (err: any) {
      toast.error(err.message || "Failed to ban student");
    } finally {
      setActionLoading(false);
    }
  };

  const searchResults = allStudents.filter((s) => {
    const term = debouncedSearch.toLowerCase().trim();
    if (!term) return false;
    return (
      s.full_name?.toLowerCase().includes(term) ||
      s.email?.toLowerCase().includes(term) ||
      s.id?.toLowerCase().includes(term)
    );
  }).slice(0, 20);

  const bannedStudents = allStudents.filter((s) => s.is_banned);

  const activeBan = bans.find((b) => b.is_active);

  if (loadingStudents) {
    return (
      <div className="flex items-center justify-center py-24">
        <RefreshCw className="w-8 h-8 animate-spin text-amber-500 dark:text-amber-300" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="w-6 h-6 text-amber-500 dark:text-amber-300" />
            Student Audit & Access Management
          </h2>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Search student profiles, review performance, and manage account bans
          </p>
        </div>
        <button
          onClick={loadAllStudents}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-300 bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-xl hover:bg-white/10 dark:hover:bg-white/[0.06] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Search + Banned Toggle */}
      <div className="relative">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search by name, email, or user ID..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (selectedStudent && e.target.value) {
                  setSelectedStudent(null);
                  setBans([]);
                  setStats(null);
                }
              }}
              className="w-full pl-11 pr-4 py-3 bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-white/10 dark:hover:bg-white/[0.06] text-gray-400 dark:text-gray-500 hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            onClick={() => {
              setShowBannedOnly(!showBannedOnly);
              setSelectedStudent(null);
              setBans([]);
              setStats(null);
              setSearchTerm("");
            }}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium border transition-all ${
              showBannedOnly
                ? "bg-red-500/20 border-red-500/40 text-red-300"
                : "bg-white/5 border-white/10 text-gray-400 hover:border-white/20"
            }`}
          >
            <Ban className="w-4 h-4" />
            Show Banned Only
            {showBannedOnly && (
              <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-red-500/30 text-red-200">
                {bannedStudents.length}
              </span>
            )}
          </button>
        </div>

        {/* Autocomplete Dropdown */}
        {debouncedSearch && searchResults.length > 0 && !selectedStudent && (
          <div
            ref={dropdownRef}
            className="absolute top-full left-0 right-0 mt-2 z-50 overflow-hidden rounded-xl border border-white/10"
            style={{
              background: "rgba(10, 13, 18, 0.97)",
              backdropFilter: "blur(24px)",
              WebkitBackdropFilter: "blur(24px)",
              boxShadow: "0 8px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06)",
            }}
          >
            <div className="max-h-80 overflow-y-auto">
              {searchResults.map((s) => (
                <button
                  key={s.id}
                  onClick={() => loadStudentDetails(s)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/5 dark:hover:bg-white/[0.06] transition-colors border-b border-white/5 last:border-b-0"
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500/20 to-amber-600/10 flex items-center justify-center shrink-0 border border-white/10">
                    {s.avatar_url ? (
                      <img
                        src={s.avatar_url}
                        alt=""
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-amber-400 text-sm font-bold">
                        {getInitials(s.full_name)}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {s.full_name}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{s.email}</p>
                    <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {getGradeLabel(s.academic_level)}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {s.is_banned || isDeveloperEmail(s.email) ? (
                      isDeveloperEmail(s.email) ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/20">
                          <Shield className="w-3 h-3" />
                          Immune
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-red-500/20 text-red-300 border border-red-500/20">
                          <Ban className="w-3 h-3" />
                          Banned
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/20">
                        <UserCheck className="w-3 h-3" />
                        Active
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* No results */}
        {debouncedSearch && searchResults.length === 0 && !selectedStudent && (
          <div className="absolute top-full left-0 right-0 mt-2 z-50 rounded-xl border border-white/10 p-6 text-center" style={{
            background: "rgba(10, 13, 18, 0.97)",
            backdropFilter: "blur(24px)",
          }}>
            <Search className="w-8 h-8 mx-auto text-gray-600 dark:text-gray-400 mb-2" />
            <p className="text-sm text-gray-400 dark:text-gray-500">No students found</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Try a different search term</p>
          </div>
        )}
      </div>

      {/* Banned Only List */}
      {showBannedOnly && !selectedStudent && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
              <Ban className="w-4 h-4 text-red-400" />
              Banned Accounts
              <span className="text-xs text-gray-500 dark:text-gray-400">({bannedStudents.length})</span>
            </h3>
          </div>

          {bannedStudents.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-white/10 rounded-xl">
              <CheckCircle className="w-10 h-10 mx-auto mb-3 text-emerald-500" />
              <p className="text-gray-400 dark:text-gray-500 font-medium">No banned accounts</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">All accounts are currently active</p>
            </div>
          ) : (
            <div className="grid gap-2">
              {bannedStudents.map((s) => (
                <button
                  key={s.id}
                  onClick={() => loadStudentDetails(s)}
                  className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:bg-white/[0.06] hover:border-red-500/30 transition-all text-left"
                >
                  <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center shrink-0 border border-red-500/20">
                    {s.avatar_url ? (
                      <img src={s.avatar_url} alt="" className="w-full h-full rounded-full object-cover" loading="lazy" />
                    ) : (
                      <User className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{s.full_name}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 truncate">{s.email}</p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Show banned list hint when toggled but a student is selected */}
      {showBannedOnly && selectedStudent && (
        <div className="text-center py-3">
          <button
            onClick={() => setSelectedStudent(null)}
            className="text-sm text-amber-400 hover:text-amber-300 transition-colors"
          >
            &larr; Back to banned accounts list
          </button>
        </div>
      )}

      {/* Selected Student Audit Dashboard */}
      {selectedStudent && (
        <div className="space-y-5">
          {/* Part A: Header & Metadata Grid */}
          <div className="rounded-2xl border border-white/10 overflow-hidden" style={{
            background: "linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))",
          }}>
            {/* Developer Immunity Banner */}
            {isDeveloperSelected && (
              <div className="px-6 py-3 bg-blue-500/10 border-b border-blue-500/20 flex items-center gap-3">
                <Shield className="w-5 h-5 text-blue-400" />
                <div>
                  <p className="text-sm font-semibold text-blue-300">Developer Account (Immune)</p>
                  <p className="text-xs text-blue-400/70">
                    This account is locked from all ban/restriction actions
                  </p>
                </div>
              </div>
            )}

            <div className="p-6">
              <div className="flex items-start gap-5">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-500/30 to-amber-600/10 flex items-center justify-center shrink-0 border-2 border-amber-500/30">
                  {selectedStudent.avatar_url ? (
                    <img
                      src={selectedStudent.avatar_url}
                      alt=""
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-amber-400 text-xl font-bold">
                      {getInitials(selectedStudent.full_name)}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-bold text-white">{selectedStudent.full_name}</h3>
                  <p className="text-sm text-gray-400 dark:text-gray-500">{selectedStudent.email}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <GraduationCap className="w-3 h-3" />
                      {getGradeLabel(selectedStudent.academic_level)}
                    </span>
                    {selectedStudent.is_banned ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-500/20 text-red-300 border border-red-500/30">
                        <Ban className="w-3 h-3" />
                        Banned
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        <UserCheck className="w-3 h-3" />
                        Active
                      </span>
                    )}
                    {isDeveloperSelected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        <Shield className="w-3 h-3" />
                        Immune
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 text-xs mb-1">
                    <Phone className="w-3.5 h-3.5" />
                    Phone
                  </div>
                  <p className="text-sm text-white font-medium">
                    {selectedStudent.phone || "N/A"}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 text-xs mb-1">
                    <Fingerprint className="w-3.5 h-3.5" />
                    Account ID
                  </div>
                  <p className="text-xs text-white font-mono truncate" title={selectedStudent.id}>
                    {selectedStudent.id.slice(0, 12)}...
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 text-xs mb-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Registered
                  </div>
                  <p className="text-sm text-white font-medium">
                    {formatDate(selectedStudent.created_at)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5">
                  <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 text-xs mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    Last Login
                  </div>
                  <p className="text-sm text-white font-medium">
                    {formatDate(selectedStudent.last_sign_in_at)}
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">
                    {getTimeAgo(selectedStudent.last_sign_in_at)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Part B: Platform Performance Summary */}
          <div className="rounded-2xl border border-white/10 p-6" style={{
            background: "linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))",
          }}>
            <h3 className="text-sm font-semibold text-gray-300 flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              Platform Performance Summary
            </h3>
            {loadingDetails ? (
              <div className="flex items-center justify-center py-8">
                <RefreshCw className="w-6 h-6 animate-spin text-gray-500 dark:text-gray-400" />
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <BookOpen className="w-5 h-5 text-blue-400 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-white">{stats?.total_quizzes ?? "-"}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Quizzes Taken</p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <BarChart3 className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-white">
                    {stats ? `${stats.avg_score}%` : "-"}
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Avg Score</p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <Video className="w-5 h-5 text-blue-400 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-white">
                    {stats
                      ? stats.total_videos > 0
                        ? `${Math.round((stats.completed_videos / stats.total_videos) * 100)}%`
                        : "0%"
                      : "-"}
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Watch Rate</p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <Trophy className="w-5 h-5 text-amber-400 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-white">
                    {selectedStudent.points.toLocaleString()}
                  </p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Total XP</p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 text-center">
                  <Flame className="w-5 h-5 text-orange-400 mx-auto mb-2" />
                  <p className="text-2xl font-bold text-white">{selectedStudent.streak_days}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-wider">Streak</p>
                </div>
              </div>
            )}
          </div>

          {/* Part C: Ban Diagnostic & Status Panel */}
          <div className="rounded-2xl border overflow-hidden" style={{
            borderColor: activeBan ? "rgba(239,68,68,0.3)" : "rgba(16,185,129,0.3)",
          }}>
            {loadingDetails ? (
              <div className="flex items-center justify-center py-8">
                <RefreshCw className="w-6 h-6 animate-spin text-gray-500 dark:text-gray-400" />
              </div>
            ) : activeBan ? (
              /* Banned State - Red Panel */
              <div>
                <div className="px-6 py-4 bg-red-500/10 border-b border-red-500/20 flex items-center gap-3">
                  <Ban className="w-5 h-5 text-red-400" />
                  <div>
                    <p className="text-sm font-semibold text-red-300">Account Banned</p>
                    <p className="text-xs text-red-400/70">Active restriction detected</p>
                  </div>
                </div>
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Ban Type</p>
                      <p className="text-sm font-semibold text-white">
                        {getBanTypeLabel(activeBan.ban_type)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Banned At</p>
                      <p className="text-sm font-semibold text-white">
                        {formatDate(activeBan.banned_at)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                      <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Expires</p>
                      <p className="text-sm font-semibold text-white">
                        {activeBan.ban_expires_at
                          ? formatDate(activeBan.ban_expires_at)
                          : "Permanent"}
                      </p>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
                    <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">Ban Reason</p>
                    <p className="text-sm text-white">{activeBan.ban_reason}</p>
                  </div>
                  {isDeveloperSelected ? (
                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-3">
                      <Shield className="w-5 h-5 text-blue-400" />
                      <p className="text-sm text-blue-300">
                        Developer accounts are immune from all ban actions
                      </p>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowUnbanConfirm(true)}
                      disabled={actionLoading}
                      className="w-full py-3 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                      <Unlock className="w-4 h-4" />
                      Unban Student Account
                    </button>
                  )}
                </div>
              </div>
            ) : (
              /* Active State - Green Panel */
              <div>
                <div className="px-6 py-4 bg-emerald-500/10 border-b border-emerald-500/20 flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">Account Healthy</p>
                    <p className="text-xs text-emerald-400/70">No active restrictions</p>
                  </div>
                </div>
                <div className="p-6">
                  <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 mb-4">
                    <p className="text-sm text-gray-400 dark:text-gray-500">
                      This account has no active bans. All platform features are accessible.
                    </p>
                  </div>
                  {isDeveloperSelected ? (
                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center gap-3">
                      <Shield className="w-5 h-5 text-blue-400" />
                      <p className="text-sm text-blue-300">
                        Developer accounts are immune from all ban actions
                      </p>
                    </div>
                  ) : (
                    <button
                      onClick={() => setShowBanConfirm(true)}
                      className="w-full py-3 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Ban className="w-4 h-4" />
                      Apply Emergency Ban
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Inactive Ban History */}
            {!loadingDetails && bans.filter((b) => !b.is_active).length > 0 && (
              <div className="border-t border-white/5 px-6 py-4">
                <details className="group">
                  <summary className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 cursor-pointer hover:text-gray-300 transition-colors">
                    <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                    Ban History ({bans.filter((b) => !b.is_active).length} past bans)
                  </summary>
                  <div className="mt-3 space-y-2">
                    {bans.filter((b) => !b.is_active).map((b) => (
                      <div key={b.id} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.02] border border-white/5">
                        <div>
                          <p className="text-xs text-gray-400 dark:text-gray-500">{getBanTypeLabel(b.ban_type)}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{b.ban_reason}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-gray-400 dark:text-gray-500">{formatDate(b.banned_at)}</p>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-gray-500/20 text-gray-400 dark:text-gray-500 mt-1">
                            <CheckCircle className="w-2.5 h-2.5" />
                            Lifted
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Empty state when nothing is selected */}
      {!selectedStudent && !showBannedOnly && (
        <div className="text-center py-16 border border-dashed border-white/10 rounded-2xl">
          <Search className="w-12 h-12 text-gray-600 dark:text-gray-400 mx-auto mb-4" />
          <p className="text-gray-400 dark:text-gray-500 font-medium text-lg">Search for a student</p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto">
            Type a name, email, or user ID above to search for a student profile,
            then view their audit details and manage access.
          </p>
        </div>
      )}

      {/* Unban Confirmation Modal */}
      <ConfirmActionModal
        isOpen={showUnbanConfirm}
        onClose={() => setShowUnbanConfirm(false)}
        onConfirm={handleUnban}
        config={{
          actionType: "unban_user",
          actionLabel: "Unban Student",
          description: `Are you sure you want to restore access for ${selectedStudent?.full_name}? This will lift all active bans.`,
          confirmWord: "UNBAN",
          riskLevel: "high",
          targetIdentifier: selectedStudent?.full_name,
        }}
        isLoading={actionLoading}
      />

      {/* Ban Confirmation Modal with reason */}
      {showBanConfirm && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !actionLoading && setShowBanConfirm(false)} />
          <div className="relative bg-[#0b101b] rounded-2xl shadow-2xl dark:shadow-none border border-white/[0.06] w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-red-500/30 bg-red-500/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-red-500/20 text-red-400">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">Apply Emergency Ban</h3>
                    <p className="text-sm text-gray-400 dark:text-gray-500">CRITICAL RISK ACTION</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowBanConfirm(false)}
                  disabled={actionLoading}
                  className="p-2 rounded-lg hover:bg-white/5 dark:hover:bg-white/[0.06] transition-colors"
                >
                  <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                </button>
              </div>
            </div>
            <div className="px-6 py-4 space-y-4">
              <div className="flex items-start gap-3 p-3 bg-amber-500/10 rounded-lg border border-amber-500/30">
                <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-amber-300">This action requires manual confirmation</p>
                  <p className="text-amber-400/70 mt-1">
                    This will ban {selectedStudent?.full_name} from accessing the platform.
                  </p>
                </div>
              </div>

              <div className="p-3 bg-white/[0.03] rounded-lg border border-white/[0.06]">
                <p className="text-sm text-gray-400 dark:text-gray-500">
                  Target:{" "}
                  <span className="font-medium text-white">{selectedStudent?.full_name}</span>
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Ban Reason <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Enter the reason for this ban..."
                  rows={3}
                  disabled={actionLoading}
                  className="w-full px-4 py-3 rounded-lg border border-white/[0.06] bg-white/[0.03] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 text-sm transition-colors resize-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 mb-3">
                  <input
                    type="checkbox"
                    checked={isPermanent}
                    onChange={(e) => {
                      setIsPermanent(e.target.checked);
                      if (e.target.checked) setBanDuration("");
                    }}
                    className="w-4 h-4 rounded border-gray-600"
                  />
                  <span className="text-sm text-red-400 font-semibold">Permanent Ban</span>
                </label>
                {!isPermanent && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <input
                      type="number"
                      value={banDuration}
                      onChange={(e) => setBanDuration(e.target.value ? parseInt(e.target.value) : "")}
                      placeholder="14"
                      min={1}
                      max={365}
                      disabled={actionLoading}
                      className="w-24 px-3 py-2 rounded-lg border border-white/[0.06] bg-white/[0.03] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-500/50 text-sm"
                    />
                    <span className="text-sm text-gray-400 dark:text-gray-500">days</span>
                  </div>
                )}
              </div>
            </div>
            <div className="px-6 py-4 bg-white/[0.02] border-t border-white/[0.06]">
              <div className="flex items-center justify-end gap-3">
                <button
                  onClick={() => setShowBanConfirm(false)}
                  disabled={actionLoading}
                  className="px-4 py-2 text-sm font-medium text-gray-300 bg-white/[0.05] border border-white/[0.06] rounded-lg hover:bg-white/[0.08] transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBan}
                  disabled={actionLoading || !banReason.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {actionLoading ? (
                    <span className="flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Banning...
                    </span>
                  ) : (
                    "Apply Ban"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CriticalUnbanPanel;
