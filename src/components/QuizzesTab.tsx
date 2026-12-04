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
import { useLanguage } from "../contexts/LanguageContext";
import { QuizWithRatings } from "../types/database";
import { supabase } from "../lib/supabase";
import { toast } from "react-hot-toast";
import { QuizQuestionBuilder } from "./QuizQuestionBuilder";
import { CreateQuizModal } from "./CreateQuizModal";
import { ImagePicker } from "./ImagePicker";
import { ConfirmActionModal, CRITICAL_ACTIONS } from "./ui/ConfirmActionModal";

interface CourseItem {
  id: string;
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
  const { language, t, dir } = useLanguage();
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
    image_url: string;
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
    const filtered = quizzes;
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
          // One notification per student — keep their best attempt's score.
          const bestByUser = new Map<string, any>();
          for (const a of attempts as any[]) {
            const prev = bestByUser.get(a.user_id);
            if (!prev || (a.score ?? 0) > (prev.score ?? 0)) bestByUser.set(a.user_id, a);
          }
          const notifications = [...bestByUser.values()].map((attempt: any) => ({
            user_id: attempt.user_id,
            title: language === "ar" ? "تم إصدار نتائج الاختبار" : "Quiz Results Released",
            message: language === "ar"
              ? `نتائجك في "${quiz.title}" ظهرت! درجتك ${attempt.score}/${attempt.total_questions}.`
              : `Your results for "${quiz.title}" are out! You scored ${attempt.score}/${attempt.total_questions}.`,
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
          ? (language === "ar" ? `تم إصدار النتائج للاختبار "${quiz.title}"` : `Results published for "${quiz.title}"`)
          : (language === "ar" ? `تم إخفاء النتائج للاختبار "${quiz.title}"` : `Results hidden for "${quiz.title}"`),
        { duration: 2500 }
      );
    } catch (error) {
      console.error("Error toggling results release:", error);
      toast.error(language === "ar" ? "فشل تحديث إظهار النتائج. يرجى المحاولة مرة أخرى." : "Failed to update results visibility. Please try again.");
    } finally {
      setReleasingQuizId(null);
    }
  };

  // Update delayed release time for a quiz
  const handleUpdateDelayedReleaseTime = async (quizId: string, newTime: string) => {
    const isoTime = toSafeISO(newTime);
    if (!isoTime) {
      toast.error(language === "ar" ? "صيغة التاريخ/الوقت غير صالحة" : "Invalid date/time format");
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
      toast.success(language === "ar" ? "تم تحديث موعد الإصدار بنجاح" : "Release time updated successfully", { duration: 2000 });
    } catch (error) {
      console.error("Error updating release time:", error);
      toast.error(language === "ar" ? "فشل تحديث موعد الإصدار. يرجى المحاولة مرة أخرى." : "Failed to update release time. Please try again.");
    }
  };

  // Publish results and notify students (for Manual mode)
  const handlePublishAndNotify = async (quiz: QuizWithRatings) => {
    const currentlyReleased =
      displaySettings[quiz.id]?.results_released === true ||
      (quiz as any).results_released === true;

    if (currentlyReleased) {
      toast.success(language === "ar" ? "النتائج منشورة بالفعل" : "Results are already published");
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
          // One notification per student — keep their best attempt's score.
          const bestByUser = new Map<string, any>();
          for (const a of attempts as any[]) {
            const prev = bestByUser.get(a.user_id);
            if (!prev || (a.score ?? 0) > (prev.score ?? 0)) bestByUser.set(a.user_id, a);
          }
          const notifications = [...bestByUser.values()].map((attempt: any) => ({
            user_id: attempt.user_id,
            title: language === "ar" ? "تم نشر نتائج الاختبار" : "Quiz Results Published",
            message: language === "ar"
              ? `تم نشر نتائجك في "${quiz.title}"! درجتك ${attempt.score}/${attempt.total_questions}. اضغط لعرض نتائجك.`
              : `Your results for "${quiz.title}" have been published! You scored ${attempt.score}/${attempt.total_questions}. Tap to view your results.`,
            type: "quiz_reminder" as const,
            related_id: quiz.id,
            related_type: "quiz",
          }));

          const { error: notifError } = await supabase
            .from("notifications")
            .insert(notifications);

          if (notifError) throw notifError;

          toast.success(language === "ar" ? `تم نشر النتائج وإخطار ${attempts.length} طالباً` : `Results published and ${attempts.length} student(s) notified!`, { duration: 3000 });
        } else {
          toast.success(language === "ar" ? "تم نشر النتائج! لم يقم أي طالب بإجراء هذا الاختبار بعد." : "Results published! No students attempted this quiz yet.", { duration: 2500 });
        }
      } else {
        toast.success(language === "ar" ? "تم نشر النتائج بدون إشعارات" : "Results published without notifications", { duration: 2500 });
      }

