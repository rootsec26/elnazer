import React, { useState, useEffect } from "react";
import {
  GraduationCap,
  Plus,
  Edit,
  Trash2,
  Eye,
  ToggleLeft,
  ToggleRight,
  Key,
  RefreshCw,
  Download,
  Users,
  Sparkles,
  FileSpreadsheet,
  Hash,
  Copy,
  Check,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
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

interface LectureCode {
  student_id: string;
  student_name: string;
  unique_code: string;
  is_used: boolean;
  used_at: string | null;
}

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  is_published: boolean;
  instructor_name: string;
  created_at: string;
  enrollments_count?: number;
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
  const [, setSearchParams] = useSearchParams();
  const { isAdmin, adminRole, user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Check if user can manage courses and lecture codes (any admin role)
  const canManageCourses = isAdmin && (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin");
  const canGenerateCodes = isAdmin && (adminRole === "doctor" || adminRole === "super_admin" || adminRole === "admin");

  // Generate Codes Modal State
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [lectureId, setLectureId] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState<LectureCode[]>([]);
  const [existingCodes, setExistingCodes] = useState<LectureCode[]>([]);
  const [activeTab, setActiveTab] = useState<"generate" | "existing">("generate");
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; courseId: string | null }>({
    isOpen: false,
    courseId: null,
  });

  // Access Code Modal State
  const [showAccessCodeModal, setShowAccessCodeModal] = useState(false);
  const [accessCodeCourse, setAccessCodeCourse] = useState<Course | null>(null);
  const [generatedAccessCode, setGeneratedAccessCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    try {
      setLoading(true);
      setError(null);

      // First get courses
      const { data: coursesData, error: coursesError } = await supabase
        .from("courses")
        .select("*")
        .order("created_at", { ascending: false });

      if (coursesError) throw coursesError;

      if (!coursesData || coursesData.length === 0) {
        setCourses([]);
        return;
      }

      // Get instructor names separately
      const instructorIds = [
        ...new Set(coursesData.map((c) => c.instructor_id)),
      ];
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", instructorIds);

      // Get enrollments for each course
      const courseIds = coursesData.map((c) => c.id);
      const { data: enrollmentsData, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("course_id, status")
        .in("course_id", courseIds);

      if (coursesError || profilesError || enrollmentsError) {
        throw coursesError || profilesError || enrollmentsError;
      }

      // Combine the data
      const processedCourses = coursesData.map((course) => {
        const instructor = profilesData?.find(
          (p) => p.id === course.instructor_id
        );
        const courseEnrollments =
          enrollmentsData?.filter((e) => e.course_id === course.id) || [];
        const activeEnrollments = courseEnrollments.filter(
          (e: any) => e.status === "active"
        );

        const priceNumber =
          typeof course.price === "number"
            ? course.price
            : typeof course.price === "string"
              ? Number(course.price)
              : 0;

        return {
          ...course,
          price: Number.isFinite(priceNumber) ? priceNumber : 0,
          instructor_name: instructor?.display_name || "Instructor",
          enrollments_count: activeEnrollments.length,
        };
      });

      setCourses(processedCourses);
    } catch (err) {
      console.error("Error loading courses:", err);
      setError("Failed to load courses");
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePublish = async (
    courseId: string,
    currentStatus: boolean
  ) => {
    try {
      const { error } = await supabase
        .from("courses")
        .update({ is_published: !currentStatus })
        .eq("id", courseId);

      if (error) throw error;

      setCourses((prev) =>
        prev.map((course) =>
          course.id === courseId
            ? { ...course, is_published: !currentStatus }
            : course
        )
      );
    } catch (err) {
      console.error("Error toggling course publish status:", err);
      showToast("Failed to change publish status", "error");
    }
  };

  const openGenerateModal = (course: Course) => {
    setSelectedCourse(course);
    setLectureId(course.id); // Default to course ID as lecture ID
    setGeneratedCodes([]);
    setExistingCodes([]);
    setActiveTab("generate");
    setShowGenerateModal(true);
    // Load existing codes if any
    fetchExistingCodes(course.id);
  };

  const fetchExistingCodes = async (courseId: string) => {
    try {
      const { data, error } = await supabase.rpc("get_lecture_codes_admin", {
        p_lecture_id: courseId,
      });
      if (!error && data) {
        setExistingCodes(data);
      }
    } catch (err) {
      console.error("Error fetching existing codes:", err);
    }
  };

  const generateCodes = async () => {
    if (!lectureId.trim()) {
      showToast("Please enter a Lecture ID", "warning");
      return;
    }
    
    setGenerating(true);
    try {
      const { data, error } = await supabase.rpc("generate_lecture_codes", {
        p_lecture_id: lectureId,
        p_created_by: user?.id,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        setGeneratedCodes(data);
        showToast(`Successfully generated ${data.length} unique codes!`, "success");
      } else {
        showToast("No new codes generated. All students already have codes for this lecture.", "warning");
      }
    } catch (err) {
      console.error("Error generating codes:", err);
      showToast("Error generating codes. Please ensure the lecture_codes table exists.", "error");
    } finally {
      setGenerating(false);
    }
  };

  const exportToCSV = (codes: LectureCode[]) => {
    if (codes.length === 0) return;
    
    const headers = ["Student Name", "Code", "Status", "Used At"];
    const rows = codes.map((code) => [
      code.student_name,
      code.unique_code,
      code.is_used ? "Used" : "Active",
      code.used_at ? new Date(code.used_at).toLocaleString() : "-",
    ]);

    const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `lecture-codes-${lectureId}.csv`;
    link.click();
  };

  const openAccessCodeModal = (course: Course) => {
    setAccessCodeCourse(course);
    setGeneratedAccessCode("");
    setCopied(false);
    setShowAccessCodeModal(true);
  };

  const generateAccessCode = async () => {
    if (!accessCodeCourse) return;
    setGeneratingCode(true);
    try {
      const { data, error } = await supabase.rpc("generate_course_access_code", {
        p_course_id: accessCodeCourse.id,
      });
      if (error) throw error;
      setGeneratedAccessCode(data);
      showToast("Access code generated!", "success");
    } catch (err) {
      console.error("Error generating access code:", err);
      showToast("Failed to generate access code", "error");
    } finally {
      setGeneratingCode(false);
    }
  };

  const copyAccessCode = () => {
    navigator.clipboard.writeText(generatedAccessCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Step 1: This just opens the confirm modal — does NOT delete yet
  const handleDeleteCourse = (courseId: string) => {
    setConfirmDelete({ isOpen: true, courseId });
  };
  // Step 2: This runs ONLY after user clicks "Delete" in the modal
  const executeDeleteCourse = async () => {
    const courseId = confirmDelete.courseId;
    if (!courseId) return;
    
    try {
      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", courseId);

      if (error) throw error;

      setCourses((prev) => prev.filter((course) => course.id !== courseId));
      showToast("Course deleted successfully.", "success");
    } catch (err) {
      console.error("Error deleting course:", err);
      showToast("Failed to delete course. Please try again.", "error");
    } finally {
      setConfirmDelete({ isOpen: false, courseId: null });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 gap-3">
        <div className="relative">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-gold/30 border-t-gold" />
        </div>
        <span className="text-sm text-gray-400">
          Loading courses...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-400 mb-4 text-sm">{error}</div>
        <Button onClick={loadCourses} variant="outline">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white leading-tight">
                Courses
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Manage your courses and generate lecture access codes
              </p>
            </div>
          </div>
          <div className="flex gap-2 items-center">
            {canManageCourses && courses.length > 0 && (
              <>
                <button
                  onClick={() => navigate('/admin/add-lesson')}
                  className="btn-gold-outline flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Add Lesson
                </button>
                <button
                  onClick={onCreateCourse}
                  className="btn-gold-primary flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  New Course
                </button>
              </>
            )}
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="text-center py-16 glass-premium rounded-2xl border-white/[0.06]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
              <GraduationCap className="w-8 h-8 text-gray-500" />
            </div>
            <h3 className="text-xl font-semibold text-gray-300 mb-2">
              No Courses Yet
            </h3>
            <p className="text-gray-500 mb-6">
              Create your first course to get started
            </p>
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
                    <Badge variant={course.price === 0 ? "secondary" : "default"}>
                      {course.price === 0 ? "Free" : `${course.price} EGP`}
                    </Badge>
                    {canManageCourses && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            handleTogglePublish(course.id, course.is_published)
                          }
                          className={`p-1.5 rounded-lg transition-all duration-300 ${
                            course.is_published
                              ? "text-emerald-400 hover:bg-emerald-500/10"
                              : "text-gray-500 hover:bg-white/5"
                          }`}
                          title={course.is_published ? "Unpublish" : "Publish"}
                        >
                          {course.is_published ? (
                            <ToggleRight className="w-5 h-5" />
                          ) : (
                            <ToggleLeft className="w-5 h-5" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                  <CardTitle className="text-lg line-clamp-2">
                    {course.title}
                  </CardTitle>
                  <CardDescription className="line-clamp-3">
                    {course.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm text-gray-400">
                      <span>By: {course.instructor_name}</span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {course.enrollments_count}
                      </span>
                    </div>

                    <div className="divider-gold" />

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex gap-2">
                        {canManageCourses && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onEditCourse?.(course)}
                            title="Edit Course"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        {canGenerateCodes && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openGenerateModal(course)}
                            title="Generate Unique Lecture Codes"
                            className="border-gold/30 text-gold hover:bg-gold/10 hover:border-gold/50 flex items-center gap-1"
                          >
                            <Key className="w-4 h-4" />
                            <span className="hidden sm:inline">Codes</span>
                          </Button>
                        )}
                        {canGenerateCodes && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openAccessCodeModal(course)}
                            title="Generate Access Code"
                            className="border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/50 flex items-center gap-1"
                          >
                            <Hash className="w-4 h-4" />
                            <span className="hidden sm:inline">Access</span>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            navigate(`/courses/${course.id}`)
                          }
                          title="View Course"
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
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Generate Codes Modal */}
      {showGenerateModal && selectedCourse && (
        <div className="fixed inset-0 modal-luxury-backdrop flex items-center justify-center p-4 z-50">
          <div className="glass-premium rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] max-w-lg w-full border-gold/[0.08]">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
                    <Key className="w-4 h-4 text-gold" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Lecture Codes</h3>
                    <p className="text-xs text-gray-500">{selectedCourse.title}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="p-1.5 text-gray-500 hover:text-gold rounded-lg hover:bg-white/5 transition-all duration-300"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="divider-gold mb-4" />

              {/* Tab Toggle */}
              <div className="tab-toggle-luxury mb-4 flex">
                <button
                  onClick={() => setActiveTab("generate")}
                  className={`flex-1 py-2 text-sm font-medium ${activeTab === "generate" ? "tab-active" : "text-gray-400"}`}
                >
                  Generate
                </button>
                <button
                  onClick={() => setActiveTab("existing")}
                  className={`flex-1 py-2 text-sm font-medium ${activeTab === "existing" ? "tab-active" : "text-gray-400"}`}
                >
                  Existing ({existingCodes.length})
                </button>
              </div>

              {activeTab === "generate" ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-1.5">Lecture / Course ID</label>
                    <input
                      type="text"
                      value={lectureId}
                      onChange={(e) => setLectureId(e.target.value)}
                      className="gold-input w-full px-3 py-2 rounded-lg text-sm"
                      placeholder="Enter lecture or course ID"
                    />
                  </div>
                  <button
                    onClick={generateCodes}
                    disabled={generating}
                    className="btn-gold-primary w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    {generating ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-obsidian/30 border-t-obsidian" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Codes
                      </>
                    )}
                  </button>

                  {generatedCodes.length > 0 && (
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                      <p className="text-sm text-emerald-400 font-medium mb-2">
                        Generated {generatedCodes.length} codes!
                      </p>
                      <div className="max-h-40 overflow-y-auto admin-scrollbar space-y-1">
                        {generatedCodes.map((code, i) => (
                          <div key={i} className="flex items-center justify-between text-xs text-gray-400 px-2 py-1 bg-white/[0.02] rounded">
                            <span>{code.student_name}</span>
                            <code className="text-gold font-mono">{code.unique_code}</code>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {existingCodes.length > 0 ? (
                    <div>
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs text-gray-500">{existingCodes.length} codes total</span>
                        <button
                          onClick={() => exportToCSV(existingCodes)}
                          className="flex items-center gap-1.5 text-xs text-gold hover:text-gold-light transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export CSV
                        </button>
                      </div>
                      <div className="max-h-60 overflow-y-auto admin-scrollbar space-y-1">
                        {existingCodes.map((code, i) => (
                          <div key={i} className="flex items-center justify-between px-3 py-2 bg-white/[0.02] rounded-lg hover:bg-white/[0.04] transition-colors text-xs">
                            <span className="text-gray-300">{code.student_name}</span>
                            <div className="flex items-center gap-3">
                              <code className="text-gold font-mono">{code.unique_code}</code>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                code.is_used
                                  ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              }`}>
                                {code.is_used ? 'Used' : 'Active'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Key className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                      <p className="text-sm text-gray-500">No codes generated yet</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Access Code Modal */}
      {showAccessCodeModal && accessCodeCourse && (
        <div className="fixed inset-0 modal-luxury-backdrop flex items-center justify-center p-4 z-50">
          <div className="glass-premium rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] max-w-md w-full border-gold/[0.08]">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/20 flex items-center justify-center">
                    <Hash className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Access Code</h3>
                    <p className="text-xs text-gray-500">{accessCodeCourse.title}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAccessCodeModal(false)}
                  className="p-1.5 text-gray-500 hover:text-gold rounded-lg hover:bg-white/5 transition-all duration-300"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="divider-gold mb-4" />

              {!generatedAccessCode ? (
                <div className="space-y-4">
                  <p className="text-sm text-gray-400">
                    Generate a one-time access code for this course. The student can redeem it to get instant access.
                  </p>
                  <button
                    onClick={generateAccessCode}
                    disabled={generatingCode}
                    className="btn-gold-primary w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2"
                  >
                    {generatingCode ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-2 border-obsidian/30 border-t-obsidian" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Generate Code
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4">
                    <p className="text-xs text-emerald-400 font-medium mb-2">Code generated successfully!</p>
                    <div className="flex items-center justify-between bg-white/[0.05] rounded-lg px-4 py-3">
                      <code className="text-lg font-mono font-bold text-white tracking-widest">{generatedAccessCode}</code>
                      <button
                        onClick={copyAccessCode}
                        className="p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors"
                        title="Copy code"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => { setGeneratedAccessCode(""); setCopied(false); }}
                    className="btn-gold-outline w-full py-2.5 rounded-lg text-sm font-semibold"
                  >
                    Generate Another
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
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
