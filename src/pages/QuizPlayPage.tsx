import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AlertTriangle, Plus, Check, X, HelpCircle, ArrowLeft, Save, ListChecks } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { QuizPlayer } from "../components/QuizPlayer";
import { ReviewSection } from "../components/ReviewSection";
import { toast } from "react-hot-toast";

function QuizPlayPage() {
  const { language, t, dir } = useLanguage();
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { user, adminRole, isAdmin } = useAuth();

  const isSuperAdmin = adminRole === "super_admin";

  const [quizMeta, setQuizMeta] = useState<any>(null);
  const [metaLoading, setMetaLoading] = useState(true);
  const [blockReason, setBlockReason] = useState<string | null>(null);

  // Questions builder state
  const [questions, setQuestions] = useState<any[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);

  // Form state for adding a question
  const [formData, setFormData] = useState({
    question: "",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctAnswer: 0,
    explanation: "",
  });
  const [saving, setSaving] = useState(false);

  // Total steps from metadata
  const [totalSteps, setTotalSteps] = useState(0);
  const [descriptionMeta, setDescriptionMeta] = useState<any>({});

  // Max attempts setting
  const [maxAttempts, setMaxAttempts] = useState<string>("");
  const [savingMaxAttempts, setSavingMaxAttempts] = useState(false);

  useEffect(() => {
    if (!quizId) {
      return;
    }
    const loadMeta = async () => {
      try {
        const { data, error } = await supabase
          .from("quizzes")
          .select("id, title, description, status, duration_seconds, max_attempts")
          .eq("id", quizId)
          .single();
        if (error) throw error;
        setQuizMeta(data);

        // Parse description metadata for total_steps
        let meta: any = {};
        if (data.description) {
          try {
            meta = JSON.parse(data.description);
          } catch (e) {
            // Not JSON, treat as plain description
          }
        }
        setDescriptionMeta(meta);
        setTotalSteps(meta.total_steps || 0);
        setMaxAttempts(data.max_attempts != null ? String(data.max_attempts) : "");

      } catch (error) {
        setBlockReason(language === "ar" ? "تعذر تحميل معلومات الاختبار. ربما تم حذفه." : "Unable to load quiz information. It may have been removed.");
      } finally {
        setMetaLoading(false);
      }
    };
    loadMeta();
  }, [quizId]);

  // Fetch existing questions
  const fetchQuestions = async () => {
    if (!quizId) return;
    try {
      setQuestionsLoading(true);
      const { data, error } = await supabase
        .from("quiz_questions")
        .select("id, question_text, options, image_url, points, order_index")
        .eq("quiz_id", quizId)
        .order("order_index", { ascending: true });

      if (error) throw error;
      setQuestions(data || []);
    } catch (error) {
      // Question fetch failed silently
    } finally {
      setQuestionsLoading(false);
    }
  };

  useEffect(() => {
    if (!metaLoading && quizMeta) {
      fetchQuestions();
    }
  }, [metaLoading, quizMeta]);

  // Determine if we should show the builder
  useEffect(() => {
    if (!metaLoading && !questionsLoading && quizMeta && isSuperAdmin) {
      const questionCount = questions.length;
      const shouldBuild = totalSteps > 0 && questionCount < totalSteps;
      setShowBuilder(shouldBuild);
    }
  }, [metaLoading, questionsLoading, quizMeta, isSuperAdmin, totalSteps, questions.length]);

  const handleFormChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!quizId) return;

    // Validate
    if (!formData.question.trim()) {
      toast.error(language === "ar" ? "يرجى إدخال نص السؤال" : "Please enter a question");
      return;
    }
    if (!formData.optionA.trim() || !formData.optionB.trim()) {
      toast.error(language === "ar" ? "يرجى إدخال الخيار الأول والخيار الثاني على الأقل" : "Please enter at least Option A and Option B");
      return;
    }

    const options = [
      formData.optionA.trim(),
      formData.optionB.trim(),
      formData.optionC.trim(),
      formData.optionD.trim(),
    ];

    // Filter out empty options but keep the order - at minimum 2 options
    const validOptions = options.filter(o => o.length > 0);
    if (validOptions.length < 2) {
      toast.error(language === "ar" ? "تحتاج إلى خيارين على الأقل" : "You need at least 2 options");
      return;
    }

    const nextOrderIndex = questions.length;

    try {
      setSaving(true);

      const payload = {
        quiz_id: quizId,
        question_text: formData.question.trim(),
        options: validOptions,
        correct_option: formData.correctAnswer,
        explanation: formData.explanation.trim() || null,
        order_index: nextOrderIndex,
      };

      const { data, error } = await supabase
        .from("quiz_questions")
        .insert([payload])
        .select();

      if (error) throw error;

      toast.success(language === "ar" ? "تمت إضافة السؤال بنجاح!" : "Question added successfully!");

      // Reset form
      setFormData({
        question: "",
        optionA: "",
        optionB: "",
        optionC: "",
        optionD: "",
        correctAnswer: 0,
        explanation: "",
      });

      // Refresh questions
      await fetchQuestions();

    } catch (error) {
      toast.error(language === "ar" ? "فشل إضافة السؤال" : "Failed to add question");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm(language === "ar" ? "حذف هذا السؤال؟" : "Delete this question?")) return;

    try {
      const { error } = await supabase
        .from("quiz_questions")
        .delete()
        .eq("id", questionId);

      if (error) throw error;

      toast.success(language === "ar" ? "تم حذف السؤال" : "Question deleted");
      await fetchQuestions();
    } catch (error) {
      toast.error(language === "ar" ? "فشل حذف السؤال" : "Failed to delete question");
    }
  };

  const handleFinishBuilding = () => {
    setShowBuilder(false);
  };

  const handleSaveMaxAttempts = async () => {
    if (!quizId) return;
    try {
      setSavingMaxAttempts(true);
      const val = maxAttempts.trim() === "" ? null : parseInt(maxAttempts, 10);
      if (maxAttempts.trim() !== "" && (val === null || isNaN(val) || val < 1)) {
        toast.error(language === "ar" ? "يرجى إدخال رقم صحيح (1 أو أكثر)" : "Please enter a valid number (1 or higher)");
        return;
      }
      const { error } = await supabase
        .from("quizzes")
        .update({ max_attempts: val })
        .eq("id", quizId);
      if (error) throw error;
      setQuizMeta((prev: any) => ({ ...prev, max_attempts: val }));
      toast.success(val === null
        ? (language === "ar" ? "تم تعيين المحاولات إلى غير محدود" : "Attempts set to Unlimited")
        : (language === "ar" ? `تم تعيين الحد الأقصى للمحاولات على ${val}` : `Max attempts set to ${val}`));
    } catch {
      toast.error(language === "ar" ? "فشل حفظ الحد الأقصى للمحاولات" : "Failed to save max attempts");
    } finally {
      setSavingMaxAttempts(false);
    }
  };

  const handleComplete = async (score: number) => {
    if (!user || !quizId || !quizMeta) return;
    const percentage = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    const courseId = (quizMeta as any).course_id || '';
    if (courseId) {
      try {
        await supabase.rpc('update_content_progress', {
          p_user_id: user.id,
          p_content_type: 'quiz',
          p_content_id: quizId,
          p_course_id: courseId,
          p_completion_percentage: percentage,
          p_quiz_score: percentage,
        });
      } catch (err) {
        console.error('Error marking quiz completion:', err);
      }
    }
  };

  const handleClose = () => {
    navigate("/quizzes");
  };

  // Loading states
  if (!quizId) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="bg-slate-900/60 backdrop-blur-md p-8 rounded-2xl border border-slate-800/80 shadow-xl dark:shadow-none text-center max-w-md w-full">
          <div className="w-16 h-16 bg-rose-500/10 text-rose-400 dark:text-rose-300 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl font-bold">!</span>
          </div>
          <h1 className="text-2xl font-bold text-zinc-50 dark:text-slate-200 mb-2">{language === "ar" ? "معرّف غير صالح" : "Invalid ID"}</h1>
          <p className="text-zinc-400 dark:text-muted-foreground mb-6">
            {language === "ar" ? "عذراً، لم نتمكن من العثور على هذا الاختبار." : "Sorry, we couldn't find this quiz."}
          </p>
          <button 
            onClick={handleClose}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-bold hover:from-indigo-500 hover:to-violet-500 transition-all active:scale-[0.98]"
          >
            {language === "ar" ? "العودة إلى الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  if (metaLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (blockReason) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
        <div className="bg-slate-900/40 backdrop-blur-md rounded-2xl p-10 text-center border border-slate-800/60 shadow-2xl dark:shadow-none max-w-lg w-full">
          <div className="w-20 h-20 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle className="w-10 h-10 text-rose-400 dark:text-rose-300" />
          </div>
          <h2 className="text-2xl font-black text-zinc-50 dark:text-slate-200 mb-4">
            {language === "ar" ? "الاختبار غير متاح" : "Quiz Unavailable"}
          </h2>
          <p className="text-zinc-400 dark:text-muted-foreground mb-8 text-lg">
            {blockReason}
          </p>
          <button
            onClick={handleClose}
            className="px-8 py-4 bg-slate-900 text-zinc-200 dark:text-slate-200 border border-slate-800 rounded-xl font-medium hover:bg-slate-800 transition-all active:scale-[0.98]"
          >
            {language === "ar" ? "العودة إلى الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  // Show Questions Builder for super_admin when quiz needs questions
  if (showBuilder) {
    const questionsAdded = questions.length;
    const remaining = totalSteps - questionsAdded;

    return (
      <div className="min-h-screen bg-zinc-950">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
            <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <button
                onClick={() => navigate(-1)}
                className="p-2 rounded-xl hover:bg-slate-800 transition-colors"
              >
                <ArrowLeft className="h-5 w-5 text-zinc-400 dark:text-muted-foreground" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-zinc-50 dark:text-slate-200">
                  {quizMeta?.title || (language === "ar" ? "منشئ الاختبار" : "Quiz Builder")}
                </h1>
                <p className="text-zinc-400 dark:text-muted-foreground text-sm">
                  {language === "ar" ? "أضف الأسئلة لبناء اختبارك" : "Add questions to build your quiz"}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 bg-slate-900/60 rounded-xl p-4 border border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-zinc-300 dark:text-slate-200">
                  {language === "ar" ? "تقدم الأسئلة" : "Questions Progress"}
                </span>
                <span className="text-sm font-bold text-indigo-400 dark:text-indigo-300">
                  {questionsAdded} / {totalSteps}
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2.5">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-violet-600 h-2.5 rounded-full transition-all duration-500"
                  style={{ width: `${totalSteps > 0 ? (questionsAdded / totalSteps) * 100 : 0}%` }}
                ></div>
              </div>
              <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-2">
                {remaining > 0
                  ? (language === "ar"
                      ? `${remaining} ${remaining > 1 ? "أسئلة أخرى مطلوبة" : "سؤال آخر مطلوب"}`
                      : `${remaining} more question${remaining > 1 ? "s" : ""} needed`)
                  : (language === "ar" ? "تمت إضافة جميع الأسئلة! يمكنك إنهاء البناء أو مواصلة التعديل." : "All questions added! You can finish or continue editing.")}
              </p>
            </div>
          </div>

          {/* Max Attempts Setting */}
          <div className="mt-6 bg-slate-900/60 rounded-2xl border border-slate-800/80 p-6 shadow-lg dark:shadow-none">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-indigo-500/10 rounded-lg">
                <svg className="h-5 w-5 text-indigo-400 dark:text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
                </svg>
              </div>
              <div>
                <h2 className="text-lg font-bold text-zinc-50 dark:text-slate-200">{language === "ar" ? "حد المحاولات" : "Attempt Limit"}</h2>
                <p className="text-xs text-zinc-400 dark:text-muted-foreground">{language === "ar" ? "حدد عدد المرات التي يمكن للطالب فيها إجراء هذا الاختبار" : "Limit how many times a student can take this quiz"}</p>
              </div>
            </div>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                  {language === "ar" ? "الحد الأقصى للمحاولات" : "Max Attempts"} <span className="text-zinc-500 dark:text-muted-foreground font-normal">{language === "ar" ? "(اتركه فارغاً لغير محدود)" : "(leave empty for unlimited)"}</span>
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(e.target.value)}
                  placeholder={language === "ar" ? "مثال: 3" : "e.g. 3"}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                />
              </div>
              <button
                onClick={handleSaveMaxAttempts}
                disabled={savingMaxAttempts}
                className="px-6 py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none shadow-indigo-600/25 flex items-center gap-2 flex-shrink-0"
              >
                {savingMaxAttempts ? (
                  <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                )}
                {language === "ar" ? "حفظ" : "Save"}
              </button>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-2 mt-8">
            {/* Add Question Form */}
            <div className="bg-slate-900/60 rounded-2xl border border-slate-800/80 p-6 shadow-lg dark:shadow-none">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-indigo-500/10 rounded-lg">
                  <Plus className="h-5 w-5 text-indigo-400 dark:text-indigo-300" />
                </div>
                <h2 className="text-lg font-bold text-zinc-50 dark:text-slate-200">{language === "ar" ? "إضافة سؤال" : "Add Question"}</h2>
              </div>

              <form onSubmit={handleAddQuestion} className="space-y-5">
                {/* Question Text */}
                <div>
                  <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                    {language === "ar" ? "نص السؤال" : "Question Text"} <span className="text-rose-400 dark:text-rose-300">*</span>
                  </label>
                  <textarea
                    value={formData.question}
                    onChange={(e) => handleFormChange("question", e.target.value)}
                    placeholder={language === "ar" ? "اكتب سؤالك هنا..." : "Enter your question here..."}
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
                    required
                    autoFocus
                  />
                </div>

                {/* Options */}
                <div className="space-y-3">
                  <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200">
                    {language === "ar" ? "خيارات الإجابة" : "Answer Options"}
                  </label>

                  {[
                    { key: "optionA", label: language === "ar" ? "الخيار الأول" : "Option A", placeholder: language === "ar" ? "مثال: باريس" : "e.g. Paris" },
                    { key: "optionB", label: language === "ar" ? "الخيار الثاني" : "Option B", placeholder: language === "ar" ? "مثال: لندن" : "e.g. London" },
                    { key: "optionC", label: language === "ar" ? "الخيار الثالث" : "Option C", placeholder: language === "ar" ? "مثال: القاهرة (اختياري)" : "e.g. Cairo (optional)" },
                    { key: "optionD", label: language === "ar" ? "الخيار الرابع" : "Option D", placeholder: language === "ar" ? "مثال: برلين (اختياري)" : "e.g. Berlin (optional)" },
                  ].map((opt, idx) => (
                    <div key={opt.key} className="flex items-center gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center">
                        <span className="text-xs font-bold text-zinc-400 dark:text-muted-foreground uppercase">
                          {String.fromCharCode(65 + idx)}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={(formData as any)[opt.key]}
                        onChange={(e) => handleFormChange(opt.key, e.target.value)}
                        placeholder={opt.placeholder}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
                        required={idx < 2}
                      />
                      {/* Correct Answer Radio */}
                      <label className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
                        formData.correctAnswer === idx
                          ? "bg-emerald-500/10 border-2 border-emerald-500"
                          : "bg-slate-800 border-2 border-transparent hover:border-slate-600"
                      }`}>
                        <input
                          type="radio"
                          name="correctAnswer"
                          checked={formData.correctAnswer === idx}
                          onChange={() => handleFormChange("correctAnswer", idx)}
                          className="sr-only"
                        />
                        {formData.correctAnswer === idx ? (
                          <Check className="h-5 w-5 text-emerald-400 dark:text-emerald-300" />
                        ) : (
                          <span className="text-xs font-bold text-zinc-500 dark:text-muted-foreground">✓</span>
                        )}
                      </label>
                    </div>
                  ))}

                  <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">
                    {language === "ar" ? "حدد علامة الصح ✓ بجوار الإجابة الصحيحة. مطلوب خيارين على الأقل." : "Select the checkmark ✓ next to the correct answer. At least 2 options required."}
                  </p>
                </div>

                {/* Explanation (optional) */}
                <div>
                  <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1.5">
                    {language === "ar" ? "التفسير" : "Explanation"} <span className="text-zinc-500 dark:text-muted-foreground font-normal">{language === "ar" ? "(اختياري)" : "(optional)"}</span>
                  </label>
                  <textarea
                    value={formData.explanation}
                    onChange={(e) => handleFormChange("explanation", e.target.value)}
                    placeholder={language === "ar" ? "اشرح لماذا هذه الإجابة صحيحة..." : "Explain why this answer is correct..."}
                    rows={2}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all resize-none"
                  />
                </div>

                {/* Add Question Button */}
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-semibold hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none shadow-indigo-600/25 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                      {language === "ar" ? "جاري الإضافة..." : "Adding..."}
                    </>
                  ) : (
                    <>
                      <Plus className="h-5 w-5" />
                      {language === "ar" ? "إضافة سؤال" : "Add Question"}
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Questions List */}
            <div className="bg-slate-900/60 rounded-2xl border border-slate-800/80 p-6 shadow-lg dark:shadow-none">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-lg">
                    <ListChecks className="h-5 w-5 text-indigo-400 dark:text-indigo-300" />
                  </div>
                  <h2 className="text-lg font-bold text-zinc-50 dark:text-slate-200">
                    {language === "ar" ? "الأسئلة" : "Questions"} ({questionsAdded})
                  </h2>
                </div>

                {questionsAdded >= totalSteps && (
                  <button
                    onClick={handleFinishBuilding}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-500 transition-all shadow-lg dark:shadow-none shadow-emerald-600/25 flex items-center gap-2 text-sm"
                  >
                    <Check className="h-4 w-4" />
                    {language === "ar" ? "إنهاء" : "Finish"}
                  </button>
                )}
              </div>

              {questionsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-500"></div>
                </div>
              ) : questions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <HelpCircle className="h-12 w-12 text-zinc-600 dark:text-muted-foreground mb-3" />
                  <p className="text-zinc-400 dark:text-muted-foreground">{language === "ar" ? "لا توجد أسئلة بعد." : "No questions yet."}</p>
                  <p className="text-sm text-zinc-500 dark:text-muted-foreground">
                    {language === "ar" ? "استخدم النموذج لإضافة سؤالك الأول." : "Use the form to add your first question."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {questions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="group relative p-4 rounded-xl border border-slate-800/80 bg-slate-800/30 hover:border-indigo-500/50 transition-all"
                    >
                      {/* Delete Button */}
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="absolute top-3 right-3 p-1.5 rounded-lg bg-rose-500/10 text-rose-400 dark:text-rose-300 opacity-0 group-hover:opacity-100 hover:bg-rose-500/20 transition-all"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>

                      {/* Question Number */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-indigo-500/10 text-indigo-400 dark:text-indigo-300 text-xs font-bold">
                          {idx + 1}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-muted-foreground">{language === "ar" ? `س${idx + 1}` : `Q${idx + 1}`}</span>
                      </div>

                      {/* Question Text */}
                      <p className="text-sm font-medium text-zinc-200 dark:text-slate-200 mb-2 pr-6 line-clamp-2">
                        {q.question_text}
                      </p>

                      {/* Options Preview */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(Array.isArray(q.options) ? q.options : []).map(
                          (opt: string, optIdx: number) => (
                            <span
                              key={optIdx}
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                                q.correct_option === optIdx
                                  ? "bg-emerald-500/10 text-emerald-400 dark:text-emerald-300 ring-1 ring-emerald-500/30"
                                  : "bg-slate-800 text-zinc-400 dark:text-muted-foreground"
                              }`}
                            >
                              {String.fromCharCode(65 + optIdx)}: {opt.length > 20 ? opt.slice(0, 20) + "..." : opt}
                            </span>
                          )
                        )}
                      </div>

                      {/* Correct answer indicator */}
                      <div className="mt-2 text-xs text-emerald-400 dark:text-emerald-300 font-medium">
                        ✓ {language === "ar" ? "صحيح:" : "Correct:"} {String.fromCharCode(65 + q.correct_option)}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Finish Button at bottom if all questions added */}
              {questionsAdded >= totalSteps && questionsAdded > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-800">
                  <button
                    onClick={handleFinishBuilding}
                    className="w-full py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl font-bold hover:from-emerald-500 hover:to-green-500 transition-all shadow-lg dark:shadow-none shadow-emerald-600/25 flex items-center justify-center gap-2"
                  >
                    <Check className="h-5 w-5" />
                    {language === "ar" ? "إنهاء البناء — التحويل إلى عرض الطالب" : "Finish Building — Switch to Student View"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Normal Quiz Player for students or when builder is closed
  return (
    <div className="min-h-screen bg-zinc-950 relative overflow-hidden">
      {/* Animated Background Blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/8 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-violet-500/8 rounded-full blur-[120px] animate-pulse delay-700"></div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 relative z-10">
        <QuizPlayer
          quizId={quizId}
          onComplete={handleComplete}
          onClose={handleClose}
        />
        
        <div className="mt-16 bg-slate-900/40 backdrop-blur-sm rounded-2xl p-8 border border-slate-800/60">
          <h3 className="text-xl font-bold text-zinc-50 dark:text-slate-200 mb-6 flex items-center gap-2">
            <span>{language === "ar" ? "التقييمات والآراء" : "Reviews & Ratings"}</span>
            <div className="h-px flex-1 bg-slate-800"></div>
          </h3>
          <ReviewSection contentId={quizId} contentType="quiz" />
        </div>
      </div>
    </div>
  );
}

export default QuizPlayPage;