      await fetchDisplaySettings();
    } catch (error) {
      console.error("Error publishing results:", error);
      toast.error(language === "ar" ? "فشل نشر النتائج. يرجى المحاولة مرة أخرى." : "Failed to publish results. Please try again.");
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
        image_url: (quiz as any).image_url || "",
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
        image_url: draft.image_url?.trim() || null,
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
      alert(language === "ar" ? "تم حفظ إعدادات الاختبار بنجاح!" : "Quiz controls saved successfully!");
    } catch (error) {
      console.error("Error saving quiz controls:", error);
      alert(language === "ar" ? "خطأ في حفظ الإعدادات. يرجى المحاولة مرة أخرى." : "Error saving controls. Please try again.");
    } finally {
      setSavingControlsId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center text-blue-600 shadow-sm dark:shadow-none">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
            {language === "ar" ? "إدارة الاختبارات" : "Quiz Management"} <span className="text-blue-600 text-xl md:text-2xl font-bold ml-2">({filteredQuizzes.length} {language === "ar" ? "من" : "of"} {quizzes.length})</span>
          </h2>
        </div>
        {(adminRole === "admin" || adminRole === "super_admin") && (
          <button
            onClick={() => setShowCreateQuiz(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg dark:shadow-none shadow-blue-500/25 transition transform active:scale-95 text-base"
          >
            <Plus className="w-5 h-5" />
            {language === "ar" ? "إنشاء اختبار جديد" : "Create New Quiz"}
          </button>
        )}
      </div>

      {quizzes.length === 0 ? (
        <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-3xl p-16 md:p-20 flex flex-col items-center justify-center text-center shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
          <div className="w-32 h-32 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center text-blue-600 mb-6 shadow-sm dark:shadow-none relative">
            <BookOpen className="w-14 h-14" />
            <span className="absolute -top-2 -right-2 text-blue-400 text-lg">✨</span>
          </div>
          <h3 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 mb-2">{language === "ar" ? "لا توجد اختبارات بعد" : "No Quizzes Yet"}</h3>
          <p className="text-sm md:text-base text-slate-400 dark:text-slate-500 max-w-md">
            {language === "ar" ? "انقر فوق \"إنشاء اختبار جديد\" أعلاه لإضافة أول اختبار لك" : 'Click "Create New Quiz" above to add your first quiz'}
          </p>
        </div>
      ) : (
        <>
      {/* Search and Filters */}
      <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-4 border border-slate-100 dark:border-white/10 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500 w-4 h-4" />
              <input
                type="text"
                placeholder={language === "ar" ? "البحث بالعنوان أو الوصف..." : "Search by title or description..."}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  onSearch?.(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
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
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
            >
              <option value="">{language === "ar" ? "جميع الكورسات" : "All Courses"}</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full lg:w-48">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
            >
              <option value="date">{language === "ar" ? "الترتيب حسب التاريخ" : "Sort by Date"}</option>
              <option value="title">{language === "ar" ? "الترتيب حسب العنوان" : "Sort by Title"}</option>
            </select>
          </div>
          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-slate-500 dark:text-slate-400 hover:text-blue-600 border border-slate-200 dark:border-white/10 hover:border-blue-300 dark:hover:border-blue-400/40 transition-all duration-300"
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
          <div className="bg-white dark:bg-[#131c2e] border border-slate-100 dark:border-white/10 rounded-3xl p-12 text-center shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-400/25 flex items-center justify-center text-blue-600">
              <Eye className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-1">{language === "ar" ? "لا توجد نتائج" : "No Results"}</h3>
            <p className="text-sm text-slate-400 dark:text-slate-500">{language === "ar" ? "لا توجد اختبارات تطابق معايير البحث المحددة" : "No quizzes match the selected search criteria"}</p>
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
                className="bg-white dark:bg-[#131c2e] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-[0_4px_25px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_30px_rgba(124,58,237,0.08)] hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-300 group"
              >
                <div className="flex flex-col gap-2 md:flex-row-reverse md:justify-between items-start mb-3">
                  {quiz.image_url && (
                    <img
                      src={quiz.image_url}
                      alt=""
                      className="w-20 h-20 rounded-xl object-cover border border-slate-100 dark:border-white/10 flex-shrink-0"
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
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {quiz.title}
                      </h3>
                    </div>
                    {quiz.description && (() => {
                      const raw = quiz.description;
                      if (raw.startsWith('{') || raw.startsWith('[')) {
                        try {
                          const parsed = JSON.parse(raw);
                          if (parsed && typeof parsed === 'object' && parsed.description) {
                            return <p className="text-slate-500 dark:text-slate-400 mb-3 text-sm leading-relaxed">{parsed.description}</p>;
                          }
                          return null;
                        } catch (e) {
                          return <p className="text-slate-500 dark:text-slate-400 mb-3 text-sm leading-relaxed">{raw}</p>;
                        }
                      }
                      return <p className="text-slate-500 dark:text-slate-400 mb-3 text-sm leading-relaxed">{raw}</p>;
                    })()}
                    <div className="flex flex-wrap gap-2 text-xs">
                      {quiz.subject && (
                        <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-500/10 text-blue-600 rounded-full border border-blue-100 dark:border-blue-400/25">
                          {quiz.subject}
                        </span>
                      )}
                      {quiz.department && (
                        <span className="px-2.5 py-1 bg-blue-50 dark:bg-blue-500/10 text-blue-600 rounded-full border border-blue-100 dark:border-blue-400/25">
                          {quiz.department}
                        </span>
                      )}
                      {(quiz as any).secondary_level && (
                        <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 rounded-full border border-indigo-100 dark:border-indigo-400/25">
                          {(quiz as any).secondary_level}
                        </span>
                      )}
                      {(quiz as any).unit_name && (
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">
                          {language === "ar" ? "الوحدة:" : "Unit:"} {(quiz as any).unit_name}
                        </span>
                      )}
                      <span className="px-2.5 py-1 bg-slate-50 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 rounded-full border border-slate-100 dark:border-white/10">
                        {language === "ar" ? "المصدر:" : "Source:"} {quiz.source_type === 'manual' ? (language === "ar" ? 'يدوي' : 'Manual') : (language === "ar" ? 'ذكي (AI)' : 'AI Generated')}
                      </span>
                      {quiz.avg_rating > 0 && (
                        <span className="flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 rounded-full border border-amber-100">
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
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-md dark:shadow-none shadow-emerald-500/20 hover:from-emerald-600 hover:to-emerald-700 transition-all duration-300"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {language === "ar" ? "بدء الاختبار" : "Start Quiz"}
                      </button>
                    )}
                    {(quiz.status === "pending" || !quiz.status) && (
                      <>
                        <button
                          onClick={() => onUpdateStatus(quiz.id, "approved")}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                          {language === "ar" ? "اعتماد" : "Approve"}
                        </button>
                        <button
                          onClick={() => onUpdateStatus(quiz.id, "rejected")}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5 inline mr-1" />
                          {language === "ar" ? "رفض" : "Reject"}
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
                        title={isReleased ? (language === "ar" ? "النتائج منشورة بالفعل" : "Results already published") : (language === "ar" ? "نشر النتائج للطلاب" : "Publish results to students")}
                      >
                        {releasingQuizId === quiz.id ? (
                          <span className="h-3 w-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {isReleased ? (language === "ar" ? "منشور" : "Published") : (language === "ar" ? "نشر النتائج" : "Publish Results")}
                      </button>
                    )}
                    {/* Live Controls - Quick Status & Actions */}
                    {(isManualMode || isDelayedMode) && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${isReleased ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            {isReleased ? (language === "ar" ? "النتائج منشورة" : "Results Published") : isDelayedMode ? (language === "ar" ? "إصدار مجدول" : "Scheduled Release") : (language === "ar" ? "إصدار معلق" : "Pending Release")}
                          </span>
                        </div>
                        {isDelayedMode && !isReleased && settings?.results_visible_at && (
                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                            ({new Date(settings.results_visible_at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })})
                          </span>
                        )}
                      </div>
                    )}
                    <button
                      onClick={() => setActiveQuizIdForQuestions(quiz.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/15 transition-colors"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      {language === "ar" ? "إدارة الأسئلة" : "Manage Questions"}
                    </button>
                    <button
                      onClick={() => editingControlsId === quiz.id ? setEditingControlsId(null) : startEditingControls(quiz)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-colors ${
                        editingControlsId === quiz.id
                          ? "bg-blue-50 text-blue-600 border border-blue-200"
                          : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <Settings className="w-3.5 h-3.5" />
                      {language === "ar" ? "الإعدادات" : "Controls"}
                    </button>
                    <button
                      onClick={() => {
                        setPendingDeleteQuizId(quiz.id);
                        setPendingDeleteQuizTitle(quiz.title || (language === "ar" ? "اختبار بدون عنوان" : "Untitled Quiz"));
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {language === "ar" ? "حذف" : "Delete"}
                    </button>
                  </div>
                </div>

                {/* Quiz Controls Panel */}
                {editingControlsId === quiz.id && (
                  <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10 space-y-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Settings className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{language === "ar" ? "إعدادات الاختبار" : "Quiz Controls"}</span>
                    </div>

                    {/* Timer & Scheduling */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 mb-2">
                        <Timer className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "ar" ? "المؤقت والجدولة" : "Timer & Scheduling"}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{language === "ar" ? "المدة (بالثواني)" : "Duration (seconds)"}</label>
                          <input
                            type="number"
                            min={0}
                            value={controlsDraft[quiz.id]?.duration_seconds ?? ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "duration_seconds", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                            placeholder={language === "ar" ? "مثال: 600 (10 دقائق)" : "e.g. 600 (10 min)"}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{language === "ar" ? "تاريخ الانتهاء" : "Expiration Date"}</label>
                          <input
                            type="datetime-local"
                            lang="en"
                            value={controlsDraft[quiz.id]?.expires_at || ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "expires_at", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{language === "ar" ? "تاريخ الحذف التلقائي" : "Auto-Delete Date"}</label>
                          <input
                            type="datetime-local"
                            lang="en"
                            value={controlsDraft[quiz.id]?.delete_at || ""}
                            onChange={(e) => updateControlsDraft(quiz.id, "delete_at", e.target.value)}
                            className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Anti-Cheat Restrictions */}
                    <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <CopyX className="w-3.5 h-3.5 text-red-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "ar" ? "قواعد مكافحة الغش" : "Anti-Cheat Restrictions"}</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={controlsDraft[quiz.id]?.anti_cheat_disable_copy || false}
                          onChange={(e) => setControlsDraft(prev => ({
                            ...prev,
                            [quiz.id]: { ...prev[quiz.id], anti_cheat_disable_copy: e.target.checked }
                          }))}
                          className="w-3.5 h-3.5 rounded text-blue-600"
                        />
                        <span className="text-xs text-slate-600 dark:text-slate-400">{language === "ar" ? "تعطيل النسخ واللصق" : "Disable copy-pasting text"}</span>
                      </label>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 mt-2">
                          {language === "ar" ? "حد تبديل الانتباه (0 = غير محدود)" : "Tab Focus Switcher Limit (0 = unlimited)"}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={controlsDraft[quiz.id]?.anti_cheat_tab_switch_limit ?? ""}
                          onChange={(e) => updateControlsDraft(quiz.id, "anti_cheat_tab_switch_limit", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                          placeholder={language === "ar" ? "مثال: 3 = إرسال تلقائي بعد 3 تبديلات" : "e.g. 3 = auto-submit after 3 switches"}
                        />
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{language === "ar" ? "عند تجاوز الحد، يتم إرسال الاختبار تلقائياً بالإجابات الحالية." : "When exceeded, quiz auto-submits with current answers."}</p>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 mt-2">
                          {language === "ar" ? "الحد الأقصى للمحاولات (فارغ = غير محدود)" : "Max Allowed Attempts (empty = unlimited)"}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={controlsDraft[quiz.id]?.max_attempts ?? ""}
                          onChange={(e) => updateControlsDraft(quiz.id, "max_attempts", e.target.value)}
                          className="w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                          placeholder={language === "ar" ? "مثال: 3" : "e.g. 3"}
                        />
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{language === "ar" ? "اتركه فارغاً للمحاولات غير المحدودة." : "Leave empty for unlimited attempts."}</p>
                      </div>
                    </div>

                    {/* Question Shuffling */}
                    <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Shuffle className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "ar" ? "خلط الأسئلة" : "Question Shuffling"}</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={controlsDraft[quiz.id]?.shuffle_questions || false}
                          onChange={(e) => setControlsDraft(prev => ({
                            ...prev,
                            [quiz.id]: { ...prev[quiz.id], shuffle_questions: e.target.checked }
                          }))}
                          className="w-3.5 h-3.5 rounded text-blue-600"
                        />
                        <span className="text-xs text-slate-600 dark:text-slate-400">{language === "ar" ? "ترتيب عشوائي للأسئلة لكل طالب" : "Randomize question order per student"}</span>
                      </label>
                    </div>

                    {/* Cover Image */}
                    <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "ar" ? "صورة الغلاف" : "Cover Image"}</span>
                      </div>
                      <ImagePicker
                        value={controlsDraft[quiz.id]?.image_url ?? ""}
                        onChange={(url) => updateControlsDraft(quiz.id, "image_url", url)}
                        folder="masarx-quiz-covers"
                        aspectClassName="aspect-[16/9]"
                      />
                    </div>

                    {/* Results Visibility */}
                    <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Eye className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{language === "ar" ? "قواعد المراجعة والإصدار" : "Review & Release Rules"}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">{language === "ar" ? "إظهار النتائج" : "Results Visibility"}</label>
                          <select
                            value={controlsDraft[quiz.id]?.results_visibility_mode || "immediate"}
                            onChange={(e) => updateControlsDraft(quiz.id, "results_visibility_mode", e.target.value)}
                            className="appearance-none w-full px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
                          >
                            <option value="immediate">{language === "ar" ? "إصدار فوري" : "Immediate Release"}</option>
                            <option value="delayed">{language === "ar" ? "إصدار مؤجل" : "Delayed Release"}</option>
                            <option value="manual">{language === "ar" ? "إصدار يدوي" : "Manual Release"}</option>
                          </select>
                        </div>
                      </div>

                      {controlsDraft[quiz.id]?.results_visibility_mode === "delayed" && (
                        <div className="mt-3">
                          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                            {language === "ar" ? "تاريخ ووقت الإصدار" : "Release Date & Time"}
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="datetime-local"
                              lang="en"
                              value={controlsDraft[quiz.id]?.results_visible_at || ""}
                              onChange={(e) => updateControlsDraft(quiz.id, "results_visible_at", e.target.value)}
                              className="flex-1 px-3 py-2 rounded-lg text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition"
                              placeholder={language === "ar" ? "متى يجب أن تكون النتائج متاحة؟" : "When should results be available?"}
                            />
                            <button
                              onClick={() => {
                                if (controlsDraft[quiz.id]?.results_visible_at) {
                                  handleUpdateDelayedReleaseTime(quiz.id, controlsDraft[quiz.id].results_visible_at);
                                }
                              }}
                              disabled={!controlsDraft[quiz.id]?.results_visible_at}
                              className="px-3 py-2 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {language === "ar" ? "تحديث الوقت" : "Update Time"}
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{language === "ar" ? "يمكن للطلاب عرض النتائج بعد هذا التاريخ/الوقت. انقر على \"تحديث الوقت\" لحفظ التغييرات." : 'Students can view results after this date/time. Click "Update Time" to save changes.'}</p>
                          {settings?.results_visible_at && (
                            <p className="text-[10px] text-blue-500 mt-1">
                              {language === "ar" ? "الوقت المجدول الحالي:" : "Current scheduled time:"} {new Date(settings.results_visible_at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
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
                            className="w-3.5 h-3.5 rounded text-blue-600"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">{language === "ar" ? "عرض الدرجة فقط" : "Show Score Only"}</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={controlsDraft[quiz.id]?.show_full_answers ?? true}
                            onChange={(e) => setControlsDraft(prev => ({
                              ...prev,
                              [quiz.id]: { ...prev[quiz.id], show_full_answers: e.target.checked }
                            }))}
                            className="w-3.5 h-3.5 rounded text-blue-600"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">{language === "ar" ? "عرض الإجابات الكاملة والتفسيرات" : "Show Full Answers & Explanations"}</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={controlsDraft[quiz.id]?.send_notification_on_release ?? true}
                            onChange={(e) => setControlsDraft(prev => ({
                              ...prev,
                              [quiz.id]: { ...prev[quiz.id], send_notification_on_release: e.target.checked }
                            }))}
                            className="w-3.5 h-3.5 rounded text-blue-600"
                          />
                          <span className="text-xs text-slate-600 dark:text-slate-400">{language === "ar" ? "إرسال إشعار عند الإصدار" : "Send Notification on Release"}</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex justify-end mt-3">
                      <button
                        onClick={() => handleSaveControls(quiz.id)}
                        disabled={savingControlsId === quiz.id}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                      >
                        {savingControlsId === quiz.id ? (
                          <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        {language === "ar" ? "حفظ الإعدادات" : "Save Controls"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="my-2 border-t border-slate-100 dark:border-white/10" />
                <div className="flex items-center gap-4 text-xs text-slate-400 dark:text-slate-500">
                  <span>
                    {language === "ar" ? "تاريخ الإنشاء:" : "Created:"}{" "}
                    {new Date(quiz.created_at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US")}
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
                      ? (language === "ar" ? "معتمد" : "Approved")
                      : quiz.status === "rejected"
                      ? (language === "ar" ? "مرفوض" : "Rejected")
                      : (language === "ar" ? "قيد المراجعة" : "Pending Review")}
                  </span>
                </div>
              </div>
            );
          })
        )}

        {/* Pagination */}
        {effectiveTotalPages > 1 && (
          <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-4 border border-slate-100 dark:border-white/10 shadow-[0_4px_25px_rgba(0,0,0,0.02)]">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                {useServerPagination ? (
                  <>
                    {language === "ar"
                      ? `عرض ${startIndex + 1}-${Math.min(endIndex, totalCount)} من إجمالي ${totalCount} اختباراً`
                      : `Showing ${startIndex + 1}-${Math.min(endIndex, totalCount)} of ${totalCount} quizzes`}
                  </>
                ) : (
                  <>
                    {language === "ar"
                      ? `عرض ${startIndex + 1}-${Math.min(endIndex, quizzes.length)} من إجمالي ${quizzes.length} اختباراً`
                      : `Showing ${startIndex + 1}-${Math.min(endIndex, quizzes.length)} of ${quizzes.length} quizzes`}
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
                  className="p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-slate-400 dark:text-slate-500"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-sm text-slate-500 dark:text-slate-400 px-2">
                  {language === "ar" ? `صفحة ${effectiveCurrentPage} من ${effectiveTotalPages}` : `Page ${effectiveCurrentPage} of ${effectiveTotalPages}`}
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
                  className="p-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-slate-400 dark:text-slate-500"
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
            <div className="w-6 h-6 border-2 border-blue-200 dark:border-blue-400/30 border-t-blue-600 rounded-full animate-spin" />
            <span className="ml-3 text-sm text-slate-400 dark:text-slate-500">{language === "ar" ? "جاري تحميل الاختبارات..." : "Loading quizzes..."}</span>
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
          courseId={selectedCourseId || null}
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
