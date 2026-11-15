import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { isDeveloperEmail } from "../constants/developer";
import { ConfirmActionModal, ConfirmActionConfig } from "./ui/ConfirmActionModal";
import toast from "react-hot-toast";
import {
  Shield, Search, User, BookOpen, Ban, CheckCircle, X,
  RefreshCw, Crown, AlertTriangle, Settings, Globe, Lock,
  LogOut, Monitor, Eye, ChevronDown, ChevronUp, ToggleLeft,
  ToggleRight, Mail, Fingerprint, Film, FileText, HelpCircle,
  ExternalLink, Zap, Download
} from "lucide-react";

interface StudentProfile {
  id: string;
  email: string | null;
  full_name: string | null;
  academic_level: string | null;
}

interface StudentEnrollment {
  id: string;
  course_id: string;
  course_title: string;
  status: string;
  created_at: string;
}

interface VideoProgress {
  id: string;
  video_id: string;
  course_id: string;
  title: string;
  progress_seconds: number;
  duration_seconds: number | null;
  is_completed: boolean;
  last_watched_at: string | null;
}

interface ContentRestriction {
  id: string;
  content_id: string;
  content_type: string;
  is_blocked: boolean;
}

interface SystemSetting {
  id: string;
  key: string;
  value: any;
  label: string | null;
  description: string | null;
}

