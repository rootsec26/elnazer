import React, { useState, useEffect, useCallback } from "react";
import {
  GraduationCap,
  Plus,
  Edit,
  Trash2,
  Eye,
  ToggleLeft,
  ToggleRight,
  Users,
  Hash,
  Copy,
  Check,
  Key,
  Calendar,
  X,
  Search,
  Download,
  Tag,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { Button } from "./ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/Card";
import { Badge } from "./ui/Badge";
import { showToast } from "./ui/Toast";
import { ConfirmModal } from "./ui/ConfirmModal";
import { DiscountCodesManager } from "./DiscountCodesManager";
import {
  isCourseDiscountActive,
  effectiveCoursePrice,
  courseDiscountPercent,
  formatPrice,
} from "../lib/coursePricing";

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  discount_price?: number | string | null;
  discount_label?: string | null;
  discount_ends_at?: string | null;
  is_published: boolean;
  instructor_name: string;
  created_at: string;
  enrollments_count?: number;
}

interface AccessCodeRecord {
  id: string;
  code: string;
  is_used: boolean;
  used_by: string | null;
  used_by_email: string | null;
  device_id: string | null;
  expires_at: string | null;
  created_at: string;
  used_at: string | null;
  redeemer_name: string | null;
  created_by_name: string | null;
  created_by_email: string | null;
}

interface CoursesTabProps {
  onCreateCourse?: () => void;
  onEditCourse?: (course: Course) => void;
}

