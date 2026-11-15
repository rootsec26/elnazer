import { useState } from "react";
import { supabase } from "../lib/supabase";
import { X, Video, Loader2 } from "lucide-react";
import { getYouTubeEmbedUrl } from "../utils/youtube";
import { ACADEMIC_SYSTEMS } from "../constants/systems";
import { useLanguage } from "../contexts/LanguageContext";

interface AddVideoFormProps {
  unitId: number;
  courseId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddVideoForm({ unitId, courseId, onClose, onSuccess }: AddVideoFormProps) {
  const { language } = useLanguage();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [systemId, setSystemId] = useState("general");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      // Convert YouTube URL to embed format before saving
      const processedUrl = getYouTubeEmbedUrl(url);
      
      if (courseId) {
        // Course mode: insert into course_videos
        const { error } = await supabase
          .from("course_videos")
          .insert({ course_id: courseId, title, video_url: processedUrl, image_url: imageUrl.trim() || null, system: systemId });
        if (error) {
          console.error("Database error inserting course video:", error);
          setError("Failed to save video. Please try again.");
        } else {
          onSuccess();
          onClose();
        }
      } else {
        // Unit mode: insert into content_items
        const { error } = await supabase
          .from("content_items")
          .insert({ unit_id: unitId, type: "video", title, url: processedUrl, image_url: imageUrl.trim() || null, system: systemId });
        if (error) {
          console.error("Database error inserting video:", error);
          setError("Failed to save video. Please try again.");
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
      <div className="bg-[#18181b] border border-neutral-800 rounded-2xl p-6 w-full max-w-md shadow-2xl dark:shadow-none shadow-black/50">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Video className="w-5 h-5 text-blue-400 dark:text-blue-300" />
            </div>
            <h2 className="text-xl font-bold text-white">Add Video</h2>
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
          <div>
            <label className="block text-sm font-medium text-neutral-300 dark:text-slate-200 mb-1.5">
              Title
            </label>
            <input
              type="text"
              placeholder="e.g. Introduction Video"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 dark:text-slate-200 mb-1.5">
              Academic System
            </label>
            <select
              value={systemId}
              onChange={(e) => setSystemId(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-transparent transition-all"
            >
              {ACADEMIC_SYSTEMS.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.id === "general" ? "General Secondary" :
                   sys.id === "azhari" ? "Azhari Secondary" :
                   sys.id === "baccalaureate" ? "Baccalaureate" :
                   "Preparatory"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 dark:text-slate-200 mb-1.5">
              Video URL
            </label>
            <input
              type="url"
              placeholder="https://youtube.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-300 dark:text-slate-200 mb-1.5">
              Cover Image URL (optional)
            </label>
            <input
              type="text"
              placeholder="https://example.com/video-thumbnail.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-4 py-3 text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-transparent transition-all"
            />
            <p className="text-[10px] text-neutral-400 dark:text-muted-foreground mt-1">Paste an external image link. Empty = no image.</p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
              <p className="text-red-400 dark:text-red-300 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-neutral-800 text-neutral-300 dark:text-slate-200 rounded-xl hover:bg-neutral-700 hover:text-white transition-all font-medium text-sm border border-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !title.trim() || !url.trim()}
              className="flex-1 px-4 py-2.5 bg-amber-500 text-black font-semibold rounded-xl hover:bg-amber-600 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save Video"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