interface Course {
  id: string;
  title: string;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function SuperAdminControlPanel() {
  const { user, adminRole, displayName } = useAuth();
  const isSuperAdmin = adminRole === "super_admin" || isDeveloperEmail(user?.email || null);

  // Student search
  const [searchTerm, setSearchTerm] = useState("");
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentProfile | null>(null);

  // Enrollments
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [enrollLoading, setEnrollLoading] = useState(false);

  // Video progress (free content)
  const [videoProgress, setVideoProgress] = useState<VideoProgress[]>([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [showFreeContent, setShowFreeContent] = useState(false);

  // Restrictions
  const [restrictions, setRestrictions] = useState<Map<string, ContentRestriction>>(new Map());
  const [restrictionLoading, setRestrictionLoading] = useState(false);

  // Courses for grant/revoke
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [grantRevokeLoading, setGrantRevokeLoading] = useState(false);

  // Device session flush
  const [sessionCount, setSessionCount] = useState<number | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);

  // System settings
  const [systemSettings, setSystemSettings] = useState<Map<string, SystemSetting>>(new Map());
  const [settingsLoading, setSettingsLoading] = useState(false);

  // Mass Operations - Activation Codes
  const [codeCourseId, setCodeCourseId] = useState("");
  const [codeCount, setCodeCount] = useState(50);
  const [isGeneratingCodes, setIsGeneratingCodes] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState<string[]>([]);

  // Mass Operations - Academic Year Promotion
  const [promotionResult, setPromotionResult] = useState<string | null>(null);
  const [isPromoting, setIsPromoting] = useState(false);

  // Confirm modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    config: ConfirmActionConfig;
    onConfirm: () => Promise<void>;
  }>({ isOpen: false, config: {} as ConfirmActionConfig, onConfirm: async () => {} });

  // Accordion state
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    inspector: true,
    grant: false,
    devices: false,
    settings: false,
    massOps: false,
  });

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Load courses on mount
  useEffect(() => {
    if (isSuperAdmin) {
      loadCourses();
      loadSystemSettings();
    }
  }, [isSuperAdmin]);

  const loadCourses = async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("id, title")
      .order("title");
    if (!error && data) {
      setAllCourses(data);
    }
  };

  const loadSystemSettings = async () => {
    setSettingsLoading(true);
    const { data, error } = await supabase
      .from("system_settings")
      .select("*");
    if (!error && data) {
      const map = new Map<string, SystemSetting>();
      data.forEach((s: SystemSetting) => map.set(s.key, s));
      setSystemSettings(map);
    }
    setSettingsLoading(false);
  };

  // Student search - uses profiles table
  const handleSearch = useCallback(async () => {
    if (!searchTerm.trim()) return;
    setSearching(true);
    setSelectedStudent(null);
    setEnrollments([]);
    setVideoProgress([]);
    setRestrictions(new Map());
    setSessionCount(null);

    const term = searchTerm.trim().toLowerCase();

    // Search by email, full_name, or id
    let query = supabase
      .from("profiles")
      .select("id, email, full_name, academic_level");

    if (term.includes("@")) {
      query = query.ilike("email", `%${term}%`);
    } else if (term.length === 36 && term.includes("-")) {
      query = query.eq("id", term);
    } else {
      query = query.ilike("full_name", `%${term}%`);
    }

    const { data, error } = await query.limit(20);

    if (error) {
      toast.error("Search failed. Please try again.");
      setSearching(false);
      return;
    }

    if (!data || data.length === 0) {
      toast.error("No student found with that search term");
      setSearching(false);
      return;
    }

    // Pick first result
    const profile = data[0] as StudentProfile;
    setSelectedStudent(profile);
    setSearching(false);

    // Load all student data
    loadStudentData(profile.id);
  }, [searchTerm]);

  const loadStudentData = async (studentId: string) => {
    // Load enrollments
    setEnrollLoading(true);
    const { data: enrollData, error: enrollError } = await supabase
      .from("enrollments")
      .select("id, course_id, status, created_at, courses!inner(title)")
      .eq("student_id", studentId);

    if (!enrollError && enrollData) {
      setEnrollments(
        enrollData.map((e: any) => ({
          id: e.id,
          course_id: e.course_id,
          course_title: e.courses?.title || "Unknown Course",
          status: e.status,
          created_at: e.created_at,
        }))
      );
    }
    setEnrollLoading(false);

    // Load video progress
    setProgressLoading(true);
    const { data: progressData, error: progressError } = await supabase
      .from("video_progress")
      .select("id, video_id, course_id, progress_seconds, duration_seconds, is_completed, last_watched_at, course_videos!inner(title)")
      .eq("user_id", studentId)
      .order("last_watched_at", { ascending: false });

    if (!progressError && progressData) {
      setVideoProgress(
        progressData.map((p: any) => ({
          id: p.id,
          video_id: p.video_id,
          course_id: p.course_id,
          title: p.course_videos?.title || "Unknown Video",
          progress_seconds: p.progress_seconds,
          duration_seconds: p.duration_seconds,
          is_completed: p.is_completed,
          last_watched_at: p.last_watched_at,
        }))
      );
    }
    setProgressLoading(false);

    // Load restrictions
    loadRestrictions(studentId);

    // Load session count
    loadSessionCount(studentId);
  };

  const loadRestrictions = async (studentId: string) => {
    setRestrictionLoading(true);
    const { data, error } = await supabase
      .from("user_content_restrictions")
      .select("*")
      .eq("user_id", studentId);

    if (!error && data) {
      const map = new Map<string, ContentRestriction>();
      data.forEach((r: ContentRestriction) => {
        map.set(`${r.content_type}:${r.content_id}`, r);
      });
      setRestrictions(map);
    }
    setRestrictionLoading(false);
  };

  const loadSessionCount = async (studentId: string) => {
    setSessionLoading(true);
    const { data, error } = await supabase
      .rpc("get_student_session_count", { p_student_id: studentId });

    if (!error && data?.success) {
      setSessionCount(data.active_session_count);
    } else {
      // Fallback: count directly
      const { count } = await supabase
        .from("user_sessions")
        .select("*", { count: "exact", head: true })
        .eq("user_id", studentId)
        .eq("is_active", true);
      setSessionCount(count || 0);
    }
    setSessionLoading(false);
  };

  // Toggle content restriction via upsert
  const handleToggleRestriction = async (
    contentId: string,
    contentType: string,
    currentlyBlocked: boolean,
    courseTitle?: string
  ) => {
    if (!selectedStudent) return;

    try {
      const { error } = await supabase
        .from("user_content_restrictions")
        .upsert({
          user_id: selectedStudent.id,
          content_id: contentId,
          content_type: contentType as any,
          restricted_by: user!.id,
          is_blocked: !currentlyBlocked,
        }, {
          onConflict: 'user_id, content_id, content_type',
          ignoreDuplicates: false,
        });

      if (error) throw error;

      // Reload restrictions to refresh local state
      await loadRestrictions(selectedStudent.id);
      toast.success(
        currentlyBlocked
          ? `Access restored for "${courseTitle || contentId}"`
          : `Content blocked for "${courseTitle || contentId}"`
      );
    } catch (err: any) {
      toast.error("Failed to update restriction: " + err.message);
    }
  };

  // Grant course access
  const handleGrantAccess = async () => {
    if (!selectedStudent || !selectedCourseId) {
      toast.error("Please select a student and a course");
      return;
    }

    setGrantRevokeLoading(true);
    const course = allCourses.find((c) => c.id === selectedCourseId);
    const courseTitle = course?.title || "this course";

    try {
      // Check if enrollment already exists
      const { data: existing } = await supabase
        .from("enrollments")
        .select("id, status")
        .eq("student_id", selectedStudent.id)
        .eq("course_id", selectedCourseId)
        .maybeSingle();

      if (existing) {
        if (existing.status === "active") {
          toast.error("Student is already enrolled in this course");
          setGrantRevokeLoading(false);
          return;
        }
        // Reactivate
        const { error } = await supabase
          .from("enrollments")
          .update({ status: "active", updated_at: new Date().toISOString() })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        // Insert new enrollment
        const { error } = await supabase
          .from("enrollments")
          .insert({
            student_id: selectedStudent.id,
            course_id: selectedCourseId,
            status: "active",
          });
        if (error) throw error;
      }

      toast.success(`Instant access granted to "${courseTitle}"`);
      await loadStudentData(selectedStudent.id);
    } catch (err: any) {
      toast.error("Failed to grant access: " + err.message);
    }
    setGrantRevokeLoading(false);
  };

  // Revoke course access — real .update() to 'revoked' status
  const handleRevokeAccess = async () => {
    if (!selectedStudent || !selectedCourseId) return;

    setGrantRevokeLoading(true);
    const course = allCourses.find((c) => c.id === selectedCourseId);
    const courseTitle = course?.title || "this course";

    try {
      const { error } = await supabase
        .from("enrollments")
        .update({ status: "revoked", updated_at: new Date().toISOString() })
        .eq("student_id", selectedStudent.id)
        .eq("course_id", selectedCourseId)
        .eq("status", "active");

      if (error) throw error;

      toast.success(`Access revoked from "${courseTitle}"`);
      await loadStudentData(selectedStudent.id);
    } catch (err: any) {
      toast.error("Failed to revoke access: " + err.message);
    }
    setGrantRevokeLoading(false);
  };

  const promptRevokeAccess = () => {
    if (!selectedStudent || !selectedCourseId) return;
    const course = allCourses.find((c) => c.id === selectedCourseId);
    setConfirmModal({
      isOpen: true,
      config: {
        actionType: "revoke_course",
        actionLabel: "Revoke Course Access",
        description: `Are you sure you want to revoke access to "${course?.title || selectedCourseId}" for ${selectedStudent.full_name || selectedStudent.email}? This will deactivate their enrollment.`,
        confirmWord: "REVOKE",
        riskLevel: "high",
      },
      onConfirm: handleRevokeAccess,
    });
  };

  // Flush devices
  const handleFlushDevices = async () => {
    if (!selectedStudent) return;
    setSessionLoading(true);

    try {
      const { data, error } = await supabase
        .rpc("flush_student_sessions", { p_student_id: selectedStudent.id });

      if (error) throw error;

      if (data?.success) {
        toast.success(`Devices flushed: ${data.sessions_terminated || 0} session(s) terminated`);
        setSessionCount(0);
      } else {
        throw new Error(data?.error || "Unknown error");
      }
    } catch (err: any) {
      toast.error("Failed to flush devices: " + err.message);
    }
    setSessionLoading(false);
  };

  const promptFlushDevices = () => {
    if (!selectedStudent) return;
    setConfirmModal({
      isOpen: true,
      config: {
        actionType: "flush_devices",
        actionLabel: "Flush Devices & Reset Session",
        description: `This will forcefully log out ${selectedStudent.full_name || selectedStudent.email} from all active devices (${sessionCount ?? "unknown"} active session(s)). They will need to log in again.`,
        confirmWord: "FLUSH",
        riskLevel: "high",
      },
      onConfirm: handleFlushDevices,
    });
  };

  // Toggle system setting
  const handleToggleSetting = async (key: string, currentValue: any) => {
    const newValue = currentValue === true ? false : true;

    try {
      const { error } = await supabase.rpc("upsert_system_setting", {
        p_key: key,
        p_value: newValue,
      });

      if (error) throw error;

      // Update local state
      const setting = systemSettings.get(key);
      if (setting) {
        const updated = { ...setting, value: newValue };
        const newMap = new Map(systemSettings);
        newMap.set(key, updated);
        setSystemSettings(newMap);
      }

      toast.success(
        newValue
          ? `${setting?.label || key} enabled`
          : `${setting?.label || key} disabled`
      );
    } catch (err: any) {
      toast.error("Failed to update setting: " + err.message);
    }
  };

  // --- Batch activation code generation ---
  const handleGenerateCodes = async () => {
    if (!codeCourseId) {
      toast.error("Please select a course");
      return;
    }
    if (codeCount < 1 || codeCount > 1000) {
      toast.error("Code count must be between 1 and 1000");
      return;
    }

    setIsGeneratingCodes(true);
    setGeneratedCodes([]);
    const course = allCourses.find((c) => c.id === codeCourseId);
    const courseTitle = course?.title || "selected course";
    const adminName = displayName || user?.user_metadata?.full_name || "Admin";
    const adminEmail = user?.email || null;

    try {
      const { data, error } = await supabase
        .rpc("batch_generate_course_access_codes", {
          p_course_id: codeCourseId,
          p_count: codeCount,
          p_created_by_name: adminName,
          p_created_by_email: adminEmail,
        });

      if (error) throw error;

      if (data?.success) {
        const codes: string[] = data.codes || [];
        setGeneratedCodes(codes);
        toast.success(
          `${codes.length} of ${data.requested} activation codes generated for "${courseTitle}"`
        );
      } else {
        throw new Error(data?.error || "Generation failed");
      }
    } catch (err: any) {
      toast.error("Failed to generate codes: " + err.message);
    }
    setIsGeneratingCodes(false);
  };

  const exportCodesCSV = () => {
    if (generatedCodes.length === 0) {
      toast.error("No codes to export");
      return;
    }
    const course = allCourses.find((c) => c.id === codeCourseId);
    const courseName = course?.title?.replace(/\s+/g, "_") || "course";
    const rows = generatedCodes.map((c) => `${c},${course?.title || ""},Unused`);
    const csv = ["Code,Course,Status", ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `activation_codes_${courseName}_${Date.now()}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success(`Exported ${generatedCodes.length} codes to CSV`);
  };

  // --- Batch academic year promotion ---
  const handleYearPromotion = async () => {
    setIsPromoting(true);
    setPromotionResult(null);
    try {
      const { data, error } = await supabase
        .rpc("batch_academic_year_promotion");

      if (error) throw error;

      if (data?.success) {
        const msg =
          `Promotion complete: ${data.first_to_second} students from 1st→2nd, ` +
          `${data.second_to_third} students from 2nd→3rd, ` +
          `${data.third_to_alumni} students from 3rd→Alumni. ` +
          `Total: ${data.total_updated} profiles updated.`;
        setPromotionResult(msg);
        toast.success(msg);
      } else {
        throw new Error(data?.error || "Promotion failed");
      }
    } catch (err: any) {
      toast.error("Failed to run promotion: " + err.message);
    }
    setIsPromoting(false);
  };

  const promptYearPromotion = () => {
    setConfirmModal({
      isOpen: true,
      config: {
        actionType: "academic_promotion",
        actionLabel: "Academic Year Promotion",
        description:
          "WARNING: This will permanently upgrade ALL students to the next academic level:\n\n" +
          "  • 1st Secondary → 2nd Secondary\n" +
          "  • 2nd Secondary → 3rd Secondary\n" +
          "  • 3rd Secondary → Alumni / Graduated\n\n" +
          "This action cannot be undone. Type 'PROMOTE' to confirm.",
        confirmWord: "PROMOTE",
        riskLevel: "critical",
      },
      onConfirm: handleYearPromotion,
    });
  };

  // Access denied
  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-red-500/20 to-red-500/5 border border-red-500/20 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(239,68,68,0.08)]">
          <Shield className="w-10 h-10 text-red-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Access Denied</h2>
        <p className="text-gray-400 dark:text-gray-500 max-w-md">
          This panel is restricted to Super Administrators only. Regular staff and admins cannot access these controls.
        </p>
      </div>
    );
  }

  const sectionHeader = (key: string, icon: React.ReactNode, title: string, subtitle: string) => (
    <button
      onClick={() => toggleSection(key)}
      className="w-full flex items-center justify-between p-4 bg-white/[0.03] rounded-xl border border-white/[0.06] hover:bg-white/[0.05] transition-all duration-300 group"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center shadow-[0_0_12px_rgba(226,183,85,0.06)]">
          {icon}
        </div>
        <div className="text-left">
          <h3 className="text-base font-semibold text-white group-hover:text-gold transition-colors">{title}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">{subtitle}</p>
        </div>
      </div>
      <div className="text-gray-500 dark:text-gray-400 group-hover:text-gold transition-colors">
        {expandedSections[key] ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
      </div>
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 mb-2">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/20 flex items-center justify-center shadow-[0_0_20px_rgba(217,119,6,0.08)]">
          <Crown className="w-6 h-6 text-amber-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Super Admin Master Control Panel</h2>
          <p className="text-sm text-gray-400 dark:text-gray-500">High-impact database utilities and granular student control</p>
        </div>
      </div>

      {/* ===== SECTION 1: Student Inspector & Restriction ===== */}
      {sectionHeader(
        "inspector",
        <Search className="w-5 h-5 text-gold" />,
        "Student Inspector & Content Restriction",
        "Search any student to view profile, enrollments, activity, and restrict content"
      )}

      {expandedSections.inspector && (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] space-y-4">
          {/* Search */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder="Search by name, email, or UUID..."
                className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-white/10 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 pl-10 font-medium shadow-sm dark:shadow-none w-full text-sm"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={searching || !searchTerm.trim()}
              className="px-5 py-2.5 bg-gold/20 border border-gold/30 text-gold rounded-xl text-sm font-medium hover:bg-gold/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_12px_rgba(226,183,85,0.06)]"
            >
              {searching ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                "Search"
              )}
            </button>
          </div>

          {/* Student Profile */}
          {selectedStudent && (
            <div className="space-y-4">
              {/* Profile Card */}
              <div className="bg-white/[0.03] rounded-xl p-4 border border-white/[0.06]">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/30 flex items-center justify-center text-gold font-bold text-lg shadow-[0_0_15px_rgba(226,183,85,0.06)]">
                    {getInitials(selectedStudent.full_name || selectedStudent.email || "S")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-white font-semibold text-lg truncate">
                      {selectedStudent.full_name || "Unnamed Student"}
                    </h4>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm">
                      <span className="flex items-center gap-1.5 text-gray-400 dark:text-gray-500">
                        <Mail className="w-3.5 h-3.5" />
                        {selectedStudent.email || "No email"}
                      </span>
                      <span className="flex items-center gap-1.5 text-gray-400 dark:text-gray-500">
                        <Fingerprint className="w-3.5 h-3.5" />
                        <span className="font-mono text-xs">{selectedStudent.id}</span>
                      </span>
                    </div>
                    {selectedStudent.academic_level && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 mt-2 text-xs font-medium text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 rounded-full">
                        {selectedStudent.academic_level}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Enrolled Courses */}
              <div>
                <h4 className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gold" />
                  Enrolled Courses
                  {enrollLoading && <RefreshCw className="w-3 h-3 animate-spin text-gray-500 dark:text-gray-400" />}
                </h4>
                {enrollments.length === 0 && !enrollLoading ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-2">No active course enrollments found.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {enrollments.map((enr) => {
                      const restKey = `course:${enr.course_id}`;
                      const restriction = restrictions.get(restKey);
                      const isBlocked = restriction?.is_blocked ?? false;
                      return (
                        <div
                          key={enr.id}
                          className={`flex items-center justify-between px-3 py-2 rounded-lg border text-sm ${
                            isBlocked
                              ? "bg-red-500/5 border-red-500/20"
                              : "bg-white/[0.02] border-white/[0.06]"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              enr.status === "active" ? "bg-green-400" :
                              enr.status === "pending" ? "bg-yellow-400" : "bg-gray-500"
                            }`} />
                            <span className="text-gray-300 truncate">{enr.course_title}</span>
                            <span className={`text-xs px-1.5 py-0.5 rounded ${
                              enr.status === "active" ? "text-green-400 bg-green-500/10" :
                              enr.status === "pending" ? "text-yellow-400 bg-yellow-500/10" :
                              "text-gray-400 bg-gray-500/10"
                            }`}>
                              {enr.status}
                            </span>
                          </div>
                          <button
                            onClick={() => handleToggleRestriction(enr.course_id, "course", isBlocked, enr.course_title)}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                              isBlocked
                                ? "bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20"
                                : "bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20"
                            }`}
                          >
                            {isBlocked ? (
                              <><CheckCircle className="w-3 h-3" /> Restored</>
                            ) : (
                              <><Ban className="w-3 h-3" /> Block</>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Free Content Activity */}
              <div>
                <button
                  onClick={() => setShowFreeContent(!showFreeContent)}
                  className="flex items-center gap-2 text-sm font-semibold text-gray-300 mb-2 hover:text-gold transition-colors"
                >
                  <Film className="w-4 h-4 text-gold" />
                  Video Activity Log
                  {showFreeContent ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  {progressLoading && <RefreshCw className="w-3 h-3 animate-spin text-gray-500 dark:text-gray-400" />}
                  <span className="text-xs text-gray-500 dark:text-gray-400 font-normal">({videoProgress.length} entries)</span>
                </button>
                {showFreeContent && (
                  <>
                    {videoProgress.length === 0 && !progressLoading ? (
                      <p className="text-sm text-gray-500 dark:text-gray-400 py-2">No video activity found for this student.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {videoProgress.map((vp) => {
                          const restKey = `video:${vp.video_id}`;
                          const restriction = restrictions.get(restKey);
                          const isBlocked = restriction?.is_blocked ?? false;
                          const progressPct = vp.duration_seconds && vp.duration_seconds > 0
                            ? Math.round((vp.progress_seconds / vp.duration_seconds) * 100)
                            : 0;
                          return (
                            <div
                              key={vp.id}
                              className={`flex items-center justify-between px-3 py-2 rounded-lg border text-sm ${
                                isBlocked
                                  ? "bg-red-500/5 border-red-500/20"
                                  : "bg-white/[0.02] border-white/[0.06]"
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <Film className="w-3.5 h-3.5 text-gray-500 dark:text-gray-400 shrink-0" />
                                <span className="text-gray-300 truncate">{vp.title}</span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <div className="w-16 h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        vp.is_completed ? "bg-green-400" : "bg-gold"
                                      }`}
                                      style={{ width: `${Math.min(progressPct, 100)}%` }}
                                    />
                                  </div>
                                  <span className="text-xs text-gray-500 dark:text-gray-400">{progressPct}%</span>
                                </div>
                                {vp.last_watched_at && (
                                  <span className="text-[10px] text-gray-600 dark:text-gray-400 shrink-0">
                                    {new Date(vp.last_watched_at).toLocaleDateString()}
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => handleToggleRestriction(vp.video_id, "video", isBlocked, vp.title)}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 ml-2 ${
                                  isBlocked
                                    ? "bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20"
                                    : "bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20"
                                }`}
                              >
                                {isBlocked ? (
                                  <><CheckCircle className="w-3 h-3" /> Restored</>
                                ) : (
                                  <><Ban className="w-3 h-3" /> Block</>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== SECTION 2: Course Grant & Revoke ===== */}
      {sectionHeader(
        "grant",
        <BookOpen className="w-5 h-5 text-gold" />,
        "Manual Course Grant & Revoke",
        "One-click enrollment bypass — grant or revoke course access instantly"
      )}

      {expandedSections.grant && (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] space-y-4">
          {!selectedStudent ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
              Search and select a student in the Student Inspector section first.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-3 text-sm text-gray-400 dark:text-gray-500 mb-2">
                <User className="w-4 h-4 text-gold" />
                Granting/Revoking for: <span className="text-white font-medium">{selectedStudent.full_name || selectedStudent.email}</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white/[0.05] border border-white/[0.1] rounded-xl text-white text-sm focus:outline-none focus:border-gold/40 focus:ring-1 focus:ring-gold/20 transition-all"
                  >
                    <option value="">Select a course...</option>
                    {allCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={handleGrantAccess}
                    disabled={grantRevokeLoading || !selectedCourseId}
                    className="flex items-center gap-2 px-5 py-2.5 bg-green-500/20 border border-green-500/30 text-green-400 rounded-xl text-sm font-medium hover:bg-green-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {grantRevokeLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    Grant Instant Access
                  </button>
                  <button
                    onClick={promptRevokeAccess}
                    disabled={grantRevokeLoading || !selectedCourseId}
                    className="flex items-center gap-2 px-5 py-2.5 bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl text-sm font-medium hover:bg-red-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {grantRevokeLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <X className="w-4 h-4" />
                    )}
                    Revoke Access
                  </button>
                </div>
              </div>

              {/* Quick enrollment status display */}
              {selectedCourseId && (
                <div className="text-xs text-gray-500 dark:text-gray-400 px-1">
                  {enrollments.find((e) => e.course_id === selectedCourseId) ? (
                    <span className="text-yellow-400">
                      Student already has an enrollment record for this course.
                    </span>
                  ) : (
                    <span className="text-green-400">
                      No existing enrollment — granting will create a new active enrollment.
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ===== SECTION 3: Device Session Flush ===== */}
      {sectionHeader(
        "devices",
        <Monitor className="w-5 h-5 text-gold" />,
        "Device Session Flush & Reset",
        "View active devices and force-logout a student from all sessions"
      )}

      {expandedSections.devices && (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] space-y-4">
          {!selectedStudent ? (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
              Search and select a student in the Student Inspector section first.
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-xl border border-white/[0.06]">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-cyan-500/20 to-cyan-500/5 border border-cyan-500/20 flex items-center justify-center">
                    <Monitor className="w-6 h-6 text-cyan-400" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-400 dark:text-gray-500">Active Device Sessions</p>
                    {sessionLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-gray-500 dark:text-gray-400 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold text-white">
                        {sessionCount !== null ? sessionCount : "—"}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={promptFlushDevices}
                  disabled={sessionLoading || sessionCount === 0}
                  className="flex items-center gap-2 px-5 py-2.5 bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl text-sm font-medium hover:bg-red-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                >
                  <LogOut className="w-4 h-4" />
                  Flush Devices & Reset
                </button>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                This will terminate all active sessions for <strong className="text-gray-300">{selectedStudent.full_name || selectedStudent.email}</strong> and require them to log in again.
              </p>
            </>
          )}
        </div>
      )}

      {/* ===== SECTION 4: Global Platform Status ===== */}
      {sectionHeader(
        "settings",
        <Settings className="w-5 h-5 text-gold" />,
        "Global Platform Status Toggle",
        "Emergency controls — maintenance mode and exam lock for the entire platform"
      )}

      {expandedSections.settings && (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] space-y-4">
          {settingsLoading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin text-gold" />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Maintenance Mode */}
              {(() => {
                const setting = systemSettings.get("global_maintenance_mode");
                const isActive = setting?.value === true || setting?.value === "true";
                return (
                  <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-xl border border-white/[0.06] hover:bg-white/[0.05] transition-all">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        isActive
                          ? "bg-red-500/20 border border-red-500/30"
                          : "bg-white/[0.05] border border-white/[0.1]"
                      }`}>
                        <Globe className={`w-5 h-5 ${isActive ? "text-red-400" : "text-gray-400"}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white">Global Maintenance Mode</p>
                          {isActive && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400 bg-red-500/10 border border-red-500/20 rounded-full animate-pulse">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          When enabled, non-admin users cannot access the platform.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleSetting("global_maintenance_mode", isActive)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? "bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
                          : "bg-white/[0.05] text-gray-400 border border-white/[0.1] hover:bg-white/[0.1] hover:text-gray-300"
                      }`}
                    >
                      {isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      {isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                );
              })()}

              {/* Exam Lock Mode */}
              {(() => {
                const setting = systemSettings.get("exam_lock_mode");
                const isActive = setting?.value === true || setting?.value === "true";
                return (
                  <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-xl border border-white/[0.06] hover:bg-white/[0.05] transition-all">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        isActive
                          ? "bg-amber-500/20 border border-amber-500/30"
                          : "bg-white/[0.05] border border-white/[0.1]"
                      }`}>
                        <Lock className={`w-5 h-5 ${isActive ? "text-amber-400" : "text-gray-400"}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white">Exam Lock Mode</p>
                          {isActive && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-full animate-pulse">
                              Locked
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          Temporarily restricts access to non-exam sections during live exam periods.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleSetting("exam_lock_mode", isActive)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/30 hover:bg-amber-500/30"
                          : "bg-white/[0.05] text-gray-400 border border-white/[0.1] hover:bg-white/[0.1] hover:text-gray-300"
                      }`}
                    >
                      {isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      {isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                );
              })()}

              {/* PDF Anti-Leak Watermark */}
              {(() => {
                const setting = systemSettings.get("enable_pdf_watermark");
                const isActive = setting?.value === true || setting?.value === "true";
                return (
                  <div className="flex items-center justify-between p-4 bg-white/[0.03] rounded-xl border border-white/[0.06] hover:bg-white/[0.05] transition-all">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                        isActive
                          ? "bg-red-500/20 border border-red-500/30"
                          : "bg-white/[0.05] border border-white/[0.1]"
                      }`}>
                        <FileText className={`w-5 h-5 ${isActive ? "text-red-400" : "text-gray-400"}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-white">Enable Anti-Leak PDF Watermarking</p>
                          {isActive && (
                            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-400 bg-red-500/10 border border-red-500/20 rounded-full animate-pulse">
                              Active
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          When enabled, every PDF viewed in the app is dynamically watermarked with the student&apos;s identity.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggleSetting("enable_pdf_watermark", isActive)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? "bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30"
                          : "bg-white/[0.05] text-gray-400 border border-white/[0.1] hover:bg-white/[0.1] hover:text-gray-300"
                      }`}
                    >
                      {isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      {isActive ? "Disable" : "Enable"}
                    </button>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* ===== SECTION 5: Mass Operations & Automation Hub ===== */}
      {sectionHeader(
        "massOps",
        <Zap className="w-5 h-5 text-gold" />,
        "Mass Operations & Automation Hub",
        "Bulk activation code generator and automatic academic year promotion"
      )}

      {expandedSections.massOps && (
        <div className="bg-slate-900/80 border border-amber-500/30 rounded-2xl p-4 sm:p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] space-y-6">
          {/* --- Sub-section A: Bulk Activation Code Generator --- */}
          <div>
            <h4 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
              <Download className="w-4 h-4 text-gold" />
              Bulk Activation Code Generator
              <span className="text-xs text-gray-600 dark:text-gray-400 font-normal">— أكواد التفعيل الجماعية</span>
            </h4>

            <div className="flex flex-col sm:flex-row gap-3 mb-3">
              <div className="flex-1">
                <select
                  value={codeCourseId}
                  onChange={(e) => { setCodeCourseId(e.target.value); setGeneratedCodes([]); }}
                  className="w-full px-3 py-2.5 bg-white/[0.05] border border-white/[0.1] rounded-xl text-white text-sm focus:outline-none focus:border-gold/40 focus:ring-1 focus:ring-gold/20 transition-all"
                >
                  <option value="">Select a course...</option>
                  {allCourses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>
              <div className="w-full sm:w-32">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={codeCount}
                  onChange={(e) => setCodeCount(Math.min(1000, Math.max(1, parseInt(e.target.value) || 1)))}
                  className="w-full px-3 py-2.5 bg-white/[0.05] border border-white/[0.1] rounded-xl text-white text-sm focus:outline-none focus:border-gold/40 focus:ring-1 focus:ring-gold/20 transition-all"
                  placeholder="Count"
                />
              </div>
              <button
                onClick={handleGenerateCodes}
                disabled={isGeneratingCodes || !codeCourseId}
                className="flex items-center gap-2 px-5 py-2.5 bg-gold/20 border border-gold/30 text-gold rounded-xl text-sm font-medium hover:bg-gold/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {isGeneratingCodes ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                Generate Activation Codes
              </button>
            </div>

            {/* Generated codes preview + export */}
            {generatedCodes.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400 dark:text-gray-500">
                    <span className="text-gold font-semibold">{generatedCodes.length}</span> codes generated
                  </span>
                  <button
                    onClick={exportCodesCSV}
                    className="flex items-center gap-2 px-4 py-2 bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 rounded-xl text-sm font-medium hover:bg-cyan-500/30 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Export to CSV
                  </button>
                </div>
                <div className="max-h-40 overflow-y-auto bg-white/[0.02] rounded-xl border border-white/[0.06] p-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {generatedCodes.map((code, i) => (
                      <div
                        key={i}
                        className="px-2.5 py-1.5 bg-white/[0.04] rounded-lg text-xs font-mono text-cyan-300 border border-white/[0.06] text-center"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Students can redeem codes on the course page or via the enrollment form.
                  Each code can be used once and grants instant active enrollment.
                </p>
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent" />

          {/* --- Sub-section B: Automatic Academic Year Promotion --- */}
          <div>
            <h4 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-gold" />
              Automatic Academic Year Promotion
              <span className="text-xs text-gray-600 dark:text-gray-400 font-normal">— الترقية السنوية الجماعية</span>
            </h4>

            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4 mb-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-red-300">New Academic Year Batch Upgrade</p>
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                    This will permanently upgrade ALL students to the next academic level:
                  </p>
                  <ul className="text-xs text-gray-500 dark:text-gray-400 mt-1 space-y-0.5 list-disc list-inside">
                    <li>1st Secondary → <span className="text-cyan-300">2nd Secondary</span></li>
                    <li>2nd Secondary → <span className="text-cyan-300">3rd Secondary</span></li>
                    <li>3rd Secondary → <span className="text-amber-300">Alumni / Graduated</span></li>
                  </ul>
                </div>
              </div>
            </div>

            <button
              onClick={promptYearPromotion}
              disabled={isPromoting}
              className="flex items-center gap-2 px-5 py-2.5 bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl text-sm font-medium hover:bg-red-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              {isPromoting ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
              Run Academic Year Promotion
            </button>

            {promotionResult && (
              <div className="mt-3 px-4 py-3 bg-green-500/5 border border-green-500/20 rounded-xl">
                <p className="text-sm text-green-300 whitespace-pre-line">{promotionResult}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Action Modal */}
      <ConfirmActionModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        config={confirmModal.config}
      />
    </div>
  );
}

export default SuperAdminControlPanel;