export const CoursesTab: React.FC<CoursesTabProps> = ({
  onCreateCourse,
  onEditCourse,
}) => {
  const navigate = useNavigate();
  const { user, isAdmin, adminRole, displayName } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canManageCourses = isAdmin && (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin");

  // Batch Generation Modal State
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateCourse, setGenerateCourse] = useState<Course | null>(null);
  const [generateQuantity, setGenerateQuantity] = useState(5);
  const [generateExpiry, setGenerateExpiry] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState<{ code: string; id: string }[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copyAllCopied, setCopyAllCopied] = useState(false);

  // Codes Management Modal State
  const [showManageModal, setShowManageModal] = useState(false);
  const [manageCourse, setManageCourse] = useState<Course | null>(null);
  const [accessCodes, setAccessCodes] = useState<AccessCodeRecord[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(false);
  const [codesSearch, setCodesSearch] = useState("");

  // Discount codes manager
  const [showDiscountCodes, setShowDiscountCodes] = useState(false);

  // Confirm Delete
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; courseId: string | null }>({
    isOpen: false,
    courseId: null,
  });

  useEffect(() => {
    if (!user) return;
    loadCourses();
  }, [user]);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: coursesData, error: coursesError } = await supabase
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (coursesError) throw coursesError;

      if (!coursesData || coursesData.length === 0) {
        setCourses([]);
        return;
      }

      const instructorIds = [...new Set(coursesData.map((c) => c.instructor_id))];
      const courseIds = coursesData.map((c) => c.id);

      const [{ data: profilesData, error: profilesError }, { data: enrollmentsData, error: enrollmentsError }] = await Promise.all([
        supabase.from("profiles").select("id, display_name").in("id", instructorIds),
        supabase.from("enrollments").select("course_id, status").in("course_id", courseIds),
      ]);

      if (profilesError) throw profilesError;
      if (enrollmentsError) throw enrollmentsError;

      const processedCourses = coursesData.map((course) => {
        const instructor = profilesData?.find((p) => p.id === course.instructor_id);
        const courseEnrollments = enrollmentsData?.filter((e) => e.course_id === course.id) || [];
        const activeEnrollments = courseEnrollments.filter((e: any) => e.status === "active");
        const priceNumber = typeof course.price === "number" ? course.price : typeof course.price === "string" ? Number(course.price) : 0;

        return {
          ...course,
          price: Number.isFinite(priceNumber) ? priceNumber : 0,
          instructor_name: instructor?.display_name || "Instructor",
          enrollments_count: activeEnrollments.length,
        };
      });

      setCourses(processedCourses);
    } catch (err: any) {
      console.error("Error loading courses:", err);
      setError(err?.message || "Failed to load courses");
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePublish = async (courseId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase.from("courses").update({ is_published: !currentStatus }).eq("id", courseId);
      if (error) throw error;
      setCourses((prev) => prev.map((course) => course.id === courseId ? { ...course, is_published: !currentStatus } : course));
    } catch (err: any) {
      console.error("Error toggling course publish status:", err);
      showToast(err?.message || "Failed to change publish status", "error");
    }
  };

  // ========== BATCH CODE GENERATION ==========
  const openGenerateModal = (course: Course) => {
    setGenerateCourse(course);
    setGenerateQuantity(5);
    setGenerateExpiry("");
    setGeneratedCodes([]);
    setShowGenerateModal(true);
  };

  const generateSingleCode = async (courseId: string, expiresAt: string | null): Promise<{ id: string; code: string } | null> => {
    // Try the single-code RPC first
    try {
      const { data, error } = await supabase.rpc("generate_course_access_code", {
        p_course_id: courseId,
      });
      if (error) throw error;
      if (data) return { id: crypto.randomUUID(), code: data };
    } catch {
      // Fall through to direct insert
    }

    // Direct insert fallback
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let j = 0; j < 12; j++) {
      code += chars[Math.floor(Math.random() * chars.length)];
      if (j === 3 || j === 7) code += "-";
    }

    const adminName = displayName || user?.user_metadata?.full_name || "Admin";
    const adminEmail = user?.email || null;

    const { data, error } = await supabase
      .from("course_access_codes")
      .insert({
        course_id: courseId,
        code,
        expires_at: expiresAt,
        created_by_name: adminName,
        created_by_email: adminEmail,
      })
      .select("id, code")
      .single();

    if (error) throw error;
    return data;
  };

  const handleGenerateCodes = async () => {
    if (!generateCourse) return;
    setGenerating(true);
    try {
      const expiresAt = generateExpiry ? new Date(generateExpiry).toISOString() : null;
      const adminName = displayName || user?.user_metadata?.full_name || "Admin";
      const adminEmail = user?.email || null;

      // Try batch RPC first
      let codes: { id: string; code: string; is_used?: boolean; created_at?: string; expires_at?: string; created_by_name?: string; created_by_email?: string }[] | null = null;
      try {
        const { data, error } = await supabase.rpc("generate_course_access_codes_batch", {
          p_course_id: generateCourse.id,
          p_quantity: generateQuantity,
          p_expires_at: expiresAt,
          p_created_by_name: adminName,
          p_created_by_email: adminEmail,
        });
        if (error) throw error;
        codes = data;
      } catch (rpcErr: any) {
        // If RPC not found (404) or other error, fallback to client-side generation
        console.warn("Batch RPC failed, falling back to client-side generation:", rpcErr?.message || rpcErr);
        codes = [];
        const batchSize = Math.min(generateQuantity, 10);
        for (let i = 0; i < generateQuantity; i += batchSize) {
          const count = Math.min(batchSize, generateQuantity - i);
          const batch = await Promise.all(
            Array.from({ length: count }, () => generateSingleCode(generateCourse.id, expiresAt))
          );
          for (const result of batch) {
            if (result) {
              codes.push({
                id: result.id,
                code: result.code,
                is_used: false,
                created_at: new Date().toISOString(),
                expires_at: expiresAt,
                created_by_name: adminName,
                created_by_email: adminEmail,
              });
            }
          }
        }
      }

      if (codes && codes.length > 0) {
        setGeneratedCodes(codes);
        showToast(`${codes.length} access codes generated!`, "success");
      } else {
        showToast("Failed to generate codes", "error");
      }
    } catch (err) {
      console.error("Error generating codes:", err);
      showToast("Failed to generate access codes", "error");
    } finally {
      setGenerating(false);
    }
  };

  const copyCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const copyAllCodes = () => {
    const allCodes = generatedCodes.map((c) => c.code).join("\n");
    navigator.clipboard.writeText(allCodes);
    setCopyAllCopied(true);
    setTimeout(() => setCopyAllCopied(false), 2000);
    showToast("All codes copied to clipboard!", "success");
  };

  const exportCodesCSV = () => {
    if (!generateCourse || generatedCodes.length === 0) return;
    const header = "Code,Course,Status,Created At\n";
    const rows = generatedCodes.map((c) =>
      `${c.code},${generateCourse.title},Available,${new Date().toLocaleString()}`
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${generateCourse.title.replace(/\s+/g, "_")}_access_codes.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ========== CODES MANAGEMENT ==========
  const openManageModal = async (course: Course) => {
    setManageCourse(course);
    setAccessCodes([]);
    setCodesSearch("");
    setShowManageModal(true);
    setLoadingCodes(true);
    try {
      // Try RPC first
      try {
        const { data, error } = await supabase.rpc("get_course_access_codes", {
          p_course_id: course.id,
        });
        if (error) throw error;
        setAccessCodes(data || []);
      } catch (rpcErr: any) {
        // Fallback: direct query
        console.warn("RPC failed, falling back to direct query:", rpcErr?.message || rpcErr);
        const { data, error } = await supabase
          .from("course_access_codes")
          .select("*, profiles!used_by(full_name)")
          .eq("course_id", course.id)
          .order("created_at", { ascending: false });
        if (error) throw error;
        const mapped = (data || []).map((row: any) => ({
          id: row.id,
          code: row.code,
          is_used: row.is_used,
          used_by: row.used_by,
          used_by_email: row.used_by_email,
          device_id: row.device_id,
          expires_at: row.expires_at,
          created_at: row.created_at,
          used_at: row.used_at,
          redeemer_name: row.profiles?.full_name || null,
          created_by_name: row.created_by_name || null,
          created_by_email: row.created_by_email || null,
        }));
        setAccessCodes(mapped);
      }
    } catch (err) {
      console.error("Error loading access codes:", err);
      showToast("Failed to load access codes", "error");
    } finally {
      setLoadingCodes(false);
    }
  };

  const filteredCodes = accessCodes.filter((c) =>
    c.code.toLowerCase().includes(codesSearch.toLowerCase()) ||
    (c.used_by_email && c.used_by_email.toLowerCase().includes(codesSearch.toLowerCase())) ||
    (c.redeemer_name && c.redeemer_name.toLowerCase().includes(codesSearch.toLowerCase())) ||
    (c.created_by_name && c.created_by_name.toLowerCase().includes(codesSearch.toLowerCase())) ||
    (c.created_by_email && c.created_by_email.toLowerCase().includes(codesSearch.toLowerCase()))
  );

  const availableCount = accessCodes.filter((c) => !c.is_used).length;
  const usedCount = accessCodes.filter((c) => c.is_used).length;

  const copyManageCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const exportManageCSV = () => {
    if (!manageCourse || filteredCodes.length === 0) return;
    const header = "Code,Status,Redeemed By,Email,Device ID,Expires At,Created At,Used At\n";
    const rows = filteredCodes.map((c) =>
      [
        c.code,
        c.is_used ? "Used" : "Available",
        c.redeemer_name || "",
        c.used_by_email || "",
        c.device_id || "",
        c.expires_at ? new Date(c.expires_at).toLocaleString() : "Never",
        new Date(c.created_at).toLocaleString(),
        c.used_at ? new Date(c.used_at).toLocaleString() : "",
      ].join(",")
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${manageCourse.title.replace(/\s+/g, "_")}_codes_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ========== DELETE ==========
  const handleDeleteCourse = (courseId: string) => {
    setConfirmDelete({ isOpen: true, courseId });
  };

  const executeDeleteCourse = async () => {
    const courseId = confirmDelete.courseId;
    if (!courseId) return;
    try {
      const deleteErrors: string[] = [];

      // Delete related records first to avoid foreign key constraint violations
      const relatedTables = [
        { table: "enrollments", column: "course_id" },
        { table: "course_access_codes", column: "course_id" },
        { table: "course_files", column: "course_id" },
        { table: "course_videos", column: "course_id" },
      ];

      for (const { table, column } of relatedTables) {
        const { error } = await supabase.from(table).delete().eq(column, courseId);
        if (error) {
          console.error(`Failed to delete from ${table}:`, error.code);
          deleteErrors.push(table);
        }
      }

      if (deleteErrors.length > 0) {
        // Continue with course deletion even if some related tables fail
        showToast(`Some related data could not be cleaned up: ${deleteErrors.join(", ")}`, "warning");
      }

      // Now delete the course itself
      const { error } = await supabase.from("courses").delete().eq("id", courseId);
      if (error) throw error;

      setCourses((prev) => prev.filter((course) => course.id !== courseId));
      showToast("Course deleted successfully.", "success");
    } catch (err: any) {
      console.error("Error deleting course:", err);
      const message = err?.message || "Failed to delete course. Please try again.";
      showToast(message, "error");
    } finally {
      setConfirmDelete({ isOpen: false, courseId: null });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-3">
        <div className="relative">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-200 dark:border-blue-400/30 border-t-blue-600" />
        </div>
        <span className="text-sm text-slate-500 dark:text-slate-400">Loading courses...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-500 mb-4 text-sm">{error}</div>
        <Button onClick={loadCourses} variant="outline">Retry</Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-tight">Courses</h2>
              <p className="text-sm text-slate-400 dark:text-slate-500 mt-0.5">Manage your courses and generate access codes</p>
            </div>
          </div>
          <div className="flex gap-2 items-center">
            {canManageCourses && (
              <button
                onClick={() => setShowDiscountCodes(true)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
              >
                <Tag className="w-4 h-4" />
                Discount Codes
              </button>
            )}
            {canManageCourses && courses.length > 0 && (
              <>
                <button
                  onClick={() => navigate('/admin/add-lesson')}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Lesson
                </button>
                <button
                  onClick={onCreateCourse}
                  className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl bg-gradient-to-r from-indigo-500 to-blue-600 text-white hover:from-indigo-600 hover:to-blue-700 transition-all shadow-md dark:shadow-none shadow-blue-100"
                >
                  <Plus className="w-4 h-4" />
                  New Course
                </button>
              </>
            )}
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="text-center py-16 bg-slate-50/40 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10 rounded-2xl">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center">
              <GraduationCap className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-xl font-semibold text-slate-700 dark:text-slate-200 mb-2">No Courses Yet</h3>
            <p className="text-slate-400 dark:text-slate-500 mb-6">Create your first course to get started</p>
            {canManageCourses && (
              <Button onClick={onCreateCourse} className="text-base px-6 py-3">
                <Plus className="w-5 h-5 mr-2" />
                Create Course
              </Button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {courses.map((course) => (
              <Card key={course.id} className="group">
                <CardHeader>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <Badge variant={course.price === 0 ? "secondary" : "default"}>
                        {course.price === 0
                          ? "Free"
                          : isCourseDiscountActive(course)
                            ? `${formatPrice(effectiveCoursePrice(course))} EGP`
                            : `${course.price} EGP`}
                      </Badge>
                      {isCourseDiscountActive(course) && courseDiscountPercent(course) != null && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                          -{courseDiscountPercent(course)}%
                        </span>
                      )}
                    </div>
                    {canManageCourses && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleTogglePublish(course.id, course.is_published)}
                          className={`p-1.5 rounded-lg transition-all duration-300 ${
                            course.is_published ? "text-emerald-400 hover:bg-emerald-500/10" : "text-gray-500 hover:bg-white/5"
                          }`}
                          title={course.is_published ? "Unpublish" : "Publish"}
                        >
                          {course.is_published ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                        </button>
                      </div>
                    )}
                  </div>
                  <CardTitle className="text-lg line-clamp-2">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-3">{course.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm text-gray-400 dark:text-gray-500">
                      <span>By: {course.instructor_name}</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {course.enrollments_count}
                      </span>
                    </div>

                    <div className="divider-gold" />

                    {/* Action Buttons */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex gap-2">
                        {canManageCourses && (
                          <Button size="sm" variant="outline" onClick={() => onEditCourse?.(course)} title="Edit Course">
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/admin/courses/${course.id}`)}
                          title="Manage Course"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                      {canManageCourses && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteCourse(course.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    {/* Access-code generation UI is hidden — payments now go through
                        the Vodafone Cash proof flow (Payment Requests tab). The
                        underlying tables/RPCs are kept for existing students. */}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ========== BATCH GENERATION MODAL ========== */}
      {showGenerateModal && generateCourse && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[#131c2e] rounded-2xl shadow-2xl dark:shadow-none max-w-lg w-full border border-slate-200 dark:border-white/10">
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-sm dark:shadow-none">
                    <Key className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">Generate Access Codes</h3>
                    <p className="text-xs font-bold text-amber-600 dark:text-amber-300">{generateCourse.title}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all duration-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />

              {generatedCodes.length === 0 ? (
                /* Generation Form */
                <div className="space-y-4">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Generate batch access codes for this course. Each code can be redeemed once by a student.
                  </p>

                  {/* Quantity */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-2">Number of Codes</label>
                    <div className="flex items-center gap-3">
                      {[5, 10, 25, 50].map((qty) => (
                        <button
                          key={qty}
                          onClick={() => setGenerateQuantity(qty)}
                          className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-all duration-200 ${
                            generateQuantity === qty
                              ? "bg-emerald-600 text-white shadow-sm"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {qty}
                        </button>
                      ))}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={generateQuantity}
                      onChange={(e) => {
                        const v = parseInt(e.target.value);
                        if (v >= 1 && v <= 500) setGenerateQuantity(v);
                      }}
                      className="w-full mt-2 p-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-lg text-slate-900 dark:text-slate-100 text-sm text-center font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-amber-500 outline-none transition-all"
                    />
                  </div>

                  {/* Expiration Date */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-2">
                      <Calendar className="w-4 h-4 inline mr-1.5" />
                      Expiration Date <span className="text-slate-400 dark:text-slate-500 font-normal normal-case">(optional)</span>
                    </label>
                    <input
                      type="date"
                      value={generateExpiry}
                      onChange={(e) => setGenerateExpiry(e.target.value)}
                      min={new Date().toISOString().split("T")[0]}
                      className="w-full p-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-lg text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-amber-500 outline-none transition-all"
                    />
                  </div>

                  {/* Generate Button */}
                  <button
                    onClick={handleGenerateCodes}
                    disabled={generating || generateQuantity < 1}
                    className="w-full py-3 rounded-2xl text-sm font-black flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-md dark:shadow-none transition-all duration-200 disabled:opacity-50"
                  >
                    {generating ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-slate-950/30 border-t-slate-950" />
                        Generating {generateQuantity} codes...
                      </>
                    ) : (
                      <>
                        <Key className="w-4 h-4" />
                        Generate {generateQuantity} Access Codes
                      </>
                    )}
                  </button>
                </div>
              ) : (
                /* Generated Results */
                <div className="space-y-4">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                    <p className="text-xs text-emerald-700 font-bold mb-3">
                      {generatedCodes.length} codes generated successfully!
                    </p>

                    <div className="flex gap-2 mb-3">
                      <button
                        onClick={copyAllCodes}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm dark:shadow-none"
                      >
                        {copyAllCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copyAllCopied ? "Copied!" : "Copy All"}
                      </button>
                      <button
                        onClick={exportCodesCSV}
                        className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.10] transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Export CSV
                      </button>
                    </div>

                    {/* Codes List */}
                    <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
                      {generatedCodes.map((c, i) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2"
                        >
                          <code className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100 tracking-wider">{c.code}</code>
                          <button
                            onClick={() => copyCode(c.code, i)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Copy code"
                          >
                            {copiedIndex === i ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => { setGeneratedCodes([]); setCopiedIndex(null); setCopyAllCopied(false); }}
                      className="flex-1 py-2.5 rounded-lg text-sm font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-sm dark:shadow-none transition-all"
                    >
                      Generate More
                    </button>
                    <button
                      onClick={() => setShowGenerateModal(false)}
                      className="flex-1 py-2.5 rounded-lg text-sm font-bold bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.10] transition-all"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========== CODES MANAGEMENT MODAL ========== */}
      {showManageModal && manageCourse && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-[#131c2e] rounded-2xl shadow-2xl dark:shadow-none max-w-3xl w-full border border-slate-200 dark:border-white/10 max-h-[85vh] flex flex-col">
            <div className="p-6 pb-0">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-sm dark:shadow-none">
                    <Hash className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">Access Codes</h3>
                    <p className="text-xs font-bold text-amber-600 dark:text-amber-300">{manageCourse.title}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowManageModal(false)}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all duration-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />

              {/* Stats */}
              <div className="flex gap-3 mb-4">
                <div className="flex-1 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl p-3 text-center">
                  <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{accessCodes.length}</p>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Codes</p>
                </div>
                <div className="flex-1 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                  <p className="text-2xl font-extrabold text-emerald-700">{availableCount}</p>
                  <p className="text-xs font-medium text-emerald-600">Available</p>
                </div>
                <div className="flex-1 bg-red-50 border border-red-200 rounded-xl p-3 text-center">
                  <p className="text-2xl font-extrabold text-red-700">{usedCount}</p>
                  <p className="text-xs font-medium text-red-600">Used</p>
                </div>
              </div>

              {/* Search + Export */}
              <div className="flex gap-2 mb-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                  <input
                    type="text"
                    value={codesSearch}
                    onChange={(e) => setCodesSearch(e.target.value)}
                    placeholder="Search by code, email, or name..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-lg text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-amber-500 outline-none transition-all"
                  />
                </div>
                <button
                  onClick={exportManageCSV}
                  disabled={filteredCodes.length === 0}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-bold rounded-lg bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.10] transition-all disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>

            {/* Codes Table */}
            <div className="flex-1 overflow-y-auto px-6 pb-6 scrollbar-thin">
              {loadingCodes ? (
                <div className="flex items-center justify-center py-12 gap-3">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-amber-300 dark:border-amber-500/40 border-t-amber-600" />
                  <span className="text-sm text-slate-500 dark:text-slate-400">Loading codes...</span>
                </div>
              ) : filteredCodes.length === 0 ? (
                <div className="text-center py-12">
                  <Hash className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 dark:text-slate-400 text-sm">
                    {accessCodes.length === 0 ? "No access codes generated yet." : "No codes match your search."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Table Header */}
                  <div className="grid grid-cols-12 gap-2 px-3 py-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <div className="col-span-2">Code</div>
                    <div className="col-span-1">Status</div>
                    <div className="col-span-2">Redeemed By</div>
                    <div className="col-span-2">Redeemed At</div>
                    <div className="col-span-2">Issued By</div>
                    <div className="col-span-1 text-right">Action</div>
                  </div>

                  {/* Table Rows */}
                  {filteredCodes.map((codeRecord, i) => (
                    <div
                      key={codeRecord.id}
                      className="grid grid-cols-12 gap-2 items-center px-3 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/15 transition-all"
                    >
                      {/* Code */}
                      <div className="col-span-2">
                        <code className="text-xs font-mono font-bold text-slate-900 dark:text-slate-100 tracking-wider">
                          {codeRecord.code}
                        </code>
                      </div>

                      {/* Status */}
                      <div className="col-span-1">
                        {codeRecord.is_used ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                            <span className="w-2 h-2 rounded-full bg-red-500" />
                            Used
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Available
                          </span>
                        )}
                      </div>

                      {/* Redeemed By */}
                      <div className="col-span-2">
                        {codeRecord.is_used ? (
                          <div>
                            <p className="text-xs text-slate-900 dark:text-slate-100 font-bold truncate">
                              {codeRecord.redeemer_name || "Unknown"}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {codeRecord.used_by_email || "—"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </div>

                      {/* Redeemed At */}
                      <div className="col-span-2">
                        {codeRecord.used_at ? (
                          <span className="text-xs text-slate-600 dark:text-slate-400">
                            {new Date(codeRecord.used_at).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}{" "}
                            at{" "}
                            {new Date(codeRecord.used_at).toLocaleTimeString("en-US", {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </div>

                      {/* Issued By (Admin) */}
                      <div className="col-span-2">
                        {codeRecord.created_by_name || codeRecord.created_by_email ? (
                          <div>
                            <p className="text-xs text-slate-900 dark:text-slate-100 font-bold truncate">
                              {codeRecord.created_by_name || "Admin"}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                              {codeRecord.created_by_email || "—"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </div>

                      {/* Copy Action */}
                      <div className="col-span-1 flex justify-end">
                        <button
                          onClick={() => copyManageCode(codeRecord.code, i)}
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 rounded-lg transition-all"
                          title="Copy code"
                        >
                          {copiedIndex === i ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========== DISCOUNT CODES MANAGER ========== */}
      <DiscountCodesManager
        open={showDiscountCodes}
        onClose={() => setShowDiscountCodes(false)}
        courses={courses.map((c) => ({ id: c.id, title: c.title }))}
      />

      {/* ========== CONFIRM DELETE MODAL ========== */}
      <ConfirmModal
        isOpen={confirmDelete.isOpen}
        title="Delete Course"
        message="Are you sure you want to delete this course? This action cannot be undone and will remove all associated data."
        confirmLabel="Delete Course"
        cancelLabel="Keep Course"
        variant="danger"
        onConfirm={executeDeleteCourse}
        onCancel={() => setConfirmDelete({ isOpen: false, courseId: null })}
      />
    </>
  );
};
