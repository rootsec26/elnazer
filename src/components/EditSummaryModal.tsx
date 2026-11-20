import { useState, useEffect } from "react";
import { X, Upload, Save, Sparkles } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import type { Summary, SummaryWithRatings } from "../types/database";
import { FileDropzone } from "./FileDropzone";
import { DEPARTMENTS } from "../constants/academic";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useLanguage } from "../contexts/LanguageContext";

interface EditSummaryModalProps {
  summary: Summary | SummaryWithRatings | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: string, updates: any) => Promise<void>;
}

export function EditSummaryModal({
  summary,
  isOpen,
  onClose,
  onSave,
}: EditSummaryModalProps) {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const { levelOptions } = useAcademicSystems();
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    content: "",
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attachmentType, setAttachmentType] = useState<"file" | "link">("file");
  const [driveLink, setDriveLink] = useState<string>("");

  useEffect(() => {
    if (summary && isOpen) {
      setFormData({
        title: summary.title,
        subject: summary.subject,
        year: summary.year,
        department: summary.department,
        content: summary.content,
      });
      setPdfFile(null);
      setAttachmentType("file");
      setDriveLink("");
      setError("");
    }
  }, [summary, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary || !user) return;

    setLoading(true);
    setError("");

    try {
      // Validate attachment data
      if (attachmentType === "link" && driveLink.trim()) {
        // Basic URL validation
        try {
          new URL(driveLink.trim());
        } catch {
          setError(
          language === "ar" ? "اكتب رابط صالح" : "Please enter a valid URL"
        );
          return;
        }
      } else if (attachmentType === "link" && !driveLink.trim()) {
        setError(
          language === "ar"
            ? "اكتب رابط Google Drive أو اختيار رفع ملف"
            : "Please enter a Google Drive link or choose to upload a file"
        );
        return;
      }

      let pdfUrl = summary.pdf_url;

      if (attachmentType === "file" && pdfFile) {
        // Upload new PDF to Supabase Storage
        const originalName = pdfFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const timestamp = Date.now();
        const filePath = `summaries/${timestamp}_${originalName}`;

        const { error: uploadError } = await supabase.storage
          .from("summaries-pdfs")
          .upload(filePath, pdfFile);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("summaries-pdfs").getPublicUrl(filePath);

        pdfUrl = publicUrl;
      } else if (attachmentType === "link") {
        // Use Google Drive link
        pdfUrl = driveLink.trim() || null;
      }

      await onSave(summary.id, {
        title: formData.title,
        subject: formData.subject,
        year: formData.year,
        department: formData.department,
        content: formData.content,
        pdf_url: pdfUrl,
      });

      onClose();
    } catch (err) {
      console.error("Error updating summary:", err);
      setError(
        language === "ar"
          ? "حصلت مشكلة أثناء تحديث الملخص. جرّب مرة أخرى."
          : "An error occurred while updating the summary. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !summary) return null;

  return (
    <div className="fixed inset-0 modal-luxury-backdrop flex items-center justify-center p-4 z-50">
      <div className="glass-premium rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.6)] max-w-3xl w-full max-h-[90vh] overflow-y-auto border-gold/[0.08]">
        <div className="flex items-center justify-between p-6 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-gold" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {language === "ar" ? "تعديل الملخص" : "Edit Summary"}
              </h2>
              <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5">
                {language === "ar"
                  ? "تحديث معلومات الملخص"
                  : "Update summary information"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-500 dark:text-muted-foreground hover:text-gold rounded-lg hover:bg-white/5 dark:hover:bg-white/[0.06] transition-all duration-300"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 dark:text-red-300 rounded-xl p-4 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
              {language === "ar" ? "عنوان الملخص " : "Summary Title "}
              <span className="text-red-400 dark:text-red-300">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                {language === "ar" ? "القسم " : "Department "}
                <span className="text-red-400 dark:text-red-300">*</span>
              </label>
              <select
                required
                value={formData.department}
                onChange={(e) =>
                  setFormData({ ...formData, department: e.target.value })
                }
                className="gold-select w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "اختار القسم" : "Select Department"}
                </option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
                {language === "ar" ? "المستوى الأكاديمي " : "Academic Level "}
                <span className="text-red-400 dark:text-red-300">*</span>
              </label>
              <select
                required
                value={formData.year}
                onChange={(e) =>
                  setFormData({ ...formData, year: e.target.value })
                }
                className="gold-select w-full px-4 py-2.5 rounded-lg text-sm"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "اختار المستوى" : "Select Level"}
                </option>
                {levelOptions.map((level) => (
                  <option key={level.value} value={level.value} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                    {language === "ar" ? level.ar : level.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
              {language === "ar" ? "اسم المادة " : "Subject Name "}
              <span className="text-red-400 dark:text-red-300">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.subject}
              onChange={(e) =>
                setFormData({ ...formData, subject: e.target.value })
              }
              className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
              {language === "ar" ? "محتوى الملخص " : "Summary Content "}
              <span className="text-red-400 dark:text-red-300">*</span>
            </label>
            <textarea
              required
              value={formData.content}
              onChange={(e) =>
                setFormData({ ...formData, content: e.target.value })
              }
              rows={10}
              className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 dark:text-slate-200 mb-2">
              {language === "ar"
                ? "تحديث المرفقات (اختياري)"
                : "Update Attachments (Optional)"}
            </label>

            {/* Attachment type - Luxury toggle */}
            <div className="tab-toggle-luxury mb-4 inline-flex">
              <button
                type="button"
                onClick={() => setAttachmentType("file")}
                className={`px-4 py-2 text-sm font-medium ${
                  attachmentType === "file" ? "tab-active" : "text-gray-400 dark:text-muted-foreground"
                }`}
              >
                {language === "ar" ? "رفع ملف PDF" : "Upload PDF file"}
              </button>
              <button
                type="button"
                onClick={() => setAttachmentType("link")}
                className={`px-4 py-2 text-sm font-medium ${
                  attachmentType === "link" ? "tab-active" : "text-gray-400 dark:text-muted-foreground"
                }`}
              >
                {language === "ar" ? "رابط Google Drive" : "Google Drive link"}
              </button>
            </div>

            {/* File upload */}
            {attachmentType === "file" && (
              <div>
                <p className="text-xs text-gray-500 dark:text-muted-foreground mb-2">
                  {language === "ar" ? "تحديث ملف PDF" : "Update PDF file"}
                </p>
                <FileDropzone
                  onFileSelect={(files) => {
                    if (files.length > 0) {
                      const file = files[0];
                      if (file && file.type === "application/pdf") {
                        setPdfFile(file);
                        setError("");
                      } else {
                        setError(
                          language === "ar"
                            ? "اختار ملف PDF بس"
                            : "Please select a PDF file only"
                        );
                        setPdfFile(null);
                      }
                    }
                  }}
                  accept=".pdf"
                  className="w-full h-32"
                >
                  <div className="flex flex-col items-center justify-center w-full h-full border-2 border-white/[0.06] border-dashed rounded-xl bg-card/[0.02] hover:bg-card/[0.04] hover:border-gold/30 transition-all duration-300 cursor-pointer">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <Upload className="w-8 h-8 text-gray-500 dark:text-muted-foreground mb-2" />
                      {pdfFile ? (
                        <p className="text-sm text-gold">
                          {pdfFile.name}
                        </p>
                      ) : (
                        <>
                          <p className="mb-2 text-sm text-gray-400 dark:text-muted-foreground">
                            <span className="font-semibold">
                              {language === "ar" ? "انقر لتحديث PDF" : "Click to update PDF"}
                            </span>
                          </p>
                          <p className="text-xs text-gray-500 dark:text-muted-foreground">
                            {language === "ar" ? "PDF بس (حتى 10 ميجابايت)" : "PDF only (up to 10MB)"}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </FileDropzone>
              </div>
            )}

            {/* Google Drive link */}
            {attachmentType === "link" && (
              <div>
                <p className="text-xs text-gray-500 dark:text-muted-foreground mb-2">
                  {language === "ar" ? "رابط Google Drive" : "Google Drive link"}
                </p>
                <input
                  type="url"
                  value={driveLink}
                  onChange={(e) => setDriveLink(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="gold-input w-full px-4 py-2.5 rounded-lg text-sm"
                />
                <p className="text-xs text-gray-500 dark:text-muted-foreground mt-1.5">
                  {language === "ar"
                    ? "تأكد من أن الرابط متاح للكل (عام)"
                    : "Make sure the link is accessible to everyone (public)"}
                </p>
              </div>
            )}
          </div>

          <div className="divider-gold pt-2" />

          <div className="flex gap-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-lg border border-white/[0.08] text-gray-400 dark:text-muted-foreground hover:text-white hover:border-white/20 transition-all duration-300 text-sm font-medium"
            >
              {language === "ar" ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 flex items-center justify-center gap-2 btn-gold-primary px-4 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-obsidian/30 border-t-obsidian"></div>
                  <span>{language === "ar" ? "بنحفظ..." : "Saving..."}</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{language === "ar" ? "حفظ التغييرات" : "Save Changes"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
