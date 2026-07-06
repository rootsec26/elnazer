import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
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
      setError(err?.message || "Failed to load questions");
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
      setError("Question text is required");
      return;
    }
    if (!formData.option_a.trim() || !formData.option_b.trim()) {
      setError("At least options A and B are required");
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
      setError(err?.message || "Failed to save question");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this question permanently?")) return;
    try {
      const { error: deleteError } = await supabase
        .from("quiz_questions")
        .delete()
        .eq("id", id);

      if (deleteError) throw deleteError;
      // Optimistic UI: remove from state immediately
      setQuestions(prev => prev.filter(q => q.id !== id));
    } catch (err: any) {
      setError(err?.message || "Failed to delete question");
    }
  };

  const optionLabels = ["A", "B", "C", "D"];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-6 pb-6 overflow-y-auto bg-black/70 backdrop-blur-sm">
      <div className="relative w-full max-w-3xl mx-4 bg-[#121214] border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#121214] border-b border-white/[0.06] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
              <Award className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Manage Questions</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{quizTitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/[0.04] border border-white/[0.06] text-gray-500 hover:text-white hover:bg-white/[0.08] transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Question List */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-gold/30 border-t-gold rounded-full animate-spin" />
            </div>
          ) : questions.length === 0 && !showForm ? (
            <div className="glass-premium rounded-xl p-10 text-center border-white/[0.06]">
              <div className="w-14 h-14 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
                <HelpCircle className="w-7 h-7 text-gray-600" />
              </div>
              <h3 className="text-base font-medium text-gray-300 mb-1">No Questions Yet</h3>
              <p className="text-sm text-zinc-500 mb-5">This quiz has no questions. Add one below.</p>
              <button onClick={handleAddNew} className="btn-gold-luxury px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 mx-auto">
                <Plus className="w-4 h-4" />
                Add First Question
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {questions.map((q, idx) => {
                const opts = (Array.isArray(q.options) ? q.options : []) as string[];
                return (
                  <div
                    key={q.id}
                    className="group glass-premium rounded-xl p-4 border-white/[0.06] hover:border-gold/[0.12] transition-all duration-300"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center text-xs font-bold text-gold mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white leading-relaxed">
                              {q.question_text}
                            </p>
                            {(q as any).image_url && (
                              <p className="text-xs text-blue-400 flex items-center gap-1 mt-1">
                                <Image className="w-3 h-3" />
                                Image attached
                              </p>
                            )}
                          </div>
                          <div className="flex gap-1.5 flex-shrink-0">
                            <button
                              onClick={() => handleEdit(q)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-gold hover:bg-gold/10 transition-all"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDelete(q.id)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
                              title="Delete"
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
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                  : "bg-white/[0.03] text-gray-400 border border-white/[0.05]"
                              }`}
                            >
                              <span className={`font-bold ${oi === q.correct_option ? "text-emerald-400" : "text-gray-500"}`}>
                                {optionLabels[oi]}
                              </span>
                              <span className="truncate">{opt}</span>
                              {oi === q.correct_option && (
                                <span className="ml-auto flex-shrink-0 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              )}
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 mt-2 text-[11px] text-zinc-500">
                          {(q as any).points > 0 && (
                            <span className="flex items-center gap-1">
                              <Award className="w-3 h-3" />
                              {(q as any).points} pt{(q as any).points > 1 ? "s" : ""}
                            </span>
                          )}
                          {q.explanation && (
                            <span className="flex items-center gap-1">
                              <HelpCircle className="w-3 h-3" />
                              Has explanation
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
              className="w-full py-3 rounded-xl border-2 border-dashed border-white/[0.08] text-gray-500 hover:text-gold hover:border-gold/30 hover:bg-gold/[0.03] transition-all text-sm font-medium flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Question
            </button>
          )}

          {/* Add / Edit Form */}
          {showForm && (
            <div className="glass-premium rounded-xl p-5 border-white/[0.08] space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-4 h-4 text-gold" />
                <span className="text-sm font-semibold text-white">
                  {editingId ? "Edit Question" : "New Question"}
                </span>
              </div>

              {/* Question Text */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Question Text</label>
                <textarea
                  value={formData.question_text}
                  onChange={(e) => setFormData((p) => ({ ...p, question_text: e.target.value }))}
                  rows={3}
                  className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 w-full px-3 py-2.5 rounded-lg text-sm resize-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Enter the question..."
                />
              </div>

              {/* Image URL */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                  <Image className="w-3 h-3" />
                  Image URL (optional)
                </label>
                <input
                  type="text"
                  value={formData.image_url}
                  onChange={(e) => setFormData((p) => ({ ...p, image_url: e.target.value }))}
                  className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 w-full px-3 py-2.5 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="https://example.com/image.jpg"
                />
                {/* Live Image Preview */}
                {formData.image_url.trim() && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-xs font-medium text-emerald-400">Live Preview</span>
                    </div>
                    <QuizImage
                      src={formData.image_url}
                      alt="Question image preview"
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
                    <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Option {label}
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
                      className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 w-full px-3 py-2.5 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                      placeholder={`Enter option ${label}`}
                    />
                  </div>
                ))}
              </div>

              {/* Correct Answer & Points Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Correct Answer</label>
                  <div className="relative">
                    <select
                      value={formData.correct_option}
                      onChange={(e) => setFormData((p) => ({ ...p, correct_option: parseInt(e.target.value) }))}
                      className="border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 w-full px-3 py-2.5 rounded-lg text-sm appearance-none"
                    >
                      <option value={0} className="bg-zinc-900 text-zinc-100">A — {formData.option_a || "(empty)"}</option>
                      <option value={1} className="bg-zinc-900 text-zinc-100">B — {formData.option_b || "(empty)"}</option>
                      <option value={2} className="bg-zinc-900 text-zinc-100">C — {formData.option_c || "(empty)"}</option>
                      <option value={3} className="bg-zinc-900 text-zinc-100">D — {formData.option_d || "(empty)"}</option>
                    </select>
                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5 flex items-center gap-1.5">
                    <Award className="w-3 h-3" />
                    Score Weight (points)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formData.points}
                    onChange={(e) => setFormData((p) => ({ ...p, points: Math.max(1, parseInt(e.target.value) || 1) }))}
                    className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 w-full px-3 py-2.5 rounded-lg text-sm focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Explanation */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Explanation (shown after quiz review)</label>
                <textarea
                  value={formData.explanation}
                  onChange={(e) => setFormData((p) => ({ ...p, explanation: e.target.value }))}
                  rows={2}
                  className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 w-full px-3 py-2.5 rounded-lg text-sm resize-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Explain why the correct answer is right..."
                />
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-1">
                <button
                  onClick={handleCancelForm}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-gray-400 hover:text-white bg-white/[0.04] border border-white/[0.06] hover:bg-white/[0.08] transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-gold to-amber-600 text-black hover:from-gold/90 hover:to-amber-600/90 transition-all disabled:opacity-50"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {editingId ? "Update Question" : "Add Question"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
