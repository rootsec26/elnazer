import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { toUuidOrNull } from "../lib/uuid";
import { Award, ChevronDown, X, Loader2 } from "lucide-react";

interface AddQuizFormProps {
  unitId: number;
  courseId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface QuizOption {
  id: string;
  title: string;
  image_url?: string | null;
}

export default function AddQuizForm({ unitId, courseId, onClose, onSuccess }: AddQuizFormProps) {
  const { language, t, dir } = useLanguage();
  const [availableQuizzes, setAvailableQuizzes] = useState<QuizOption[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchQuizzes = async () => {
      setLoadingQuizzes(true);
      try {
        let query = supabase
          .from("quizzes")
          .select("id, title, image_url")
          .order("created_at", { ascending: false });

        // In course mode, only show quizzes not yet assigned to a course
        if (courseId) {
          query = query.is("course_id", null);
        }

        const { data, error } = await query;
        if (error) {
          console.warn("Could not fetch quizzes for dropdown:", error.message);
        } else {
          setAvailableQuizzes(data || []);
        }
      } catch (err) {
        console.warn("Error fetching quizzes:", err);
      } finally {
        setLoadingQuizzes(false);
      }
    };
    fetchQuizzes();
  }, [courseId]);

  const selectedQuiz = availableQuizzes.find((q) => q.id === selectedQuizId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (!selectedQuizId) {
      setError(language === "ar" ? "يرجى اختيار اختبار من القائمة." : "Please select a quiz from the list.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      if (courseId) {
        // Course mode: update quiz with course_id (UUID column)
        const courseUuid = toUuidOrNull(courseId);
        if (!courseUuid) {
          setError(language === "ar" ? "معرّف الكورس غير صالح." : "Invalid course identifier.");
          return;
        }
        const { error } = await supabase
          .from("quizzes")
          .update({ course_id: courseUuid })
          .eq("id", selectedQuizId);
        if (error) {
          console.error("Database error linking quiz to course:", error);
          setError(language === "ar" ? "فشل ربط الاختبار. يرجى المحاولة مرة أخرى." : "Failed to link quiz. Please try again.");
        } else {
          onSuccess();
          onClose();
        }
      } else {
        // Unit mode: insert into content_items
        const title = selectedQuiz!.title;
        const quizUrl = `/quiz-play/${selectedQuizId}`;
        const { error } = await supabase
          .from("content_items")
          .insert({
            unit_id: unitId,
            type: "quiz",
            title,
            url: quizUrl,
            image_url: selectedQuiz?.image_url || null,
          });
        if (error) {
          console.error("Database error inserting quiz:", error);
          setError(language === "ar" ? "فشل حفظ الاختبار. يرجى المحاولة مرة أخرى." : "Failed to save quiz. Please try again.");
        } else {
          onSuccess();
          onClose();
        }
      }
    } catch (err: any) {
      console.error("Unexpected exception in handleSubmit:", err);
      setError(err?.message || (language === "ar" ? "حدث خطأ غير متوقع." : "An unexpected error occurred."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50">
      <div className="bg-[#18181b] border border-neutral-800 rounded-2xl p-6 w-full max-w-md shadow-2xl dark:shadow-none shadow-black/50">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Award className="w-5 h-5 text-blue-400 dark:text-blue-300" />
            </div>
            <h2 className="text-xl font-bold text-white">{language === "ar" ? "ربط اختبار" : "Link a Quiz"}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 dark:text-muted-foreground hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quiz Selector Dropdown */}
          <div>
            <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
              {language === "ar" ? "اختر من الاختبارات المتاحة" : "Select from Available Quizzes"}
            </label>
            <div className="relative">
              {loadingQuizzes ? (
                <div className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 flex items-center gap-2 text-neutral-500 dark:text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">{language === "ar" ? "جاري تحميل الاختبارات..." : "Loading quizzes..."}</span>
                </div>
              ) : (
                <>
                  <select
                    value={selectedQuizId}
                    onChange={(e) => setSelectedQuizId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 dark:text-slate-200 appearance-none focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all cursor-pointer"
                  >
                    <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{language === "ar" ? "— اختر اختباراً —" : "— Choose a quiz —"}</option>
                    {availableQuizzes.map((q) => (
                      <option key={q.id} value={q.id} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                        {q.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-muted-foreground pointer-events-none" />
                </>
              )}
            </div>
            {availableQuizzes.length === 0 && !loadingQuizzes && (
              <p className="text-xs text-amber-400 dark:text-amber-300 mt-1.5">
                {language === "ar" ? "لم يتم العثور على اختبارات. أنشئ واحداً في لوحة الاختبارات أولاً." : "No quizzes found. Create one in the Quiz Dashboard first."}
              </p>
            )}
          </div>

          {/* Selected quiz preview */}
          {selectedQuiz && (
            <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-3">
              <Award className="w-4 h-4 text-blue-400 dark:text-blue-300 shrink-0" />
              <div>
                <p className="text-white text-sm font-medium">{selectedQuiz.title}</p>
                <p className="text-blue-400 dark:text-blue-300 text-xs mt-0.5">
                  → {courseId ? (language === "ar" ? "مرتبط بالكورس" : "Linked to course") : `/quiz-play/${selectedQuiz.id}`}
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
              <p className="text-red-400 dark:text-red-300 text-sm">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-neutral-800 text-neutral-300 dark:text-slate-200 rounded-xl hover:bg-neutral-700 hover:text-white transition-all font-medium text-sm border border-neutral-700"
            >
              {language === "ar" ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={loading || !selectedQuizId}
              className="flex-1 px-4 py-2.5 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {language === "ar" ? "جاري الحفظ…" : "Saving…"}
                </>
              ) : (
                language === "ar" ? "ربط الاختبار" : "Link Quiz"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
