import { useState } from "react";
import { supabase } from "../lib/supabase";
import { X, FileText, Loader2 } from "lucide-react";

interface AddFileFormProps {
  unitId: number;
  courseId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddFileForm({ unitId, courseId, onClose, onSuccess }: AddFileFormProps) {
  const [title, setTitle] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      if (courseId) {
        // Course mode: insert into course_files
        const { error } = await supabase
          .from("course_files")
          .insert({ course_id: courseId, title, file_url: fileUrl, file_type: "pdf", file_size: 0 });
        if (error) {
          console.error("Database error inserting course file:", error);
          setError(error.message);
        } else {
          onSuccess();
          onClose();
        }
      } else {
        // Unit mode: insert into content_items
        const { error } = await supabase
          .from("content_items")
          .insert({ unit_id: unitId, type: "file", title, url: fileUrl });
        if (error) {
          console.error("Database error inserting file:", error);
          setError(error.message);
        } else {
          onSuccess();
          onClose();
        }
      }
    } catch (err: any) {
      console.error("Unexpected exception in handleSubmit:", err);
      setError(err?.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50">
      <div className="bg-[#18181b] border border-neutral-800 rounded-2xl p-6 w-full max-w-md shadow-2xl shadow-black/50">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <FileText className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-xl font-bold text-white">Add File</h2>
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
            <label className="block text-sm font-medium text-neutral-300 mb-1.5">
              Title
            </label>
            <input
              type="text"
              placeholder="e.g. Chapter 1 Worksheet"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 mb-1.5">
              File URL
            </label>
            <input
              type="url"
              placeholder="https://example.com/file.pdf"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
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
              disabled={loading || !title.trim() || !fileUrl.trim()}
              className="flex-1 px-4 py-2.5 bg-amber-500 text-black font-semibold rounded-xl hover:bg-amber-600 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save File"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
