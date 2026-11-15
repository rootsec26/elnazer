import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import {
  X,
  Plus,
  Trash2,
  Edit3,
  Save,
  Image,
  ChevronDown,
  HelpCircle,
  Award,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import type { QuizQuestion } from "../types/database";
import { QuizImage } from "./quiz/QuizImage";

interface QuizQuestionBuilderProps {
  quizId: string;
  quizTitle: string;
  onClose: () => void;
}

interface QuestionFormData {
  question_text: string;
  image_url: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: number;
  explanation: string;
  points: number;
}

const emptyForm: QuestionFormData = {
  question_text: "",
  image_url: "",
  option_a: "",
  option_b: "",
  option_c: "",
  option_d: "",
  correct_option: 0,
  explanation: "",
  points: 1,
};

export function QuizQuestionBuilder({ quizId, quizTitle, onClose }: QuizQuestionBuilderProps) {
  const { language, t, dir } = useLanguage();
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<QuestionFormData>({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const fetchQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from("quiz_questions")
        .select("*")
        .eq("quiz_id", quizId)
        .order("order_index", { ascending: true });

      if (fetchError) throw fetchError;
      setQuestions(data || []);
    } catch (err: any) {
      setError(err?.message || (language === "ar" ? "فشل تحميل الأسئلة" : "Failed to load questions"));
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  const handleAddNew = () => {
    setEditingId(null);
    setFormData({ ...emptyForm });
    setShowForm(true);
  };

  const handleEdit = (q: QuizQuestion) => {
    const opts = (Array.isArray(q.options) ? q.options : []) as string[];
    setEditingId(q.id);
    setFormData({
      question_text: q.question_text,
      image_url: (q as any).image_url || "",
      option_a: opts[0] || "",
      option_b: opts[1] || "",
      option_c: opts[2] || "",
      option_d: opts[3] || "",
      correct_option: q.correct_option,
      explanation: q.explanation || "",
      points: (q as any).points || 1,
    });
    setShowForm(true);
  };

  const handleCancelForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({ ...emptyForm });
  };

  const handleSave = async () => {
    if (!formData.question_text.trim()) {
      setError(language === "ar" ? "نص السؤال مطلوب" : "Question text is required");
      return;
    }
    if (!formData.option_a.trim() || !formData.option_b.trim()) {
      setError(language === "ar" ? "الخياران الأول والثاني مطلوبان على الأقل" : "At least options A and B are required");
      return;
    }

    setSaving(true);
    setError(null);

    const options = [
      formData.option_a.trim(),
      formData.option_b.trim(),
      formData.option_c.trim(),
      formData.option_d.trim(),
    ];

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from("quiz_questions")
          .update({
            question_text: formData.question_text.trim(),
            options,
            correct_option: formData.correct_option,
            explanation: formData.explanation.trim() || null,
            image_url: formData.image_url.trim() || null,
            points: formData.points,
          })
          .eq("id", editingId);

        if (updateError) throw updateError;
      } else {
        const maxOrder = questions.reduce((max, q) => Math.max(max, (q as any).order_index ?? 0), -1);

        const { error: insertError } = await supabase
          .from("quiz_questions")
          .insert({
            quiz_id: quizId,
            question_text: formData.question_text.trim(),
            options,
            correct_option: formData.correct_option,
            explanation: formData.explanation.trim() || null,
            image_url: formData.image_url.trim() || null,
            points: formData.points,
            order_index: maxOrder + 1,
          });

        if (insertError) throw insertError;
      }

      setShowForm(false);
      setEditingId(null);
      setFormData({ ...emptyForm });
      await fetchQuestions();
    } catch (err: any) {
      setError(err?.message || (language === "ar" ? "فشل حفظ السؤال" : "Failed to save question"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(language === "ar" ? "هل تريد حذف هذا السؤال نهائياً؟" : "Delete this question permanently?")) return;
    try {
      const { error: deleteError } = await supabase
        .from("quiz_questions")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;
      // Optimistic UI: remove from state immediately
      setQuestions(prev => prev.filter(q => q.id !== id));
    } catch (err: any) {
      setError(err?.message || (language === "ar" ? "فشل حذف السؤال" : "Failed to delete question"));
    }
  };

  const optionLabels = ["A", "B", "C", "D"];

  const inputClass =
    "w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-[#0B1530] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";
  const selectClass =
    "w-full bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium focus:bg-white dark:focus:bg-[#0B1530] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none cursor-pointer appearance-none";
  const textareaClass =
    "w-full bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-xl p-4 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:bg-white dark:focus:bg-[#0B1530] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-6 pb-6 overflow-y-auto bg-slate-900/60 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl mx-4 bg-white dark:bg-[#0B1530] rounded-2xl border border-slate-100 dark:border-white/10 shadow-2xl dark:shadow-none shadow-black/20 overflow-hidden">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white dark:bg-[#0B1530] border-b border-slate-100 dark:border-white/10 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
              <Award className="w-5 h-5 text-amber-500 dark:text-amber-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">{language === "ar" ? "إدارة الأسئلة" : "Manage Questions"}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{quizTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-white/[0.07] border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/[0.10] transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Question List */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin" />
            </div>
          ) : questions.length === 0 && !showForm ? (
            <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-10 text-center border border-slate-100 dark:border-white/10">
              <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 flex items-center justify-center">
                <HelpCircle className="w-7 h-7 text-slate-400 dark:text-slate-500" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">{language === "ar" ? "لا توجد أسئلة بعد" : "No Questions Yet"}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">{language === "ar" ? "هذا الاختبار لا يحتوي على أسئلة. أضف واحداً أدناه." : "This quiz has no questions. Add one below."}</p>
              <button onClick={handleAddNew} className="bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md dark:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer mx-auto">
                <Plus className="w-4 h-4" />
                {language === "ar" ? "إضافة أول سؤال" : "Add First Question"}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {questions.map((q, idx) => {
                const opts = (Array.isArray(q.options) ? q.options : []) as string[];
                return (
                  <div
                    key={q.id}
                    className="group bg-slate-50 dark:bg-white/[0.04] rounded-xl p-4 border border-slate-100 dark:border-white/10 hover:border-amber-200 dark:hover:border-amber-500/30 transition-all duration-300"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-xs font-bold text-amber-700 dark:text-amber-200 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
                              {q.question_text}
                            </p>
                            {(q as any).image_url && (
                              <p className="text-xs text-blue-600 flex items-center gap-1 mt-1">
                                <Image className="w-3 h-3" />
                                {language === "ar" ? "صورة مرفقة" : "Image attached"}
                              </p>
                            )}
                          </div>
                          <div className="flex gap-1.5 flex-shrink-0">
                            <button
                              onClick={() => handleEdit(q)}
                              className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-amber-600 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all"
                              title={language === "ar" ? "تعديل" : "Edit"}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(q.id)}
                              className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 transition-all"
                              title={language === "ar" ? "حذف" : "Delete"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {opts.map((opt, oi) => (
                            <div
                              key={oi}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs ${
                                oi === q.correct_option
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-white text-slate-600 border border-slate-200"
                              }`}
                            >
                              <span className={`font-bold ${oi === q.correct_option ? "text-emerald-700" : "text-slate-500"}`}>
                                {optionLabels[oi]}
                              </span>
                              <span className="truncate">{opt}</span>
                              {oi === q.correct_option && (
                                <span className="ml-auto flex-shrink-0 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {(q as any).points > 0 && (
                            <span className="flex items-center gap-1">
                              <Award className="w-3 h-3" />
                              {language === "ar" ? `${(q as any).points} نقطة` : `${(q as any).points} pt${(q as any).points > 1 ? "s" : ""}`}
                            </span>
                          )}
                          {q.explanation && (
                            <span className="flex items-center gap-1">
                              <HelpCircle className="w-3 h-3" />
                              {language === "ar" ? "يحتوي على تفسير" : "Has explanation"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add Question Button (when form not shown) */}
          {!showForm && questions.length > 0 && (
            <button
              onClick={handleAddNew}
              className="w-full py-3 rounded-xl border-2 border-dashed border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-300 hover:border-amber-300 dark:hover:border-amber-500/40 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {language === "ar" ? "إضافة سؤال" : "Add Question"}
            </button>
          )}

          {/* Add / Edit Form */}
          {showForm && (
            <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-5 border border-slate-100 dark:border-white/10 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-300" />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {editingId ? (language === "ar" ? "تعديل السؤال" : "Edit Question") : (language === "ar" ? "سؤال جديد" : "New Question")}
                </span>
              </div>

              {/* Question Text */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">{language === "ar" ? "نص السؤال" : "Question Text"}</label>
                <textarea
                  value={formData.question_text}
                  onChange={(e) => setFormData((p) => ({ ...p, question_text: e.target.value }))}
                  rows={3}
                  className={`${textareaClass} resize-none`}
                  placeholder={language === "ar" ? "اكتب السؤال..." : "Enter the question..."}
                />
              </div>

              {/* Image URL */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                  <Image className="w-3 h-3" />
                  {language === "ar" ? "رابط الصورة (اختياري)" : "Image URL (optional)"}
                </label>
                <input
                  type="text"
                  value={formData.image_url}
                  onChange={(e) => setFormData((p) => ({ ...p, image_url: e.target.value }))}
                  className={inputClass}
                  placeholder="https://example.com/image.jpg"
                />
                {/* Live Image Preview */}
                {formData.image_url.trim() && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-xs font-semibold text-emerald-600">{language === "ar" ? "معاينة مباشرة" : "Live Preview"}</span>
                    </div>
                    <QuizImage
                      src={formData.image_url}
                      alt={language === "ar" ? "معاينة صورة السؤال" : "Question image preview"}
                      maxHeight="200px"
                      className="max-w-full"
                    />
                  </div>
                )}
              </div>

              {/* Options Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {optionLabels.map((label, idx) => (
                  <div key={label}>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">
                      {language === "ar" ? `الخيار ${label}` : `Option ${label}`}
                    </label>
                    <input
                      type="text"
                      value={idx === 0 ? formData.option_a : idx === 1 ? formData.option_b : idx === 2 ? formData.option_c : formData.option_d}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormData((p) => {
                          const upd = { ...p };
                          if (idx === 0) upd.option_a = val;
                          else if (idx === 1) upd.option_b = val;
                          else if (idx === 2) upd.option_c = val;
                          else upd.option_d = val;
                          return upd;
                        });
                      }}
                      className={inputClass}
                      placeholder={language === "ar" ? `أدخل الخيار ${label}` : `Enter option ${label}`}
                    />
                  </div>
                ))}
              </div>

              {/* Correct Answer & Points Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">{language === "ar" ? "الإجابة الصحيحة" : "Correct Answer"}</label>
                  <div className="relative">
                    <select
                      value={formData.correct_option}
                      onChange={(e) => setFormData((p) => ({ ...p, correct_option: parseInt(e.target.value) }))}
                      className={selectClass}
                    >
                      <option value={0} className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100">A — {formData.option_a || (language === "ar" ? "(فارغ)" : "(empty)")}</option>
                      <option value={1} className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100">B — {formData.option_b || (language === "ar" ? "(فارغ)" : "(empty)")}</option>
                      <option value={2} className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100">C — {formData.option_c || (language === "ar" ? "(فارغ)" : "(empty)")}</option>
                      <option value={3} className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100">D — {formData.option_d || (language === "ar" ? "(فارغ)" : "(empty)")}</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 dark:text-slate-500 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                    <Award className="w-3 h-3" />
                    {language === "ar" ? "وزن الدرجة (نقاط)" : "Score Weight (points)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formData.points}
                    onChange={(e) => setFormData((p) => ({ ...p, points: Math.max(1, parseInt(e.target.value) || 1) }))}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Explanation */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5">{language === "ar" ? "التفسير (يظهر بعد مراجعة الاختبار)" : "Explanation (shown after quiz review)"}</label>
                <textarea
                  value={formData.explanation}
                  onChange={(e) => setFormData((p) => ({ ...p, explanation: e.target.value }))}
                  rows={2}
                  className={`${textareaClass} resize-none`}
                  placeholder={language === "ar" ? "اشرح لماذا الإجابة الصحيحة صحيحة..." : "Explain why the correct answer is right..."}
                />
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-1">
                <button
                  onClick={handleCancelForm}
                  className="bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200 dark:hover:bg-white/[0.10] text-slate-700 dark:text-slate-200 font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer"
                >
                  {language === "ar" ? "إلغاء" : "Cancel"}
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md dark:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {editingId ? (language === "ar" ? "تحديث السؤال" : "Update Question") : (language === "ar" ? "إضافة سؤال" : "Add Question")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}