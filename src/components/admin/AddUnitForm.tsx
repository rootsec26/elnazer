import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { X, Layers, Loader2 } from "lucide-react";

const ACADEMIC_LEVELS = [
  "1st Secondary",
  "2nd Secondary",
  "3rd Secondary",
];

interface AddUnitFormProps {
  levelId: number;
  onClose: () => void;
  onSuccess: (newUnit: any) => void;
}

export default function AddUnitForm({ levelId, onClose, onSuccess }: AddUnitFormProps) {
  const [unitName, setUnitName] = useState("");
  const [unitNumber, setUnitNumber] = useState("");
  const [description, setDescription] = useState("");
  const [secondaryLevel, setSecondaryLevel] = useState(ACADEMIC_LEVELS[levelId - 1] || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!secondaryLevel) {
      setError("Please select an academic level");
      setLoading(false);
      return;
    }

    const payload = {
      secondary_level: secondaryLevel,
      title: unitName.trim(),
      unit_name: unitName,
      unit_number: unitNumber ? parseInt(unitNumber, 10) : null,
      description: description || null,
    };

    const { data, error } = await supabase
      .from("units")
      .insert(payload)
      .single();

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-2xl p-6 sm:p-8 max-w-2xl w-full text-slate-900 overflow-y-auto max-h-[90vh]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center">
              <Layers className="w-5 h-5 text-amber-500" />
            </span>
            Add New Unit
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
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Academic Level
            </label>
            <select
              value={secondaryLevel}
              onChange={(e) => setSecondaryLevel(e.target.value)}
              required
              className={selectClass}
            >
              <option value="" className="bg-white text-slate-900">Select Level</option>
              {ACADEMIC_LEVELS.map((level) => (
                <option key={level} value={level} className="bg-white text-slate-900">
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Unit Name
            </label>
            <input
              type="text"
              placeholder="e.g. Introduction to Grammar"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Unit Number
            </label>
            <input
              type="number"
              placeholder="e.g. 1"
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Description
            </label>
            <textarea
              placeholder="Optional description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className={`${textareaClass} resize-none`}
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !unitName.trim()}
              className="flex-1 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save Unit"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}