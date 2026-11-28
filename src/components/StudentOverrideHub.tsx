import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { isDeveloperEmail } from "../constants/developer";
import {
  Search, CheckCircle2, AlertCircle, X,
  RotateCcw, BookOpen, Lock, Smartphone,
} from "lucide-react";

interface StudentResult {
  user_id: string;
  email: string;
  first_name: string;
  last_name: string;
  academic_level: string;
}

interface StudentOverrideHubProps {
  initialStudentId?: string;
  initialStudentEmail?: string;
}

export function StudentOverrideHub({ initialStudentId, initialStudentEmail }: StudentOverrideHubProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [students, setStudents] = useState<StudentResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentResult | null>(null);
  const [processingAction, setProcessingAction] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const searchStudents = useCallback(async (query: string) => {
    if (query.length < 2) {
      setStudents([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, display_name, academic_level, email")
        .or(`full_name.ilike.%${query}%,display_name.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(20);

      if (error) throw error;

      const mapped: StudentResult[] = (data || []).map((p: any) => ({
        user_id: p.id,
        email: p.email || "",
        first_name: p.display_name?.split(" ")[0] || p.full_name?.split(" ")[0] || p.email?.split("@")[0] || "Unknown",
        last_name: p.display_name?.split(" ").slice(1).join(" ") || p.full_name?.split(" ").slice(1).join(" ") || "",
        academic_level: p.academic_level || "",
      }));
      setStudents(mapped);
    } catch (err: any) {
      console.error("Error searching students:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => searchStudents(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery, searchStudents]);

  useEffect(() => {
    if (initialStudentId) {
      const autoSelect = async () => {
        try {
          const { data, error } = await supabase
            .from("all_users_view")
            .select("user_id, email, first_name, last_name, academic_level")
            .eq("user_id", initialStudentId)
            .single();
          if (!error && data) {
            setSelectedStudent({
              user_id: data.user_id,
              email: data.email || "",
              first_name: data.first_name || data.email?.split("@")[0] || "Unknown",
              last_name: data.last_name || "",
              academic_level: data.academic_level || "",
            });
          }
        } catch { /* noop */ }
      };
      autoSelect();
    }
  }, [initialStudentId]);

  const resetQuizAttempts = async () => {
    if (!selectedStudent) return;
    if (selectedStudent && isDeveloperEmail(selectedStudent.email)) {
      console.warn("Unauthorized: Developer account quiz reset is strictly protected.");
      return;
    }
    setProcessingAction("quiz");
    setMessage(null);
    try {
      const { data, error } = await supabase.rpc("reset_student_quiz_attempts", {
        p_student_id: selectedStudent.user_id,
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to reset quiz attempts");
      setMessage({ type: "success", text: `Quiz attempts cleared for ${selectedStudent.email}` });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to reset quiz attempts" });
    } finally {
      setProcessingAction(null);
    }
  };

  const grantCourseAccess = async () => {
    if (!selectedStudent) return;
    if (selectedStudent && isDeveloperEmail(selectedStudent.email)) {
      console.warn("Unauthorized: Developer account course access grant is strictly protected.");
      return;
    }
    setProcessingAction("course");
    setMessage(null);
    try {
      const { data, error } = await supabase.rpc("grant_student_course_access", {
        p_student_id: selectedStudent.user_id,
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to grant course access");
      setMessage({
        type: "success",
        text: `Granted access to ${data.new_enrollments} course(s) for ${selectedStudent.email}`,
      });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to grant course access" });
    } finally {
      setProcessingAction(null);
    }
  };

  const clearDeviceLock = async () => {
    if (!selectedStudent) return;
    if (selectedStudent && isDeveloperEmail(selectedStudent.email)) {
      console.warn("Unauthorized: Developer account device lock clear is strictly protected.");
      return;
    }
    setProcessingAction("device");
    setMessage(null);
    try {
      const { data, error } = await supabase.rpc("clear_student_device_lock", {
        p_student_id: selectedStudent.user_id,
      });

      if (error) throw error;
      if (!data.success) throw new Error(data.error || "Failed to clear device lock");
      setMessage({ type: "success", text: `Device lock cleared for ${selectedStudent.email}` });
    } catch (err: any) {
      setMessage({ type: "error", text: err.message || "Failed to clear device lock" });
    } finally {
      setProcessingAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20">
          <Smartphone className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            Student Override Hub
          </h2>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Override privileges for students — quiz resets, course access, device unlocks
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search students by name or email..."
          className="gold-input w-full pl-10 pr-4 py-2.5 rounded-lg text-sm"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gold" />
          </div>
        )}
      </div>

      {/* Student search results */}
      {students.length > 0 && !selectedStudent && (
        <div className="bg-[#111111] border border-gray-800 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
          {students.map((s) => (
            <button
              key={s.user_id}
              onClick={() => { setSelectedStudent(s); setStudents([]); setSearchQuery(""); }}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-white/5 dark:hover:bg-white/[0.06] transition-colors text-left border-b border-gray-800 last:border-0"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500/30 to-blue-500/30 flex items-center justify-center border border-blue-500/30 shrink-0">
                <span className="text-xs font-bold text-blue-300">
                  {s.first_name.charAt(0)}{s.last_name.charAt(0)}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-medium text-white text-sm truncate">
                  {s.first_name} {s.last_name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 truncate">{s.email}</div>
              </div>
              {s.academic_level && (
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-300 rounded text-[10px] font-medium border border-blue-500/20 shrink-0">
                  {isDeveloperEmail(s.email) ? 'Developer' : s.academic_level}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Selected student */}
      {selectedStudent && (
        <div className="bg-[#111111] border border-blue-500/30 rounded-xl p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500/30 to-blue-500/30 flex items-center justify-center border border-blue-500/30">
                <span className="text-sm font-bold text-blue-300">
                  {selectedStudent.first_name.charAt(0)}{selectedStudent.last_name.charAt(0)}
                </span>
              </div>
              <div>
                <div className="font-medium text-white">
                  {selectedStudent.first_name} {selectedStudent.last_name}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{selectedStudent.email}</div>
              </div>
            </div>
            <button
              onClick={() => setSelectedStudent(null)}
              className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Message */}
          {message && (
            <div className={`mb-4 p-3 rounded-lg flex items-start gap-2 text-sm ${
              message.type === "success"
                ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border border-red-500/30 text-red-400"
            }`}>
              {message.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {isDeveloperEmail(selectedStudent.email) ? (
            <div className="flex flex-col items-center justify-center p-6 rounded-xl bg-[#0a0a0a] border border-blue-500/20 text-center">
              <div className="p-3 rounded-full bg-blue-500/10 mb-3">
                <Lock className="w-6 h-6 text-blue-400" />
              </div>
              <p className="text-sm font-medium text-white">Developer Account — Protected</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Override actions are disabled for the developer account.</p>
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Reset Quiz Attempts */}
            <button
              onClick={resetQuizAttempts}
              disabled={processingAction !== null}
              className="flex flex-col items-center gap-2 p-4 rounded-xl bg-[#0a0a0a] border border-gray-800 hover:border-amber-500/30 hover:bg-amber-500/5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              <div className="p-2 rounded-lg bg-amber-500/20 group-hover:bg-amber-500/30 transition-colors">
                <RotateCcw className="w-5 h-5 text-amber-400" />
              </div>
              <div className="text-center">
                <div className="text-sm font-medium text-white">Reset Quiz Attempts</div>
                <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">Clears all quiz attempt records</div>
              </div>
              {processingAction === "quiz" && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-amber-500" />
              )}
            </button>

            {/* Manual Course Access */}
            <button
              onClick={grantCourseAccess}
              disabled={processingAction !== null}
              className="flex flex-col items-center gap-2 p-4 rounded-xl bg-[#0a0a0a] border border-gray-800 hover:border-blue-500/30 hover:bg-blue-500/5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              <div className="p-2 rounded-lg bg-blue-500/20 group-hover:bg-blue-500/30 transition-colors">
                <BookOpen className="w-5 h-5 text-blue-400" />
              </div>
              <div className="text-center">
                <div className="text-sm font-medium text-white">Grant Course Access</div>
                <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">Enroll in all published courses</div>
              </div>
              {processingAction === "course" && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500" />
              )}
            </button>

            {/* Clear Device Lock */}
            <button
              onClick={clearDeviceLock}
              disabled={processingAction !== null}
              className="flex flex-col items-center gap-2 p-4 rounded-xl bg-[#0a0a0a] border border-gray-800 hover:border-red-500/30 hover:bg-red-500/5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              <div className="p-2 rounded-lg bg-red-500/20 group-hover:bg-red-500/30 transition-colors">
                <Lock className="w-5 h-5 text-red-400" />
              </div>
              <div className="text-center">
                <div className="text-sm font-medium text-white">Clear Device Lock</div>
                <div className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5">Remove device session restrictions</div>
              </div>
              {processingAction === "device" && (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-500" />
              )}
            </button>
          </div>
          )}
        </div>
      )}

      {!selectedStudent && students.length === 0 && !loading && (
        <div className="text-center py-12">
          <Smartphone className="w-12 h-12 text-gray-600 dark:text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500 dark:text-gray-400 text-sm">Search for a student to manage their privileges</p>
          <p className="text-gray-600 dark:text-gray-400 text-xs mt-1">Type at least 2 characters to search</p>
        </div>
      )}
    </div>
  );
}
