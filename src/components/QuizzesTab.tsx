import { useState, useMemo, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Eye,
  Trash2,
  Search,
  SortAsc,
  SortDesc,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Star,
  Bell,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Settings,
  Save,
  HelpCircle,
  CopyX,
  Shuffle,
  Timer,
  Plus,
  Play,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { QuizWithRatings } from "../types/database";
import { supabase } from "../lib/supabase";
import { toast } from "react-hot-toast";
import { QuizQuestionBuilder } from "./QuizQuestionBuilder";
import { CreateQuizModal } from "./CreateQuizModal";
import { ConfirmActionModal, CRITICAL_ACTIONS } from "./ui/ConfirmActionModal";

interface CourseItem {
  id: number;
  title: string;
}

interface QuizzesTabProps {
  quizzes: QuizWithRatings[];
  totalCount?: number;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onDeleteQuiz: (id: string) => void;
  onUpdateStatus: (id: string, status: "approved" | "rejected") => void;
  onSearch?: (term: string) => void;
  onCourseFilter?: (courseId: string) => void;
  isLoading?: boolean;
}

interface DisplaySettingsMap {
  [quizId: string]: {
    show_score_only: boolean;
    show_full_answers: boolean;
    send_notification_on_release: boolean;
    results_released: boolean;
    results_visible_at: string | null;
    results_visibility_mode: string;
  } | null;
}

export function QuizzesTab({
  quizzes,
  totalCount = 0,
  currentPage: externalPage = 1,
  totalPages: externalTotalPages = 1,
  onPageChange,
  onDeleteQuiz,
  onUpdateStatus,
  onSearch,
  onCourseFilter,
  isLoading = false,
}: QuizzesTabProps) {
  const { user, adminRole } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"date" | "title">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(externalPage);
  const [editingControlsId, setEditingControlsId] = useState<string | null>(null);
  const [showCreateQuiz, setShowCreateQuiz] = useState(false);
  const [controlsDraft, setControlsDraft] = useState<Record<string, {
    results_visibility_mode: string;
    expires_at: string;
    delete_at: string;
    duration_seconds: string;
    show_score_only: boolean;
    show_full_answers: boolean;
    send_notification_on_release: boolean;
    anti_cheat_disable_copy: boolean;
    anti_cheat_tab_switch_limit: string;
    shuffle_questions: boolean;
    max_attempts: string;
    results_visible_at: string;
  }>>({});
  const [savingControlsId, setSavingControlsId] = useState<string | null>(null);
  const [displaySettings, setDisplaySettings] = useState<DisplaySettingsMap>({});
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [activeQuizIdForQuestions, setActiveQuizIdForQuestions] = useState<string | null>(null);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [releasingQuizId, setReleasingQuizId] = useState<string | null>(null);
  const [pendingDeleteQuizId, setPendingDeleteQuizId] = useState<string | null>(null);
  const [pendingDeleteQuizTitle, setPendingDeleteQuizTitle] = useState<string>("");
  const [isDeletingQuiz, setIsDeletingQuiz] = useState(false);
  const itemsPerPage = 10;

  const quizIds = useMemo(() => quizzes.map((q) => q.id), [quizzes]);

  const fetchDisplaySettings = useCallback(async () => {
    if (quizIds.length === 0) return;
    setLoadingSettings(true);
    try {
      const { data, error } = await supabase
        .from("quiz_display_settings")
        .select("*")
        .in("quiz_id", quizIds);
      if (error) {
        console.warn("quiz_display_settings fetch failed (table may not exist yet):", error.message);
        // If table doesn't exist, set empty map - button logic falls back to quiz columns
        setDisplaySettings({});
        return;
      }
      const map: DisplaySettingsMap = {};
      (data || []).forEach((row: any) => {
        map[row.quiz_id] = {
          show_score_only: row.show_score_only,
          show_full_answers: row.show_full_answers,
          send_notification_on_release: row.send_notification_on_release,
          results_released: row.results_released,
          results_visible_at: row.results_visible_at,
          results_visibility_mode: row.results_visibility_mode || "immediate",
        };
      });
      setDisplaySettings(map);
    } catch (err) {
      console.warn("Error fetching quiz_display_settings (non-fatal):", err);
      setDisplaySettings({});
    } finally {
      setLoadingSettings(false);
    }
  }, [quizIds]);

  useEffect(() => {
    fetchDisplaySettings();
  }, [fetchDisplaySettings]);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("id, title")
          .order("title");

        if (error) {
          console.error("[QuizzesTab] Failed to fetch courses:", error);
          return;
        }
        setCourses(data || []);
      } catch (err) {
        console.error("[QuizzesTab] Failed to fetch courses:", err);
      }
    };
    fetchCourses();
  }, []);

  const filteredQuizzes = useMemo(() => {
    let filtered = quizzes;
    // Client-side sorting only (search and filtering are server-side now)
    filtered.sort((a, b) => {
      let aValue: any, bValue: any;
      switch (sortBy) {
        case "title":
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
          break;
        case "date":
        default:
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
      }
      if (sortOrder === "asc") {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });
    return filtered;
  }, [quizzes, sortBy, sortOrder]);

  // Use server-side pagination if available, otherwise fallback to client-side
  const useServerPagination = !!onPageChange;
  const effectiveTotalPages = useServerPagination ? externalTotalPages : Math.ceil(quizzes.length / itemsPerPage);
  const effectiveCurrentPage = useServerPagination ? externalPage : currentPage;
  const startIndex = (effectiveCurrentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentQuizzes = useServerPagination ? filteredQuizzes : filteredQuizzes.slice(startIndex, endIndex);

  useMemo(() => {
    setCurrentPage(1);
  }, [searchTerm, sortBy, sortOrder]);

  const handleToggleResultsRelease = async (quiz: QuizWithRatings) => {
    const currentlyReleased =
      displaySettings[quiz.id]?.results_released === true ||
      (quiz as any).results_released === true;
    const newReleasedState = !currentlyReleased;

    setReleasingQuizId(quiz.id);
    try {
      const settings = displaySettings[quiz.id];
      const sendNotifications = settings?.send_notification_on_release !== false;

      // Upsert display settings — non-fatal if table doesn't exist yet
      const { error: upsertError } = await supabase
        .from("quiz_display_settings")
        .upsert({
          quiz_id: quiz.id,
          results_released: newReleasedState,
          show_score_only: settings?.show_score_only ?? false,
          show_full_answers: settings?.show_full_answers ?? true,
          send_notification_on_release: settings?.send_notification_on_release ?? true,
          updated_at: new Date().toISOString(),
        }, { onConflict: "quiz_id" });

      if (upsertError) {
        console.warn("Could not upsert quiz_display_settings (non-fatal):", upsertError.message);
      }

      // Also update the quiz table column for backward compatibility
      await supabase
        .from("quizzes")
        .update({ results_released: newReleasedState })
        .eq("id", quiz.id);

      // Send notifications only when publishing (not when hiding)
      if (newReleasedState && sendNotifications) {
        const { data: attempts, error: attemptsError } = await supabase
          .from("quiz_attempts")
          .select("user_id, score, total_questions")
          .eq("quiz_id", quiz.id)
          .not("finished_at", "is", null);

        if (attemptsError) throw attemptsError;

        if (attempts && attempts.length > 0) {
          const notifications = attempts.map((attempt: any) => ({
            user_id: attempt.user_id,
            title: "Quiz Results Released",
            message: `Your results for "${quiz.title}" are out! You scored ${attempt.score}/${attempt.total_questions}.`,
            type: "quiz_reminder" as const,
            related_id: quiz.id,
            related_type: "quiz",
          }));

          const { error: notifError } = await supabase
            .from("notifications")
            .insert(notifications);

          if (notifError) throw notifError;
        }
      }

      await fetchDisplaySettings();
      toast.success(
        newReleasedState
          ? `Results published for "${quiz.title}"`
          : `Results hidden for "${quiz.title}"`,
        { duration: 2500 }
      );
    } catch (error) {
      console.error("Error toggling results release:", error);
      toast.error("Failed to update results visibility. Please try again.");
    } finally {
      setReleasingQuizId(null);
    }
  };

  // Update delayed release time for a quiz
  const handleUpdateDelayedReleaseTime = async (quizId: string, newTime: string) => {
    const isoTime = toSafeISO(newTime);
    if (!isoTime) {
      toast.error("Invalid date/time format");
      return;
    }

    try {
      // Update quiz_display_settings
      const { error: settingsError } = await supabase
        .from("quiz_display_settings")
        .upsert({
          quiz_id: quizId,
          results_visible_at: isoTime,
          updated_at: new Date().toISOString(),
        }, { onConflict: "quiz_id" });

      if (settingsError) {
        console.warn("Could not update quiz_display_settings (non-fatal):", settingsError.message);
      }

      // Also update quizzes table for backward compatibility
      await supabase
        .from("quizzes")
        .update({ results_visible_at: isoTime })
        .eq("id", quizId);

      await fetchDisplaySettings();
      toast.success("Release time updated successfully", { duration: 2000 });
    } catch (error) {
      console.error("Error updating release time:", error);
      toast.error("Failed to update release time. Please try again.");
    }
  };

  // Publish results and notify students (for Manual mode)
  const handlePublishAndNotify = async (quiz: QuizWithRatings) => {
    const currentlyReleased =
      displaySettings[quiz.id]?.results_released === true ||
      (quiz as any).results_released === true;

    if (currentlyReleased) {
      toast.success("Results are already published");
      return;
    }

    setReleasingQuizId(quiz.id);
    try {
      const settings = displaySettings[quiz.id];
      const sendNotifications = settings?.send_notification_on_release !== false;

      // Update results_released to true
      const { error: upsertError } = await supabase
        .from("quiz_display_settings")
        .upsert({
          quiz_id: quiz.id,
          results_released: true,
          show_score_only: settings?.show_score_only ?? false,
          show_full_answers: settings?.show_full_answers ?? true,
          send_notification_on_release: settings?.send_notification_on_release ?? true,
          updated_at: new Date().toISOString(),
        }, { onConflict: "quiz_id" });

      if (upsertError) {
        console.warn("Could not upsert quiz_display_settings (non-fatal):", upsertError.message);
      }

      // Also update the quiz table column
      await supabase
        .from("quizzes")
        .update({ results_released: true })
        .eq("id", quiz.id);

      // Send notifications to all students who attempted the quiz
      if (sendNotifications) {
        const { data: attempts, error: attemptsError } = await supabase
          .from("quiz_attempts")
          .select("user_id, score, total_questions")
          .eq("quiz_id", quiz.id)
          .not("finished_at", "is", null);

        if (attemptsError) throw attemptsError;

        if (attempts && attempts.length > 0) {
          const notifications = attempts.map((attempt: any) => ({
            user_id: attempt.user_id,
            title: "Quiz Results Published",
            message: `Your results for "${quiz.title}" have been published! You scored ${attempt.score}/${attempt.total_questions}. Tap to view your results.`,
            type: "quiz_reminder" as const,
            related_id: quiz.id,
            related_type: "quiz",
          }));

          const { error: notifError } = await supabase
            .from("notifications")
            .insert(notifications);

          if (notifError) throw notifError;

          toast.success(`Results published and ${attempts.length} student(s) notified!`, { duration: 3000 });
        } else {
          toast.success("Results published! No students attempted this quiz yet.", { duration: 2500 });
        }
      } else {
        toast.success("Results published without notifications", { duration: 2500 });
      }

      await fetchDisplaySettings();
    } catch (error) {
      console.error("Error publishing results:", error);
      toast.error("Failed to publish results. Please try again.");
    } finally {
      setReleasingQuizId(null);
    }
  };

  const toLocalDatetime = (iso: string | null | undefined) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const toSafeISO = (val: string | null | undefined): string | null => {
    if (!val) return null;
    const d = new Date(val);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  };

  const startEditingControls = (quiz: QuizWithRatings) => {
    setEditingControlsId(quiz.id);

    const settings = displaySettings[quiz.id];

    setControlsDraft((prev) => ({
      ...prev,
      [quiz.id]: {
        results_visibility_mode: (quiz as any).results_visibility_mode || "immediate",
        expires_at: toLocalDatetime((quiz as any).expires_at),
        delete_at: toLocalDatetime((quiz as any).delete_at),
        duration_seconds: (quiz as any).duration_seconds?.toString() || "",
        show_score_only: settings?.show_score_only ?? false,
        show_full_answers: settings?.show_full_answers ?? true,
        send_notification_on_release: settings?.send_notification_on_release ?? true,
        anti_cheat_disable_copy: (quiz as any).anti_cheat_disable_copy ?? false,
        anti_cheat_tab_switch_limit: (quiz as any).anti_cheat_tab_switch_limit?.toString() ?? "",
        shuffle_questions: (quiz as any).shuffle_questions ?? false,
        max_attempts: (quiz as any).max_attempts?.toString() ?? "",
        results_visible_at: toLocalDatetime(settings?.results_visible_at || (quiz as any).results_visible_at),
      },
    }));
  };

  const updateControlsDraft = (quizId: string, field: string, value: string) => {
    setControlsDraft((prev) => ({
      ...prev,
      [quizId]: { ...prev[quizId], [field]: value },
    }));
  };

  const handleSaveControls = async (quizId: string) => {
    const draft = controlsDraft[quizId];
    if (!draft) return;

    setSavingControlsId(quizId);

    try {
      // Determine results_released based on mode
      let resultsReleased = false;
      let resultsVisibleAt: string | null = null;
      if (draft.results_visibility_mode === "immediate") {
        resultsReleased = true;
      } else if (draft.results_visibility_mode === "delayed") {
        resultsReleased = false;
        resultsVisibleAt = toSafeISO(draft.results_visible_at);
      } else {
        // manual - keep current released state or default false
        resultsReleased = displaySettings[quizId]?.results_released ?? false;
      }

      // Attempt upsert into quiz_display_settings — non-fatal if table doesn't exist yet
      const { error: settingsError } = await supabase
        .from("quiz_display_settings")
        .upsert({
          quiz_id: quizId,
          show_score_only: draft.show_score_only,
          show_full_answers: draft.show_full_answers,
          send_notification_on_release: draft.send_notification_on_release,
          results_released: resultsReleased,
          results_visible_at: resultsVisibleAt,
          anti_cheat_disable_copy: draft.anti_cheat_disable_copy,
          anti_cheat_tab_switch_limit: draft.anti_cheat_tab_switch_limit ? parseInt(draft.anti_cheat_tab_switch_limit) : null,
          shuffle_questions: draft.shuffle_questions,
          updated_at: new Date().toISOString(),
        }, { onConflict: "quiz_id" });

      if (settingsError) {
        console.warn("Could not upsert quiz_display_settings (non-fatal):", settingsError.message);
      }

      // Also update visibility mode fields on the quizzes table (for backward compat)
      const updatePayload: Record<string, any> = {
        results_visibility_mode: draft.results_visibility_mode,
        expires_at: toSafeISO(draft.expires_at),
        delete_at: toSafeISO(draft.delete_at),
        duration_seconds: draft.duration_seconds ? parseInt(draft.duration_seconds) : null,
        results_released: resultsReleased,
        results_visible_at: resultsVisibleAt,
        anti_cheat_disable_copy: draft.anti_cheat_disable_copy,
        anti_cheat_tab_switch_limit: draft.anti_cheat_tab_switch_limit ? parseInt(draft.anti_cheat_tab_switch_limit) : null,
        shuffle_questions: draft.shuffle_questions,
        max_attempts: draft.max_attempts.trim() !== "" ? parseInt(draft.max_attempts) : null,
      };

      const { error } = await supabase
        .from("quizzes")
        .update(updatePayload)
        .eq("id", quizId);

      if (error) {
        console.warn("Could not update quiz columns (non-fatal):", error.message);
      }

      await fetchDisplaySettings();
      setEditingControlsId(null);
      alert("Quiz controls saved successfully!");
    } catch (error) {
      console.error("Error saving quiz controls:", error);
      alert("Error saving controls. Please try again.");
    } finally {
      setSavingControlsId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 shadow-sm">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">
            Quiz Management <span className="text-purple-600 text-xl md:text-2xl font-bold ml-2">({filteredQuizzes.length} of {quizzes.length})</span>
          </h2>
        </div>
        {(adminRole === "admin" || adminRole === "super_admin") && (
          <button
            onClick={() => setShowCreateQuiz(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg shadow-purple-500/25 transition transform active:scale-95 text-base"
          >
            <Plus className="w-5 h-5" />
            Create New Quiz
          </button>
        )}
      </div>

      {quizzes.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-3xl p-16 md:p-20 flex flex-col items-center justify-center text-center shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
          <div className="w-32 h-32 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600 mb-6 shadow-sm relative">
            <BookOpen className="w-14 h-14" />
            <span className="absolute -top-2 -right-2 text-purple-400 text-lg">✨</span>
          </div>
          <h3 className="text-2xl md:text-3xl font-bold text-slate-900 mb-2">No Quizzes Yet</h3>
          <p className="text-sm md:text-base text-slate-400 max-w-md">
            Click "Create New Quiz" above to add your first quiz
          </p>
        </div>
      ) : (
        <>
      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by title or description..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  onSearch?.(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition"
              />
            </div>
          </div>
          <div className="w-full lg:w-48">
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                onCourseFilter?.(e.target.value);
                setCurrentPage(1);
              }}
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
            >
              <option value="">All Courses</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id.toString()}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full lg:w-48">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
            >
              <option value="date">Sort by Date</option>
              <option value="title">Sort by Title</option>
            </select>
          </div>
          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-slate-500 hover:text-purple-600 border border-slate-200 hover:border-purple-300 transition-all duration-300"
          >
            {sortOrder === "asc" ? (
              <SortAsc className="w-4 h-4" />
            ) : (
              <SortDesc className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Quizzes List */}
      <div className="space-y-3">
        {          currentQuizzes.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-12 text-center shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
              <Eye className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">No Results</h3>
            <p className="text-sm text-slate-400">No quizzes match the selected search criteria</p>
          </div>
        ) : (
          currentQuizzes.map((quiz) => {
            const settings = displaySettings[quiz.id];
            const quizMode = (quiz as any).results_visibility_mode || settings?.results_visibility_mode;
            const isManualMode = quizMode === "manual";
            const isDelayedMode = quizMode === "delayed";
            // Check BOTH quiz_display_settings AND the quiz column for release status
            const isReleased =
              settings?.results_released === true ||
              (quiz as any).results_released === true;
            // Force-render: show button for ANY manual-mode quiz that hasn't been released
            const showReleaseButton = isManualMode && !isReleased;

            return (
              <div
                key={quiz.id}
                className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(124,58,237,0.08)] hover:border-purple-200 transition-all duration-300 group"
              >
                <div className="flex flex-col gap-2 md:flex-row-reverse md:justify-between items-start mb-3">
                  {quiz.image_url && (
                    <img
                      src={quiz.image_url}
                      alt=""
                      className="w-20 h-20 rounded-xl object-cover border border-slate-100 flex-shrink-0"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                      loading="lazy"
                    />
                  )}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`w-2 h-2 rounded-full ${
                        quiz.status === "approved"
                          ? "bg-emerald-500"
                          : quiz.status === "rejected"
                          ? "bg-red-500"
                          : "bg-amber-500"
                      }`} />
                      <h3 className="text-base font-semibold text-slate-900">
                        {quiz.title}
                      </h3>
                    </div>
                    {quiz.description && (() => {
                      const raw = quiz.description;
                      if (raw.startsWith('{') || raw.startsWith('[')) {
                        try {
                          const parsed = JSON.parse(raw);
                          if (parsed && typeof parsed === 'object' && parsed.description) {
                            return <p className="text-slate-500 mb-3 text-sm leading-relaxed">{parsed.description}</p>;
                          }
                          return null;
                        } catch (e) {
                          return <p className="text-slate-500 mb-3 text-sm leading-relaxed">{raw}</p>;
                        }
                      }
                      return <p className="text-slate-500 mb-3 text-sm leading-relaxed">{raw}</p>;
                    })()}
                    <div className="flex flex-wrap gap-2 text-xs">
                      {quiz.subject && (
                        <span className="px-2.5 py-1 bg-purple-50 text-purple-600 rounded-full border border-purple-100">
                          {quiz.subject}
                        </span>
                      )}
                      {quiz.department && (
                        <span className="px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full border border-blue-100">
                          {quiz.department}
                        </span>
                      )}
                      {(quiz as any).secondary_level && (
                        <span className="px-2.5 py-1 bg-indigo-50 text-indigo-600 rounded-full border border-indigo-100">
                          {(quiz as any).secondary_level}
                        </span>
                      )}
                      {(quiz as any).unit_name && (
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">
                          Unit: {(quiz as any).unit_name}
                        </span>
                      )}
                      <span className="px-2.5 py-1 bg-slate-50 text-slate-500 rounded-full border border-slate-100">
                        Source: {quiz.source_type === 'manual' ? 'Manual' : 'AI Generated'}
                      </span>
                      {quiz.avg_rating > 0 && (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-600 rounded-full border border-amber-100">
                          <Star className="w-3 h-3 fill-amber-400" />
                          {quiz.avg_rating} ({quiz.reviews_count})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 mt-2 md:mt-0 flex-wrap">
                    {quiz.status === "approved" && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (!user) {
                            navigate(`/login?redirect=${encodeURIComponent(`/quiz-exam/${quiz.id}`)}`);
                            return;
                          }
                          navigate(`/quiz-exam/${quiz.id}`);
                        }}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-md shadow-emerald-500/20 hover:from-emerald-600 hover:to-emerald-700 transition-all duration-300"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Quiz
                      </button>
                    )}
                    {(quiz.status === "pending" || !quiz.status) && (
                      <>
                        <button
                          onClick={() => onUpdateStatus(quiz.id, "approved")}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                          Approve
                        </button>
                        <button
                          onClick={() => onUpdateStatus(quiz.id, "rejected")}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5 inline mr-1" />
                          Reject
                        </button>
                      </>
                    )}
                    {/* Publish Results Button for Manual mode */}
                    {isManualMode && (
                      <button
                        onClick={() => handleToggleResultsRelease(quiz)}
                        disabled={releasingQuizId === quiz.id || isReleased}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${
                          isReleased
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                            : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-500/20 active:scale-[0.98]"
                        }`}
                        title={isReleased ? "Results already published" : "Publish results to students"}
                      >
                        {releasingQuizId === quiz.id ? (
                          <span className="h-3 w-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {isReleased ? "Published" : "Publish Results"}
                      </button>
                    )}
                    {/* Live Controls - Quick Status & Actions */}
                    {(isManualMode || isDelayedMode) && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-100">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${isReleased ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                          <span className="text-xs font-medium text-slate-600">
                            {isReleased ? "Results Published" : isDelayedMode ? "Scheduled Release" : "Pending Release"}
                          </span>
                        </div>
                        {isDelayedMode && !isReleased && settings?.results_visible_at && (
                          <span className="text-[10px] text-slate-400">
                            ({new Date(settings.results_visible_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })})
                          </span>
                        )}
                      </div>
                    )}
                    <button
                      onClick={() => setActiveQuizIdForQuestions(quiz.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-amber-50 text-amber-600 border border-amber-200 hover:bg-amber-100 transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      Manage Questions
                    </button>
                    <button
                      onClick={() => editingControlsId === quiz.id ? setEditingControlsId(null) : startEditingControls(quiz)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
                        editingControlsId === quiz.id
                          ? "bg-purple-50 text-purple-600 border border-purple-200"
                          : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Controls
                    </button>
                    <button
                      onClick={() => {
                        setPendingDeleteQuizId(quiz.id);
                        setPendingDeleteQuizTitle(quiz.title || "Untitled Quiz");
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {/* Quiz Controls Panel */}
                {editingControlsId === quiz.id && (
                  <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Settings className="w-4 h-4 text-purple-500" />
                      <span className="text-sm font-semibold text-slate-900">Quiz Controls</span>
                    </div>

                    {/* Timer & Scheduling */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 mb-2">
                        <Timer className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Timer &amp; Scheduling</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1.5">Duration (seconds)</label>
                          <input
                            type="number"
                            min={0}
                            value={controlsDraft[quiz.id]?.duration_seconds ?? ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "duration_seconds", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                            placeholder="e.g. 600 (10 min)"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1.5">Expiration Date</label>
                          <input
                            type="datetime-local"
                            lang="en"
                            value={controlsDraft[quiz.id]?.expires_at || ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "expires_at", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1.5">Auto-Delete Date</label>
                          <input
                            type="datetime-local"
                            lang="en"
                            value={controlsDraft[quiz.id]?.delete_at || ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "delete_at", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Anti-Cheat Restrictions */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <CopyX className="w-3.5 h-3.5 text-red-500" />
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Anti-Cheat Restrictions</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={controlsDraft[quiz.id]?.anti_cheat_disable_copy || false}
                          onChange={(e) => setControlsDraft(prev => ({
                            ...prev,
                            [quiz.id]: { ...prev[quiz.id], anti_cheat_disable_copy: e.target.checked }
                          }))}
                          className="w-3.5 h-3.5 rounded text-purple-600"
                        />
                        <span className="text-xs text-slate-600">Disable copy-pasting text</span>
                      </label>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1 mt-2">
                          Tab Focus Switcher Limit (0 = unlimited)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={controlsDraft[quiz.id]?.anti_cheat_tab_switch_limit ?? ""}
                          onChange={(e) => updateControlsDraft(quiz.id, "anti_cheat_tab_switch_limit", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                          placeholder="e.g. 3 = auto-submit after 3 switches"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">When exceeded, quiz auto-submits with current answers.</p>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 mb-1 mt-2">
                          Max Allowed Attempts (empty = unlimited)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={controlsDraft[quiz.id]?.max_attempts ?? ""}
                          onChange={(e) => updateControlsDraft(quiz.id, "max_attempts", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                          placeholder="e.g. 3"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">Leave empty for unlimited attempts.</p>
                      </div>
                    </div>

                    {/* Question Shuffling */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <Shuffle className="w-3.5 h-3.5 text-purple-500" />
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Question Shuffling</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={controlsDraft[quiz.id]?.shuffle_questions || false}
                          onChange={(e) => setControlsDraft(prev => ({
                            ...prev,
                            [quiz.id]: { ...prev[quiz.id], shuffle_questions: e.target.checked }
                          }))}
                          className="w-3.5 h-3.5 rounded text-purple-600"
                        />
                        <span className="text-xs text-slate-600">Randomize question order per student</span>
                      </label>
                    </div>

                    {/* Results Visibility */}
                    <div className="space-y-2 pt-3 border-t border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <Eye className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Review &amp; Release Rules</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-500 mb-1.5">Results Visibility</label>
                          <select
                            value={controlsDraft[quiz.id]?.results_visibility_mode || "immediate"}
                            onChange={(e) => updateControlsDraft(quiz.id, "results_visibility_mode", e.target.value)}
                            className="appearance-none w-full px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
                          >
                            <option value="immediate">Immediate Release</option>
                            <option value="delayed">Delayed Release</option>
                            <option value="manual">Manual Release</option>
                          </select>
                        </div>
                      </div>

                      {controlsDraft[quiz.id]?.results_visibility_mode === "delayed" && (
                        <div className="mt-3">
                          <label className="block text-xs font-medium text-slate-500 mb-1.5">
                            Release Date &amp; Time
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="datetime-local"
                              lang="en"
                              value={controlsDraft[quiz.id]?.results_visible_at || ""}
                              onChange={(e) => updateControlsDraft(quiz.id, "results_visible_at", e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition"
                              placeholder="When should results be available?"
                            />
                            <button
                              onClick={() => {
                                if (controlsDraft[quiz.id]?.results_visible_at) {
                                  handleUpdateDelayedReleaseTime(quiz.id, controlsDraft[quiz.id].results_visible_at);
                                }
                              }}
                              disabled={!controlsDraft[quiz.id]?.results_visible_at}
                              className="px-3 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              Update Time
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">Students can view results after this date/time. Click "Update Time" to save changes.</p>
                          {settings?.results_visible_at && (
                            <p className="text-[10px] text-purple-500 mt-1">
                              Current scheduled time: {new Date(settings.results_visible_at).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="space-y-2 mt-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={controlsDraft[quiz.id]?.show_score_only || false}
                            onChange={(e) => setControlsDraft(prev => ({
                              ...prev,
                              [quiz.id]: { ...prev[quiz.id], show_score_only: e.target.checked }
                            }))}
                            className="w-3.5 h-3.5 rounded text-purple-600"
                          />
                          <span className="text-xs text-slate-600">Show Score Only</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={controlsDraft[quiz.id]?.show_full_answers ?? true}
                            onChange={(e) => setControlsDraft(prev => ({
                              ...prev,
                              [quiz.id]: { ...prev[quiz.id], show_full_answers: e.target.checked }
                            }))}
                            className="w-3.5 h-3.5 rounded text-purple-600"
                          />
                          <span className="text-xs text-slate-600">Show Full Answers &amp; Explanations</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={controlsDraft[quiz.id]?.send_notification_on_release ?? true}
                            onChange={(e) => setControlsDraft(prev => ({
                              ...prev,
                              [quiz.id]: { ...prev[quiz.id], send_notification_on_release: e.target.checked }
                            }))}
                            className="w-3.5 h-3.5 rounded text-purple-600"
                          />
                          <span className="text-xs text-slate-600">Send Notification on Release</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end mt-3">
                      <button
                        onClick={() => handleSaveControls(quiz.id)}
                        disabled={savingControlsId === quiz.id}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-50"
                      >
                        {savingControlsId === quiz.id ? (
                          <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        Save Controls
                      </button>
                    </div>
                  </div>
                )}

                <div className="my-2 border-t border-slate-100" />
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span>
                    Created:{" "}
                    {new Date(quiz.created_at).toLocaleDateString("en-US")}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                      quiz.status === "approved"
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-100"
                        : quiz.status === "rejected"
                        ? "bg-red-50 text-red-600 border border-red-100"
                        : "bg-amber-50 text-amber-600 border border-amber-100"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      quiz.status === "approved"
                        ? "bg-emerald-500"
                        : quiz.status === "rejected"
                        ? "bg-red-500"
                        : "bg-amber-500"
                    }`} />
                    {quiz.status === "approved"
                      ? "Approved"
                      : quiz.status === "rejected"
                      ? "Rejected"
                      : "Pending Review"}
                  </span>
                </div>
              </div>
            );
          })
        )}

        {/* Pagination */}
        {effectiveTotalPages > 1 && (
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-500">
                {useServerPagination ? (
                  <>
                    Showing {startIndex + 1}-
                    {Math.min(endIndex, totalCount)} of {totalCount} quizzes
                  </>
                ) : (
                  <>
                    Showing {startIndex + 1}-
                    {Math.min(endIndex, quizzes.length)} of {quizzes.length} quizzes
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const newPage = Math.max(effectiveCurrentPage - 1, 1);
                    if (useServerPagination) {
                      onPageChange?.(newPage);
                    } else {
                      setCurrentPage(newPage);
                    }
                  }}
                  disabled={effectiveCurrentPage === 1}
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:border-purple-300 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-slate-400"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-sm text-slate-500 px-2">
                  Page {effectiveCurrentPage} of {effectiveTotalPages}
                </span>
                <button
                  onClick={() => {
                    const newPage = Math.min(effectiveCurrentPage + 1, effectiveTotalPages);
                    if (useServerPagination) {
                      onPageChange?.(newPage);
                    } else {
                      setCurrentPage(newPage);
                    }
                  }}
                  disabled={effectiveCurrentPage === effectiveTotalPages}
                  className="p-2 rounded-lg border border-slate-200 bg-white hover:border-purple-300 hover:text-purple-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-slate-400"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
        {/* Loading indicator */}
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
            <span className="ml-3 text-sm text-slate-400">Loading quizzes...</span>
          </div>
        )}
      </div>
        </>
      )}

      {/* Question Builder Overlay */}
      {activeQuizIdForQuestions && (() => {
        const q = quizzes.find((x) => x.id === activeQuizIdForQuestions);
        if (!q) return null;
        return (
          <QuizQuestionBuilder
            quizId={q.id}
            quizTitle={q.title}
            onClose={() => setActiveQuizIdForQuestions(null)}
          />
        );
      })()}

      {/* Create Quiz Overlay */}
      {showCreateQuiz && user && (
        <CreateQuizModal
          userId={user.id}
          courseId={selectedCourseId ? parseInt(selectedCourseId) : null}
          onClose={() => setShowCreateQuiz(false)}
          onCreated={() => {
            setShowCreateQuiz(false);
            window.location.reload();
          }}
        />
      )}

      {/* Delete Quiz Confirmation Modal */}
      <ConfirmActionModal
        isOpen={!!pendingDeleteQuizId}
        onClose={() => {
          setPendingDeleteQuizId(null);
          setPendingDeleteQuizTitle("");
        }}
        onConfirm={async () => {
          if (!pendingDeleteQuizId) return;
          setIsDeletingQuiz(true);
          try {
            await onDeleteQuiz(pendingDeleteQuizId);
          } finally {
            setIsDeletingQuiz(false);
            setPendingDeleteQuizId(null);
            setPendingDeleteQuizTitle("");
          }
        }}
        config={{
          ...CRITICAL_ACTIONS.deleteQuiz,
          targetIdentifier: pendingDeleteQuizTitle,
        }}
        isLoading={isDeletingQuiz}
      />
    </div>
  );
}
