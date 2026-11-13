import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardCheck, Sparkles, Plus, Trash2, Clock, HelpCircle, X, Lock, Award, Play } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/AuthContext";
import { toast } from "react-hot-toast";

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  image_url?: string | null;
  secondary_level: string | null;
  unit_name: string | null;
  status: string;
  duration_seconds: number | null;
  created_at: string;
  question_count?: number;
}

interface QuizzesTabProps {
  quizzes?: Quiz[];
  isSuperAdmin?: boolean;
  unitUuid?: string;
  decodedLevel?: string;
  decodedUnit?: string;
  courseId?: string;
  onQuizCreated?: () => void;
  onDeleteQuiz?: (quizId: string) => void;
  contentLockStatus?: Record<string, { hasAccess: boolean; lockReason: string | null }>;
  contentProgress?: Record<string, { is_completed: boolean; completion_percentage: number; quiz_score: number | null }>;
}

export default function QuizzesTab({
  quizzes = [],
  isSuperAdmin = false,
  unitUuid = "",
  decodedLevel = "",
  decodedUnit = "",
  courseId = "",
  onQuizCreated,
  onDeleteQuiz,
  contentLockStatus = {},
  contentProgress = {},
}: QuizzesTabProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    title: "",
    durationMinutes: "",
    totalSteps: "",
    imageUrl: "",
    status: "draft" as "draft" | "published",
  });

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please log in first");
      return;
    }

    if (!formData.title.trim()) {
      toast.error("Please enter a quiz title");
      return;
    }

    const durationSeconds = formData.durationMinutes
      ? parseInt(formData.durationMinutes) * 60
      : null;

    if (formData.durationMinutes && (isNaN(durationSeconds!) || durationSeconds! <= 0)) {
      toast.error("Duration must be a positive number");
      return;
    }

    try {
      setSaving(true);

      const payload: Record<string, any> = {
        title: formData.title.trim(),
        description: null,
        image_url: formData.imageUrl.trim() || null,
        user_id: user.id,
        status: formData.status,
        duration_seconds: durationSeconds,
      };

      // If courseId is provided, link quiz to course; otherwise link to unit
      if (courseId) {
        payload.course_id = courseId;
      } else {
        payload.secondary_level = decodedLevel || null;
        payload.unit_name = decodedUnit || null;
      }

      const { data, error } = await supabase
        .from("quizzes")
        .insert([payload])
        .select();

      if (error) throw error;

      toast.success("Quiz created successfully!");

      // Link the quiz to the unit via content_items (only for unit-based quizzes)
      if (!courseId && data && data[0] && unitUuid) {
        const { error: linkError } = await supabase
          .from("content_items")
          .insert({
            unit_id: unitUuid,
            type: "quiz",
            title: formData.title.trim(),
            url: `/quiz-exam/${data[0].id}`,
          });
        if (linkError) {
          console.warn("Could not link quiz to unit (non-fatal):", linkError.message);
        }
      }

      setShowAddModal(false);
      setFormData({
        title: "",
        durationMinutes: "",
        totalSteps: "",
        imageUrl: "",
        status: "draft",
      });

      // Refresh the quizzes list
      onQuizCreated?.();

      // Navigate to the quiz edit/questions page
      if (data && data[0]) {
        navigate(`/quiz-exam/${data[0].id}`);
      }
    } catch (error) {
      console.error("Error creating quiz:", error);
      toast.error("Failed to create quiz");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this quiz?")) return;

    try {
      const { error } = await supabase.from("quizzes").delete().eq("id", quizId);
      if (error) throw error;
      toast.success("Quiz deleted successfully");
      onQuizCreated?.();
    } catch (error) {
      console.error("Error deleting quiz:", error);
      toast.error("Failed to delete quiz");
    }
  };

  // If there are no quizzes and user is not admin, show the placeholder
  if (quizzes.length === 0 && !isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="relative">
          <div className="absolute inset-0 bg-purple-400/20 blur-3xl rounded-full animate-pulse" />
          <div className="relative bg-gradient-to-br from-purple-500 to-violet-600 p-6 rounded-full mb-6 shadow-2xl">
            <ClipboardCheck className="h-16 w-16 text-white" />
          </div>
        </div>

        <h3 className="text-3xl font-bold text-gray-800 dark:text-foreground dark:text-white mb-3">
          📝 Quiz content coming soon
        </h3>

        <p className="text-lg text-muted-foreground max-w-md mb-6 leading-relaxed">
          An intelligent quiz system with instant grading is being prepared to test your understanding of the current unit!
        </p>

        <div className="flex items-center gap-2 bg-purple-100 dark:bg-purple-500/15 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 dark:text-purple-300 px-5 py-3 rounded-full font-medium">
          <Sparkles className="h-5 w-5 animate-bounce" />
          <span>Stay tuned for updates!</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Add Button */}
      {isSuperAdmin && (
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-gray-800 dark:text-foreground dark:text-white">
            Quizzes ({quizzes.length})
          </h3>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-violet-600 text-white rounded-xl font-semibold hover:from-purple-700 hover:to-violet-700 transition-all duration-200 shadow-lg shadow-purple-600/25"
          >
            <Plus className="h-5 w-5" />
            <span>+ Add Quiz</span>
          </button>
        </div>
      )}

      {/* Empty state for admin */}
      {quizzes.length === 0 && isSuperAdmin && (
        <div className="flex flex-col items-center justify-center py-16 text-center border-2 border-dashed border-purple-300 dark:border-purple-500/40 dark:border-purple-700 rounded-xl bg-purple-50/50 dark:bg-purple-500/50 dark:bg-purple-900/10">
          <ClipboardCheck className="h-12 w-12 text-purple-400 dark:text-purple-300 mb-4" />
          <p className="text-lg text-gray-600 dark:text-muted-foreground dark:text-gray-400 mb-2">
            No quizzes yet. Click "+ Add Quiz" to create the first one.
          </p>
        </div>
      )}

      {/* Quizzes List */}
      {quizzes.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => {
            const lockKey = `quiz-${quiz.id}`;
            const lockStatus = contentLockStatus[lockKey];
            const progress = contentProgress[lockKey];
            const isLocked = lockStatus && !lockStatus.hasAccess;
            const isCompleted = progress?.is_completed || false;
            const quizScore = progress?.quiz_score || 0;

            const handleNavigate = () => {
              if (!user) {
                navigate(`/login?redirect=${encodeURIComponent(`/quiz-exam/${quiz.id}`)}`);
                return;
              }

              if (isLocked) {
                toast.error(lockStatus?.lockReason || 'Content is locked. Complete the previous content first.');
                return;
              }

              navigate(`/quiz-exam/${quiz.id}`);
            };

            return (
              <div
                key={quiz.id}
                onClick={handleNavigate}
                className={`group relative bg-zinc-900/40 backdrop-blur-xl border rounded-2xl overflow-hidden transition-all duration-300 ${
                  isLocked
                    ? 'border-zinc-800/50 opacity-60 cursor-not-allowed'
                    : 'border-zinc-800/50 hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] cursor-pointer'
                }`}
              >
                {/* Delete Button (admin only) */}
                {isSuperAdmin && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteQuiz(quiz.id, e); }}
                    className="absolute top-3 right-3 z-20 p-2 text-red-400 dark:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors bg-black/50 backdrop-blur-sm opacity-0 group-hover:opacity-100"
                    title="Delete quiz"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                {/* Lock Icon */}
                {isLocked && (
                  <div className="absolute top-3 left-3 z-20 bg-black/50 backdrop-blur-sm p-2 rounded-lg">
                    <Lock className="w-5 h-5 text-slate-400 dark:text-muted-foreground" />
                  </div>
                )}

                {/* Completion Badge */}
                {isCompleted && (
                  <div className="absolute top-3 left-3 z-20 bg-emerald-500/90 text-white text-xs px-3 py-1 rounded-full font-medium backdrop-blur-sm shadow-lg">
                    ✓ {Math.round(quizScore)}%
                  </div>
                )}

                {/* ─── Top Header Section ─── */}
                <div className="h-40 w-full bg-gradient-to-br from-amber-500/10 to-transparent relative flex items-center justify-center overflow-hidden">
                  {quiz.image_url ? (
                    <img
                      src={quiz.image_url}
                      alt=""
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shadow-lg shadow-amber-500/10 group-hover:scale-110 transition-transform duration-300">
                      <Award className="w-10 h-10 text-amber-400 dark:text-amber-300" />
                    </div>
                  )}
                </div>

                {/* ─── Content Section ─── */}
                <div className="p-5">
                  {/* Status Badge */}
                  <div className="flex items-center gap-2 mb-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        quiz.status === "published"
                          ? "bg-emerald-500/10 text-emerald-400 dark:text-emerald-300 border border-emerald-500/20"
                          : quiz.status === "draft"
                          ? "bg-amber-500/10 text-amber-400 dark:text-amber-300 border border-amber-500/20"
                          : "bg-slate-500/10 text-slate-400 dark:text-muted-foreground border border-slate-500/20"
                      }`}
                    >
                      {quiz.status}
                    </span>
                  </div>

                  {/* Title + Quiz Badge */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h4 className={`text-base font-bold leading-snug line-clamp-2 ${
                      isLocked ? 'text-muted-foreground' : 'text-white group-hover:text-amber-300 dark:group-hover:text-amber-300 transition-colors'
                    }`}>
                      {quiz.title}
                    </h4>
                    <span className="shrink-0 inline-block bg-amber-500/10 text-amber-400 dark:text-amber-300 text-xs px-2 py-0.5 rounded-full border border-amber-500/20 font-medium">
                      Quiz
                    </span>
                  </div>

                  {/* ─── Metadata Badges ─── */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    {quiz.question_count != null && quiz.question_count > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-400 dark:text-muted-foreground text-xs bg-slate-800/40 px-2.5 py-1 rounded-md">
                        <HelpCircle className="w-3.5 h-3.5" />
                        {quiz.question_count} Qs
                      </span>
                    )}
                    {quiz.duration_seconds && (
                      <span className="inline-flex items-center gap-1 text-slate-400 dark:text-muted-foreground text-xs bg-slate-800/40 px-2.5 py-1 rounded-md">
                        <Clock className="w-3.5 h-3.5" />
                        {Math.floor(quiz.duration_seconds / 60)} Mins
                      </span>
                    )}
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 text-emerald-400 dark:text-emerald-300 text-xs bg-emerald-500/10 px-2.5 py-1 rounded-md">
                        <Award className="w-3.5 h-3.5" />
                        {Math.round(quizScore)}% Score
                      </span>
                    )}
                  </div>

                  {/* ─── Conditional Description ─── */}
                  {quiz.description && quiz.description !== "No description provided" && (
                    <p className="text-slate-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2 mb-4">
                      {quiz.description}
                    </p>
                  )}

                  {/* ─── Action Button ─── */}
                  {!isLocked ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); handleNavigate(); }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-black rounded-xl font-semibold text-sm shadow-lg shadow-amber-500/10 hover:opacity-95 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                    >
                      <Play className="w-4 h-4" />
                      Start Quiz
                    </button>
                  ) : (
                    <div className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-800/30 text-muted-foreground rounded-xl text-sm border border-slate-700/50">
                      <Lock className="w-4 h-4" />
                      Locked
                    </div>
                  )}

                  {/* ─── Admin Footer ─── */}
                  {isSuperAdmin && (
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex gap-2">
                      <button
                        onClick={(e) => { e.stopPropagation(); /* Edit handler */ }}
                        className="flex-1 text-sm bg-zinc-800/80 text-zinc-300 dark:text-slate-200 py-2 px-3 rounded-lg hover:bg-zinc-700 transition border border-zinc-700/50"
                      >
                        Edit
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteQuiz(quiz.id, e); }}
                        className="flex-1 text-sm bg-red-600/10 text-red-400 dark:text-red-300 py-2 px-3 rounded-lg hover:bg-red-600/20 transition border border-red-500/20"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Quiz Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-border dark:border-gray-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 dark:bg-purple-500/15 dark:bg-purple-900/30 rounded-lg">
                  <ClipboardCheck className="h-6 w-6 text-purple-600 dark:text-purple-400 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 dark:text-foreground dark:text-white">Create New Quiz</h3>
                  <p className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">Set up quiz metadata</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-gray-700 transition-colors"
              >
                <X className="h-5 w-5 text-gray-500 dark:text-muted-foreground" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateQuiz} className="p-6 space-y-5">
              {/* Title */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  Quiz Title <span className="text-red-500 dark:text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => handleInputChange("title", e.target.value)}
                  placeholder="e.g. Unit 1 Grammar Quiz"
                  className="w-full px-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  required
                  autoFocus
                />
              </div>

              {/* Duration in minutes */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  Duration (minutes)
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-muted-foreground" />
                  <input
                    type="number"
                    min="1"
                    value={formData.durationMinutes}
                    onChange={(e) => handleInputChange("durationMinutes", e.target.value)}
                    placeholder="e.g. 30"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-400 dark:text-muted-foreground">Leave empty for no time limit</p>
              </div>

              {/* Total Steps / Questions */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  Total Questions / Steps
                </label>
                <div className="relative">
                  <HelpCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-muted-foreground" />
                  <input
                    type="number"
                    min="1"
                    value={formData.totalSteps}
                    onChange={(e) => handleInputChange("totalSteps", e.target.value)}
                    placeholder="e.g. 10"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-400 dark:text-muted-foreground">
                  You can add questions after creating the quiz
                </p>
              </div>

              {/* Cover Image URL */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  Cover Image URL (optional)
                </label>
                <input
                  type="text"
                  value={formData.imageUrl}
                  onChange={(e) => handleInputChange("imageUrl", e.target.value)}
                  placeholder="https://example.com/quiz-cover.jpg"
                  className="w-full px-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                />
                <p className="mt-1 text-xs text-gray-400 dark:text-muted-foreground">Paste an external image link. Empty = no image.</p>
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => handleInputChange("status", e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                >
                  <option value="draft" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Draft (hidden from students)</option>
                  <option value="published" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Published (visible to students)</option>
                </select>
              </div>

              {/* Unit/Course Info (Read-only) */}
              <div className="p-3 bg-gray-50 dark:bg-muted dark:bg-gray-700/50 rounded-xl">
                <p className="text-xs text-zinc-500 dark:text-muted-foreground mb-1">This quiz will be linked to:</p>
                {courseId ? (
                  <>
                    <p className="text-sm font-medium text-zinc-300 dark:text-slate-200">
                      Course
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1 font-mono">
                      Course ID: {courseId.slice(0, 8)}...
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-zinc-300 dark:text-slate-200">
                      {decodedLevel} — {decodedUnit}
                    </p>
                    {unitUuid && (
                      <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1 font-mono">
                        Unit ID: {unitUuid.slice(0, 8)}...
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-white/15 dark:border-gray-600 text-gray-700 dark:text-muted-foreground dark:text-gray-300 font-medium hover:bg-gray-50 dark:hover:bg-muted dark:hover:bg-gray-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !formData.title.trim()}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 text-white font-semibold hover:from-purple-700 hover:to-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-600/25"
                >
                  {saving ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                      Creating...
                    </span>
                  ) : (
                    "Save Quiz"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}