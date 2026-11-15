import { useState, useEffect, useMemo } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { ACADEMIC_SYSTEMS, resolveContentLevel } from "../constants/systems";
import { toUuidOrNull, resolveUnitUuid } from "../lib/uuid";
import { X, Plus, Save } from "lucide-react";

interface Grade {
  id: string;
  name: string;
  system?: string | null;
}

interface Unit {
  id: number | string;
  // `units.id` is an INTEGER; `units.uuid_id` is the UUID column that
  // `quizzes.unit_id` references. Always prefer the UUID.
  uuid_id?: string | null;
  secondary_level: string;
  unit_name: string;
  unit_number?: number | null;
  system?: string | null;
}

/**
 * Resolves the UUID that must be stored in `quizzes.unit_id`.
 * Falls back to `id` for older rows/tables where the id itself is a UUID.
 */
function getUnitUuid(unit: Pick<Unit, "id" | "uuid_id">): string | null {
  return resolveUnitUuid(unit);
}

interface Course {
  id: string;
  title: string;
}

interface CreateQuizModalProps {
  onClose: () => void;
  onCreated: () => void;
  userId: string;
  courseId?: string | null;
}

export function CreateQuizModal({ onClose, onCreated, userId, courseId }: CreateQuizModalProps) {
  const { language, t, dir } = useLanguage();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [gradeId, setGradeId] = useState("");
  const [systemId, setSystemId] = useState("general");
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
  const [selectedCourseId, setSelectedCourseId] = useState<string>(toUuidOrNull(courseId) ?? "");

  useEffect(() => {
    // Fetch full rows (instead of naming columns explicitly) so a schema
    // mismatch on optional columns can never leave the dropdowns empty.
    supabase.from("grades").select("*").order("name").then(({ data, error }) => {
      if (error) {
        console.warn("[CreateQuizModal] Failed to load grades:", error.message);
        return;
      }
      if (data) setGrades(data as Grade[]);
    });
    supabase.from("units").select("*").order("unit_name").then(({ data, error }) => {
      if (error) {
        console.warn("[CreateQuizModal] Failed to load units:", error.message);
        return;
      }
      if (data) setUnits(data as Unit[]);
    });
    supabase.from("courses").select("id, title").order("title").then(({ data }) => {
      if (data) setCourses(data);
    });
  }, []);

  // Only offer grades that belong to the selected academic system.
  const systemGrades = useMemo(() => {
    return grades.filter((grade) => {
      const gradeSystem =
        (grade as any).system || resolveContentLevel(grade.name)?.systemId || null;
      return !gradeSystem || gradeSystem === systemId;
    });
  }, [grades, systemId]);

  // Clear an incompatible grade / unit selection when the system changes.
  useEffect(() => {
    if (!gradeId) return;
    if (!systemGrades.some((grade) => grade.id === gradeId)) {
      setGradeId("");
      setUnitId("");
    }
  }, [gradeId, systemGrades]);

  useEffect(() => {
    if (!gradeId) {
      setFilteredUnits([]);
      setUnitId("");
      return;
    }

    const grade = grades.find((g) => g.id === gradeId);
    if (!grade) {
      setFilteredUnits([]);
      setUnitId("");
      return;
    }

    const target = resolveContentLevel(grade.name);
    const gradeName = grade.name.trim().toLowerCase();

    const matchingUnits = units.filter((unit) => {
      // A unit without a resolvable UUID cannot be stored in quizzes.unit_id
      // (UUID column), so never offer it in the dropdown.
      if (!getUnitUuid(unit)) return false;

      const resolved = resolveContentLevel(unit.secondary_level);
      if (resolved) {
        // Canonical (or legacy localized) level: match on system + grade.
        if (target) {
          return (
            resolved.systemId === target.systemId &&
            resolved.gradeId === target.gradeId
          );
        }
        return unit.system === systemId;
      }

      // Unrecognized label: fall back to an exact (case-insensitive) match.
      return unit.secondary_level?.trim().toLowerCase() === gradeName;
    });

    setFilteredUnits(matchingUnits);
    setUnitId("");
  }, [gradeId, grades, units, systemId]);

  const handleSave = async () => {
    if (!title.trim()) { setError(language === "ar" ? "عنوان الاختبار مطلوب" : "Quiz title is required"); return; }
    if (!gradeId) { setError(language === "ar" ? "يرجى اختيار صف" : "Please select a grade"); return; }
    if (!unitId) { setError(language === "ar" ? "يرجى اختيار وحدة" : "Please select a unit"); return; }

    // UUID columns (grade_id / unit_id / course_id) reject numeric strings and
    // empty strings, so normalize every id before building the payload.
    const gradeUuid = toUuidOrNull(gradeId);
    const unitUuid = toUuidOrNull(unitId);
    if (!gradeUuid) {
      setError(language === "ar" ? "معرّف الصف غير صالح" : "Invalid grade identifier");
      return;
    }
    if (!unitUuid) {
      setError(language === "ar" ? "معرّف الوحدة غير صالح" : "Invalid unit identifier");
      return;
    }
    if (saving) return;

    setError(null);
    setSaving(true);

    try {
      const durationSeconds = durationMinutes ? Math.round(parseFloat(durationMinutes) * 60) : null;
      const tabLimit = antiCheatTabLimit ? parseInt(antiCheatTabLimit) : null;
      const maxAttemptsVal = maxAttempts.trim() !== "" ? parseInt(maxAttempts) : null;
      const selectedUnit = units.find((unit) => getUnitUuid(unit) === unitUuid);
      const courseUuid = toUuidOrNull(selectedCourseId);
      const userUuid = toUuidOrNull(userId);

      const quizPayload: Record<string, any> = {
        title: title.trim(),
        description: description.trim() || null,
        image_url: imageUrl.trim() || null,
        // Never send a non-UUID value into a UUID column.
        user_id: userUuid,
        duration_seconds: durationSeconds,
        grade_id: gradeUuid,
        unit_id: unitUuid,
        system: systemId,
        max_attempts: maxAttemptsVal,
      };

      // Keep the denormalized columns in sync so unit/level filters on the
      // quiz dashboard keep working for quizzes created from this modal.
      if (selectedUnit) {
        quizPayload.secondary_level = selectedUnit.secondary_level;
        quizPayload.unit_name = selectedUnit.unit_name;
      }

      if (courseUuid) {
        quizPayload.course_id = courseUuid;
      }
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
      setError(err?.message || (language === "ar" ? "فشل إنشاء الاختبار" : "Failed to create quiz"));
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";
  const selectClass =
    "w-full bg-card text-slate-900 dark:text-foreground border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none cursor-pointer";
  const textareaClass =
    "w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl p-4 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl bg-card rounded-2xl border border-slate-100 dark:border-border shadow-2xl dark:shadow-none p-6 sm:p-8 text-slate-900 dark:text-foreground overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between gap-3 mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
              <Plus className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            </span>
            {language === "ar" ? "إنشاء اختبار جديد" : "Create New Quiz"}
          </h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg bg-muted text-muted-foreground hover:text-slate-900 dark:hover:text-foreground hover:bg-slate-200 dark:hover:bg-white/10 transition-all">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 text-sm">{error}</div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "عنوان الاختبار" : "Quiz Title"} <span className="text-red-500 dark:text-red-400">*</span></label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder={language === "ar" ? "مثال: اختبار قواعد الوحدة 1" : "e.g. Unit 1 Grammar Quiz"} />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "النظام الدراسي" : "Academic System"} <span className="text-red-500 dark:text-red-400">*</span></label>
            <select
              value={systemId}
              onChange={(e) => {
                setSystemId(e.target.value);
                setGradeId("");
                setUnitId("");
              }}
              className={selectClass}
            >
              {ACADEMIC_SYSTEMS.map((sys) => (
                <option key={sys.id} value={sys.id} className="bg-card text-slate-900 dark:text-foreground">
                  {sys.id === "general" ? (language === "ar" ? "الثانوية العامة" : "General Secondary") :
                   sys.id === "azhari" ? (language === "ar" ? "الثانوية الأزهرية" : "Azhari Secondary") :
                   sys.id === "baccalaureate" ? (language === "ar" ? "البكالوريا" : "Baccalaureate") :
                   (language === "ar" ? "الإعدادية" : "Preparatory")}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "الصف" : "Grade"} <span className="text-red-500 dark:text-red-400">*</span></label>
            <select value={gradeId} onChange={(e) => setGradeId(e.target.value)} className={selectClass}>
              <option value="" className="bg-card text-slate-900 dark:text-foreground">{language === "ar" ? "-- اختر الصف --" : "-- Select Grade --"}</option>
              {systemGrades.map((g) => (
                <option key={g.id} value={g.id} className="bg-card text-slate-900 dark:text-foreground">{g.name}</option>
              ))}
            </select>
            {systemGrades.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                {language === "ar"
                  ? "لا توجد صفوف مسجّلة لهذا النظام الدراسي."
                  : "No grades are configured for this academic system."}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "الوحدة" : "Unit"} <span className="text-red-500 dark:text-red-400">*</span></label>
            <select value={unitId} onChange={(e) => setUnitId(e.target.value)} disabled={!gradeId} className={`${selectClass} disabled:cursor-not-allowed disabled:bg-muted disabled:text-slate-400 dark:disabled:text-muted-foreground`}>
              <option value="" className="bg-card text-slate-900 dark:text-foreground">{language === "ar" ? "-- اختر الوحدة --" : "-- Select Unit --"}</option>
              {filteredUnits.map((u) => {
                const value = getUnitUuid(u) ?? "";
                return (
                  <option key={value || String(u.id)} value={value} className="bg-card text-slate-900 dark:text-foreground">
                    {u.unit_number ? `${u.unit_number}. ` : ""}{u.unit_name}
                  </option>
                );
              })}
            </select>
            {gradeId && filteredUnits.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                {language === "ar"
                  ? "لا توجد وحدات مسجّلة لهذا النظام والصف. أضف وحدة أولاً من إدارة الوحدات."
                  : "No units found for this system and grade. Add a unit first from Units Management."}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "الكورس (اختياري)" : "Course (optional)"}</label>
            <select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)} className={selectClass}>
              <option value="" className="bg-card text-slate-900 dark:text-foreground">{language === "ar" ? "-- لا يوجد كورس --" : "-- No Course --"}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id} className="bg-card text-slate-900 dark:text-foreground">{c.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "الوصف (اختياري)" : "Description (optional)"}</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className={`${textareaClass} resize-none`} placeholder={language === "ar" ? "وصف مختصر..." : "Brief description..."} />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "رابط صورة الغلاف (اختياري)" : "Cover Image URL (optional)"}</label>
            <input type="text" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className={inputClass} placeholder="https://example.com/quiz-cover.jpg" />
            <p className="text-[10px] text-muted-foreground mt-1">{language === "ar" ? "الصق رابط صورة خارجية. ستظهر هذه الصورة بجوار الاختبار. فارغ = بدون صورة." : "Paste an external image link. This image will show beside the quiz. Empty = no image."}</p>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">{language === "ar" ? "المدة (بالدقائق) — اختياري" : "Duration (minutes) — optional"}</label>
            <input type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} className={inputClass} placeholder={language === "ar" ? "مثال: 30" : "e.g. 30"} />
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-border space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground">{language === "ar" ? "مكافحة الغش والسلوك" : "Anti-Cheat & Behavior"}</span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={antiCheatDisableCopy} onChange={(e) => setAntiCheatDisableCopy(e.target.checked)} className="w-3.5 h-3.5 rounded text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-medium text-slate-700 dark:text-muted-foreground">{language === "ar" ? "تعطيل النسخ واللصق" : "Disable copy-pasting text"}</span>
            </label>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1">{language === "ar" ? "حد تبديل التبويب (فارغ = غير محدود)" : "Tab Switch Limit (empty = unlimited)"}</label>
              <input type="number" min={0} value={antiCheatTabLimit} onChange={(e) => setAntiCheatTabLimit(e.target.value)} className={inputClass} placeholder={language === "ar" ? "مثال: 3" : "e.g. 3"} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1">{language === "ar" ? "الحد الأقصى للمحاولات (فارغ = غير محدود)" : "Max Allowed Attempts (empty = unlimited)"}</label>
              <input type="number" min={1} value={maxAttempts} onChange={(e) => setMaxAttempts(e.target.value)} className={inputClass} placeholder={language === "ar" ? "مثال: 3" : "e.g. 3"} />
              <p className="text-[10px] text-muted-foreground mt-1">{language === "ar" ? "اتركه فارغاً للمحاولات غير المحدودة." : "Leave empty for unlimited attempts."}</p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} className="w-3.5 h-3.5 rounded text-amber-500 dark:text-amber-400" />
              <span className="text-xs font-medium text-slate-700 dark:text-muted-foreground">{language === "ar" ? "خلط ترتيب الأسئلة لكل طالب" : "Shuffle question order per student"}</span>
            </label>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-border space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground">{language === "ar" ? "إظهار النتائج" : "Results Visibility"}</span>
            <div className="flex gap-3">
              {(["immediate", "delayed", "manual"] as const).map((mode) => (
                <label key={mode} className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer border transition-all ${
                  resultsVisibilityMode === mode
                    ? "bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-400"
                    : "bg-slate-50 dark:bg-muted border-border text-muted-foreground hover:bg-muted"
                }`}>
                  <input type="radio" name="visibility" value={mode} checked={resultsVisibilityMode === mode} onChange={() => setResultsVisibilityMode(mode)} className="sr-only" />
                  {mode === "immediate" ? (language === "ar" ? "فوري" : "Immediate") : mode === "delayed" ? (language === "ar" ? "مؤجل" : "Delayed") : (language === "ar" ? "يدوي" : "Manual")}
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="bg-muted hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-muted-foreground font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer">
              {language === "ar" ? "إلغاء" : "Cancel"}
            </button>
            <button onClick={handleSave} disabled={saving} className="bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md dark:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
              {saving ? (
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {language === "ar" ? "إنشاء الاختبار" : "Create Quiz"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}