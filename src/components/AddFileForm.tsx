import { useState } from "react";
import { supabase } from "../lib/supabase";
import { X, FileText, Loader2 } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface AddFileFormProps {
  unitId: number;
  courseId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddFileForm({ unitId, courseId, onClose, onSuccess }: AddFileFormProps) {
  const { language, t, dir } = useLanguage();
  const [title, setTitle] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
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
          .insert({ course_id: courseId, title, file_url: fileUrl, file_type: "pdf", file_size: 0, image_url: imageUrl.trim() || null });
        if (error) {
          console.error("Database error inserting course file:", error);
          setError(
          language === "ar"
            ? "تعذر حفظ الملف. يرجى المحاولة مرة أخرى."
            : "Failed to save file. Please try again."
        );
        } else {
          onSuccess();
          onClose();
        }
      } else {
        // Unit mode: insert into content_items
        const { error } = await supabase
          .from("content_items")
          .insert({ unit_id: unitId, type: "file", title, url: fileUrl, image_url: imageUrl.trim() || null });
        if (error) {
          console.error("Database error inserting file:", error);
          setError(
          language === "ar"
            ? "تعذر حفظ الملف. يرجى المحاولة مرة أخرى."
            : "Failed to save file. Please try again."
        );
        } else {
          onSuccess();
          onClose();
        }
      }
    } catch (err: any) {
      console.error("Unexpected exception in handleSubmit:", err);
      setError(err?.message || (language === "ar" ? "حدث خطأ غير متوقع." : "An unexpected error occurred."));
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full bg-slate-50 dark:bg-muted border border-slate-300 dark:border-white/15 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-foreground placeholder-slate-400 dark:placeholder-slate-500 focus:bg-card focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all outline-none";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-card rounded-2xl border border-slate-100 dark:border-border shadow-2xl dark:shadow-none p-6 sm:p-8 max-w-2xl w-full text-slate-900 dark:text-foreground overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-amber-500 dark:text-amber-400" />
            </span>
            {language === "ar" ? "إضافة ملف" : "Add File"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-muted hover:bg-slate-200 dark:hover:bg-white/10 text-muted-foreground hover:text-slate-900 dark:hover:text-foreground transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              {language === "ar" ? "العنوان" : "Title"}
            </label>
            <input
              type="text"
              placeholder={language === "ar" ? "مثال: ورقة عمل الفصل الأول" : "e.g. Chapter 1 Worksheet"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              {language === "ar" ? "رابط الملف" : "File URL"}
            </label>
            <input
              type="url"
              placeholder="https://example.com/file.pdf"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-muted-foreground mb-1.5">
              {language === "ar" ? "رابط صورة الغلاف (اختياري)" : "Cover Image URL (optional)"}
            </label>
            <input
              type="text"
              placeholder="https://example.com/file-cover.jpg"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className={inputClass}
            />
            <p className="text-[10px] text-muted-foreground mt-1">
            {language === "ar"
              ? "الصق رابط صورة خارجي. تركه فارغاً = بدون صورة."
              : "Paste an external image link. Empty = no image."}
          </p>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-xl px-4 py-3">
              <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-muted hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-muted-foreground font-semibold text-sm px-5 py-3 rounded-xl transition-all cursor-pointer"
            >
              {language === "ar" ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={loading || !title.trim() || !fileUrl.trim()}
              className="flex-1 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-bold text-sm px-5 py-3 rounded-xl shadow-md dark:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {language === "ar" ? "جاري الحفظ..." : "Saving…"}
                </>
              ) : (
                <>{language === "ar" ? "حفظ الملف" : "Save File"}</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}