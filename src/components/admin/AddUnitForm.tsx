import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { X, Layers, Loader2 } from "lucide-react";
import { getGradeLabels, getContentLevel, resolveContentLevel, SystemId, GradeId, getSystemDef } from "../../constants/systems";
import { useAcademicSystems } from "../../hooks/useAcademicSystems";
import { useLanguage } from "../../contexts/LanguageContext";
import { ImagePicker } from "../ImagePicker";

interface AddUnitFormProps {
  levelId: number;
  onClose: () => void;
  onSuccess: (newUnit: any) => void;
  defaultSystem?: SystemId;
  defaultGrade?: GradeId;
  editingUnit?: any | null;
}

export default function AddUnitForm({ levelId, onClose, onSuccess, defaultSystem, defaultGrade, editingUnit }: AddUnitFormProps) {
  const { language } = useLanguage();
  const isRtl = language === "ar";
  const [unitName, setUnitName] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [systemId, setSystemId] = useState<SystemId>(defaultSystem || "general");
  const [selectedGrade, setSelectedGrade] = useState<GradeId>(defaultGrade || "1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { systems } = useAcademicSystems();

  // Compute available grades based on selected system (core systems keep
  // their grade lists; dynamic stages expose a single implicit grade).
  const system = getSystemDef(systemId);
  const availableGrades = system ? system.grades : ["1", "2", "3"];

  // Keep the selected grade valid when the system changes.
  useEffect(() => {
    if (system && !system.grades.includes(selectedGrade)) {
      setSelectedGrade(system.defaultGrade as GradeId);
    }
  }, [systemId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Prefill the form when editing an existing unit.
  useEffect(() => {
    if (!editingUnit) return;
    setUnitName(editingUnit.unit_name || editingUnit.title || "");
    setUnitNumber(editingUnit.unit_number?.toString() || "");
    setDescription(editingUnit.description || "");
    setCoverImage(editingUnit.image_url || "");
    const resolved = resolveContentLevel(editingUnit.secondary_level);
    if (resolved) {
      setSystemId(resolved.systemId as SystemId);
      setSelectedGrade(resolved.gradeId as GradeId);
    } else if (editingUnit.system) {
      setSystemId(editingUnit.system as SystemId);
    }
  }, [editingUnit]);

  // Build grade options with localized labels
  const gradeOptions = availableGrades.map((grade) => {
    const labels = getGradeLabels(grade, systemId, language === "ar" ? "ar" : "en");
    return { value: grade, label: labels.title };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!selectedGrade) {
      setError("Please select a grade level");
      setLoading(false);
      return;
    }

    // Always persist the canonical content-level label (English) so units are
    // found by every system/grade filter regardless of the current UI language.
    const academicLevel = getContentLevel(systemId, selectedGrade);
    if (!academicLevel) {
      setError("Please select a valid grade level");
      setLoading(false);
      return;
    }

    const payload = {
      secondary_level: academicLevel,
      title: unitName.trim(),
      unit_name: unitName.trim(),
      unit_number: unitNumber ? parseInt(unitNumber, 10) : null,
      description: description || null,
      image_url: coverImage.trim() || null,
      system: systemId,
    };

    const { data, error } = editingUnit
      ? await supabase
          .from("units")
          .update(payload)
          .eq("id", editingUnit.id)
          .select()
          .single()
      : await supabase.from("units").insert(payload).select().single();

    setLoading(false);
    if (error) {
      console.error("[AddUnitForm] Error:", error.code);
      setError("Failed to save unit. Please try again.");
    } else {
      onSuccess(data);
      onClose();
    }
  };

  const inputClass =
    "w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";
  const selectClass =
    "w-full bg-white text-slate-900 border border-slate-300 rounded-xl px-4 py-3 text-sm font-medium focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none cursor-pointer";
  const textareaClass =
    "w-full bg-slate-50 border border-slate-300 rounded-xl p-4 text-sm font-medium text-slate-900 placeholder-slate-400 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 rtl:direction-rtl">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-6 sm:p-8 max-w-2xl w-full text-slate-900 overflow-y-auto max-h-[90vh] rtl:direction-rtl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Layers className="w-5 h-5 text-amber-500" />
            </span>
            {isRtl ? (editingUnit ? "تعديل وحدة" : "إضافة وحدة جديدة") : (editingUnit ? "Edit Unit" : "Add New Unit")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 rtl:text-right">
              {isRtl ? "الصف الدراسي" : "Academic Level"}
            </label>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value as GradeId)}
              required
              className={selectClass}
            >
              <option value="" className="bg-white text-slate-900">Select Level</option>
              {gradeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 rtl:text-right">
              {isRtl ? "اسم الوحدة" : "Unit Name"}
            </label>
            <input
              type="text"
              placeholder={isRtl ? "مثال: وحدة 1 - Fresh Start" : "e.g. Introduction to Grammar"}
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 rtl:text-right">
              {isRtl ? "رقم الوحدة" : "Unit Number"}
            </label>
            <input
              type="number"
              placeholder={isRtl ? "مثال: 1" : "e.g. 1"}
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 rtl:text-right">
              {isRtl ? "وصف الوحدة (اختياري)" : "Description (Optional)"}
            </label>
            <textarea
              placeholder={isRtl ? "وصف اختياري" : "Optional description"}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={`${textareaClass} resize-none`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 rtl:text-right">
              {isRtl ? "صورة الغلاف (اختياري)" : "Cover Image (Optional)"}
            </label>
            <ImagePicker value={coverImage} onChange={setCoverImage} folder="masarx-unit-covers" aspectClassName="aspect-[16/9]" />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 rtl:text-right">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2 rtl:flex-row-reverse">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer rtl:float-right"
            >
              {isRtl ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={loading || !unitName.trim()}
              className="flex-1 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer rtl:float-right"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isRtl ? "حفظ..." : "Saving..."}
                </>
              ) : (
                isRtl ? (editingUnit ? "حفظ التعديلات" : "حفظ الوحدة") : (editingUnit ? "Save Changes" : "Save Unit")
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}