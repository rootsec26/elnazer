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
      unit_name: unitName,
      unit_number: unitNumber ? parseInt(unitNumber, 10) : null,
      description: description || null,
    };

    console.log("[AddUnitForm] Inserting unit:", JSON.stringify(payload, null, 2));

    const { data, error } = await supabase
      .from("units")
      .insert(payload)
      .single();

    setLoading(false);
    if (error) {
      console.error("[AddUnitForm] Error:", error.message);
      console.error("[AddUnitForm] Details:", error.details);
      console.error("[AddUnitForm] Hint:", error.hint);
      setError(error.message);
    } else {
      onSuccess(data);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50">
      <div className="bg-[#18181b] border border-neutral-800 rounded-2xl p-6 w-full max-w-md shadow-2xl shadow-black/50">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
              <Layers className="w-5 h-5 text-amber-500" />
            </div>
            <h2 className="text-xl font-bold text-white">Add New Unit</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Academic Level
            </label>
            <select
              value={secondaryLevel}
              onChange={(e) => setSecondaryLevel(e.target.value)}
              required
              className="w-full border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-xl px-4 py-3 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            >
              <option value="" className="bg-zinc-900 text-zinc-100">Select Level</option>
              {ACADEMIC_LEVELS.map((level) => (
                <option key={level} value={level} className="bg-zinc-900 text-zinc-100">
                  {level}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Unit Name
            </label>
            <input
              type="text"
              placeholder="e.g. Introduction to Grammar"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              required
              className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Unit Number
            </label>
            <input
              type="number"
              placeholder="e.g. 1"
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Description
            </label>
            <textarea
              placeholder="Optional description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-none"
            />
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-neutral-800 text-neutral-300 rounded-xl hover:bg-neutral-700 hover:text-white transition-all font-medium text-sm border border-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !unitName.trim()}
              className="flex-1 px-4 py-2.5 bg-amber-500 text-black font-semibold rounded-xl hover:bg-amber-600 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
