import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { X, Plus, Save } from "lucide-react";

interface Grade {
  id: string;
  name: string;
}

interface Unit {
  id: string;
  uuid_id: string;
  secondary_level: string;
  unit_name: string;
}

interface Course {
  id: number;
  title: string;
}

interface CreateQuizModalProps {
  onClose: () => void;
  onCreated: () => void;
  userId: string;
  courseId?: number | null;
}

export function CreateQuizModal({ onClose, onCreated, userId, courseId }: CreateQuizModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [grades, setGrades] = useState<Grade[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [filteredUnits, setFilteredUnits] = useState<Unit[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultsVisibilityMode, setResultsVisibilityMode] = useState<"immediate" | "delayed" | "manual">("immediate");
  const [antiCheatDisableCopy, setAntiCheatDisableCopy] = useState(false);
  const [antiCheatTabLimit, setAntiCheatTabLimit] = useState("");
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState("");
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courseId?.toString() || "");

  useEffect(() => {
    supabase.from("grades").select("id, name").order("name").then(({ data }) => {
      if (data) setGrades(data);
    });
    supabase.from("units").select("id, uuid_id, secondary_level, unit_name, unit_number").order("unit_name").then(({ data }) => {
      if (data) {
        console.log("[CreateQuizModal] units from DB:", JSON.stringify(data, null, 2));
        setUnits(data);
      }
    });
    supabase.from("courses").select("id, title").order("title").then(({ data }) => {
      if (data) setCourses(data);
    });
  }, []);

  useEffect(() => {
    if (!gradeId) {
      setFilteredUnits([]);
      setUnitId("");
      return;
    }
    const gradeName = grades.find((g) => g.id === gradeId)?.name;
    if (!gradeName) { setFilteredUnits([]); setUnitId(""); return; }
    setFilteredUnits(units.filter((u) => u.secondary_level === gradeName));
    setUnitId("");
  }, [gradeId, grades, units]);

  const handleSave = async () => {
    if (!title.trim()) { setError("Quiz title is required"); return; }
    if (!gradeId) { setError("Please select a grade"); return; }
    if (!unitId) { setError("Please select a unit"); return; }
    if (saving) return;

    setError(null);
    setSaving(true);

    try {
      const durationSeconds = durationMinutes ? Math.round(parseFloat(durationMinutes) * 60) : null;
      const tabLimit = antiCheatTabLimit ? parseInt(antiCheatTabLimit) : null;
      const maxAttemptsVal = maxAttempts.trim() !== "" ? parseInt(maxAttempts) : null;

      console.log("[CreateQuizModal] unit_id value:", unitId, "type:", typeof unitId);
      const quizPayload: Record<string, any> = {
        title: title.trim(),
        description: description.trim() || null,
        user_id: userId,
        duration_seconds: durationSeconds,
        grade_id: gradeId,
        unit_id: unitId,
        max_attempts: maxAttemptsVal,
      };

      if (selectedCourseId) {
        quizPayload.course_id = parseInt(selectedCourseId);
      }
      console.log("[CreateQuizModal] Inserting quiz:", JSON.stringify(quizPayload, null, 2));

      const { data: quizRows, error: quizError } = await supabase
        .from("quizzes")
        .insert(quizPayload)
        .select();

      if (quizError) throw quizError;
      const quiz = quizRows?.[0];
      if (!quiz) throw new Error("No quiz returned");

      onCreated();
      onClose();

      setTimeout(() => {
        const settingsPayload: Record<string, unknown> = {
          quiz_id: quiz.id,
          show_score_only: false,
          show_full_answers: true,
          send_notification_on_release: true,
          results_released: resultsVisibilityMode === "immediate",
          results_visible_at: null,
          anti_cheat_disable_copy: antiCheatDisableCopy,
          anti_cheat_tab_switch_limit: tabLimit,
          shuffle_questions: shuffleQuestions,
        };
        console.log("[CreateQuizModal] background upsert quiz_display_settings:", settingsPayload);

        supabase
          .from("quiz_display_settings")
          .upsert(settingsPayload, { onConflict: "quiz_id" })
          .then(({ error: settingsError }) => {
            if (settingsError) {
              console.warn("[CreateQuizModal] Settings upsert failed (non-fatal):", settingsError.message);
            }
          });
      }, 0);
    } catch (err: any) {
      console.error("[CreateQuizModal] Error:", err?.message);
      console.error("[CreateQuizModal] Code:", err?.code);
      console.error("[CreateQuizModal] Details:", err?.details);
      console.error("[CreateQuizModal] Hint:", err?.hint);
      setError(err?.message || "Failed to create quiz");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-lg bg-[#121214] border border-white/[0.08] rounded-2xl shadow-2xl shadow-black/60 max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-[#121214] border-b border-white/[0.06] px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
              <Plus className="w-4 h-4 text-gold" />
            </div>
            <h2 className="text-lg font-semibold text-white">Create New Quiz</h2>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/[0.04] border border-white/[0.06] text-gray-500 hover:text-white transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Quiz Title <span className="text-red-400">*</span></label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="gold-input w-full px-3 py-2.5 rounded-lg text-sm" placeholder="e.g. Unit 1 Grammar Quiz" />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Grade <span className="text-red-400">*</span></label>
            <select value={gradeId} onChange={(e) => setGradeId(e.target.value)} className="gold-select w-full px-3 py-2.5 rounded-lg text-sm">
              <option value="" className="bg-zinc-900 text-zinc-100">-- Select Grade --</option>
              {grades.map((g) => (
                <option key={g.id} value={g.id} className="bg-zinc-900 text-zinc-100">{g.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Unit <span className="text-red-400">*</span></label>
            <select value={unitId} onChange={(e) => setUnitId(e.target.value)} disabled={!gradeId} className="gold-select w-full px-3 py-2.5 rounded-lg text-sm">
              <option value="" className="bg-zinc-900 text-zinc-100">-- Select Unit --</option>
              {filteredUnits.map((u) => (
                <option key={u.id} value={u.uuid_id} className="bg-zinc-900 text-zinc-100">{u.unit_name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Course (optional)</label>
            <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)} className="gold-select w-full px-3 py-2.5 rounded-lg text-sm">
              <option value="" className="bg-zinc-900 text-zinc-100">-- No Course --</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id.toString()} className="bg-zinc-900 text-zinc-100">{c.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Description (optional)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className="gold-input w-full px-3 py-2.5 rounded-lg text-sm resize-none" placeholder="Brief description..." />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">Duration (minutes) — optional</label>
            <input type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} className="gold-input w-full px-3 py-2.5 rounded-lg text-sm" placeholder="e.g. 30" />
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-3">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Anti-Cheat &amp; Behavior</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={antiCheatDisableCopy} onChange={(e) => setAntiCheatDisableCopy(e.target.checked)} className="w-3.5 h-3.5 rounded text-amber-500" />
              <span className="text-xs text-zinc-300">Disable copy-pasting text</span>
            </label>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Tab Switch Limit (empty = unlimited)</label>
              <input type="number" min={0} value={antiCheatTabLimit} onChange={(e) => setAntiCheatTabLimit(e.target.value)} className="gold-input w-full px-3 py-2 rounded-lg text-sm" placeholder="e.g. 3" />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Max Allowed Attempts (empty = unlimited)</label>
              <input type="number" min={1} value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className="gold-input w-full px-3 py-2 rounded-lg text-sm" placeholder="e.g. 3" />
              <p className="text-[10px] text-zinc-500 mt-1">Leave empty for unlimited attempts.</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} className="w-3.5 h-3.5 rounded text-amber-500" />
              <span className="text-xs text-zinc-300">Shuffle question order per student</span>
            </label>
          </div>

          <div className="pt-3 border-t border-white/[0.06] space-y-3">
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Results Visibility</span>
            <div className="flex gap-3">
              {(["immediate", "delayed", "manual"] as const).map((mode) => (
                <label key={mode} className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer border transition-all ${
                  resultsVisibilityMode === mode
                    ? "bg-amber-500/10 border-amber-500/30 text-gold"
                    : "bg-white/[0.03] border-white/[0.06] text-gray-400 hover:bg-white/[0.06]"
                }`}>
                  <input type="radio" name="visibility" value={mode} checked={resultsVisibilityMode === mode} onChange={() => setResultsVisibilityMode(mode)} className="sr-only" />
                  {mode === "immediate" ? "Immediate" : mode === "delayed" ? "Delayed" : "Manual"}
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-gray-400 hover:text-white bg-white/[0.04] border border-white/[0.06] transition-all">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-gold to-amber-600 text-black hover:from-gold/90 hover:to-amber-600/90 transition-all disabled:opacity-50">
              {saving ? (
                <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Create Quiz
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
