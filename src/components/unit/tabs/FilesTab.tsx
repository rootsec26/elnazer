import { useState, useRef } from "react";
import { FileText, Trash2, Plus, Upload, Link as LinkIcon, X, BookOpen, Lock } from "lucide-react";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { toast } from "react-hot-toast";
import { uploadFileToCloudinary } from "../../../utils/cloudinary";

interface CourseFile {
  id: string;
  unit_id?: string;
  title: string;
  description: string | null;
  file_url: string;
  file_type: string;
  file_size: number | null;
  image_url?: string | null;
  order_index: number;
  secondary_level?: string | null;
  unit_name?: string | null;
  created_at: string;
}

interface CourseSummary {
  id: string;
  course_id?: string;
  title: string;
  content: string;
  order_index: number;
  secondary_level?: string | null;
  unit_name?: string | null;
  created_at: string;
}

interface FilesTabProps {
  unitId: string;
  levelName: string;
  files: CourseFile[];
  summaries: CourseSummary[];
  onFileAdded: () => void;
  onFileDeleted: () => void;
  contentAccessStatus: Record<string, { requiresCode: boolean }>;
  verifiedCodes: Set<string>;
  onProtectedAccess: (type: 'file' | 'summary', contentId: string, contentTitle: string, contentUrl?: string, onSuccess?: () => void) => void;
  onSummaryClick: (summaryId: string) => void;
  // Optional props for course selection (used when adding content to courses)
  showCourseSelection?: boolean;
  courses?: { id: string; title: string }[];
  defaultContentTarget?: "unit" | "course";
  courseId?: string;
}

export default function FilesTab({
  unitId,
  levelName,
  files,
  summaries,
  onFileAdded,
  onFileDeleted,
  contentAccessStatus,
  verifiedCodes,
  onProtectedAccess,
  onSummaryClick,
  showCourseSelection = false,
  courses = [],
  defaultContentTarget = "unit",
  courseId = ""
}: FilesTabProps) {
  const { user, isAdmin, adminRole } = useAuth();
  const { language, t, dir } = useLanguage();
  const isSuperAdmin = adminRole === "super_admin";
  const [showAddModal, setShowAddModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileUploadMode, setFileUploadMode] = useState<"upload" | "url">("upload");
  const [uploadedFileName, setUploadedFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileUrlRef = useRef("");

  const [newFile, setNewFile] = useState({
    title: "",
    description: "",
    file_url: "",
    image_url: "",
    file_type: "pdf"
  });

  // Course selection state
  const [contentTarget, setContentTarget] = useState<"unit" | "course">(defaultContentTarget);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error(language === "ar" ? "حجم الملف لازم يكون أقل من 10 ميجابايت" : "File size must be less than 10MB");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const fileUrl = await uploadFileToCloudinary(file, (progress) => {
        setUploadProgress(progress);
      });

      fileUrlRef.current = fileUrl;
      setNewFile((prev) => ({ ...prev, file_url: fileUrl }));
      setUploadedFileName(file.name);
      toast.success(language === "ar" ? "تم رفع الملف بنجاح!" : "File uploaded successfully!");
    } catch (error: any) {
      console.error("Error uploading file:", error);
      toast.error(language === "ar" ? `معرفناش نرفع الملف: ${error?.message || "غلط مش معروف"}` : `Failed to upload file: ${error?.message || "Unknown error"}`);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    const resolvedFileUrl = fileUrlRef.current || newFile.file_url;

    if (!resolvedFileUrl || !resolvedFileUrl.trim()) {
      toast.error(language === "ar" ? "ارفع ملف أو إدخال رابط" : "Please upload a file or provide a URL");
      return;
    }

    try {
      const payload = {
        ...newFile,
        file_url: resolvedFileUrl,
        secondary_level: contentTarget === "unit" ? levelName : null,
        unit_name: contentTarget === "unit" ? unitId : null,
        course_id: contentTarget === "course" ? (courseId || selectedCourseId || null) : null,
        order_index: files.length,
      };

      const { error } = await supabase.from("course_files").insert([payload]);

      if (error) throw error;

      toast.success(language === "ar" ? "اتضاف الملف بنجاح" : "File added successfully");
      setShowAddModal(false);
      setNewFile({ title: "", description: "", file_url: "", image_url: "", file_type: "pdf" });
      setFileUploadMode("url");
      setUploadedFileName("");
      setContentTarget(defaultContentTarget);
      setSelectedCourseId("");
      onFileAdded();
    } catch (error) {
      console.error("Error adding file:", error);
      toast.error(language === "ar" ? "معرفناش نضيف الملف" : "Failed to add file");
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(language === "ar" ? "متأكد إنك عايز تمسح الملف ده؟" : "Are you sure you want to delete this file?")) return;

    try {
      const { error } = await supabase.from("course_files").delete().eq("id", fileId);
      if (error) throw error;

      toast.success(language === "ar" ? "اتمسح الملف بنجاح" : "File deleted successfully");
      onFileDeleted();
    } catch (error) {
      console.error("Error deleting file:", error);
      toast.error(language === "ar" ? "معرفناش نمسح الملف" : "Failed to delete file");
    }
  };

  const handleFileClick = (file: CourseFile) => {
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    onProtectedAccess('file', file.id, file.title, file.file_url, () => {
      window.open(file.file_url, '_blank', 'noopener,noreferrer');
    });
  };

  const handleSummaryClick = (summary: CourseSummary) => {
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    onProtectedAccess('summary', summary.id, summary.title, undefined, () => {
      onSummaryClick(summary.id);
    });
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return language === "ar" ? "حجم مش معروف" : "Unknown size";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      {/* Add File Button - Super Admin Only */}
      {isSuperAdmin && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            {language === "ar" ? "ضيف ملف" : "Add File"}
          </button>
        </div>
      )}

      {summaries.length === 0 && files.length === 0 ? (
        <div className="modern-card p-12 text-center">
          <BookOpen className="w-16 h-16 text-slate-300 dark:text-slate-200 dark:text-slate-700 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground dark:text-white mb-2">
            {language === "ar" ? "مفيش ملفات متاحة" : "No Files Available"}
          </h3>
          <p className="text-slate-600 dark:text-muted-foreground dark:text-slate-400">
            {language === "ar" ? "الملفات والملاحظات لالوحدة دي قيد الإعداد." : "Files and notes for this unit are being prepared."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Summaries as Files */}
          {summaries.map((summary) => {
            const summaryCacheKey = `summary-${summary.id}`;
            const requiresCode = contentAccessStatus[summaryCacheKey]?.requiresCode && !verifiedCodes.has(summaryCacheKey);
            return (
              <div
                key={summary.id}
                onClick={() => handleSummaryClick(summary)}
                className="modern-card p-5 group hover:border-brand-blue/50 transition-all duration-300 relative cursor-pointer"
              >
                {requiresCode && (
                  <div className="absolute top-3 left-3">
                    <span className="bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {language === "ar" ? "يتطلب كود" : "Requires Code"}
                    </span>
                  </div>
                )}
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-blue-500/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-900 dark:text-foreground dark:text-white mb-1 group-hover:text-brand-blue transition-colors">
                      {summary.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 line-clamp-2">
                      {summary.content.substring(0, 100)}...
                    </p>
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="px-2 py-1 bg-muted dark:bg-slate-800 rounded">{language === "ar" ? "ملاحظة" : "Note"}</span>
                      <span>•</span>
                      <span>{new Date(summary.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Files */}
          {files.map((file) => (
            <div
              key={file.id}
              className="modern-card p-5 group hover:border-brand-blue/50 transition-all duration-300 relative"
            >
              {/* Delete Button - Super Admin Only */}
              {isSuperAdmin && (
                <button
                  onClick={() => handleDeleteFile(file.id)}
                  className="absolute top-3 right-3 p-2 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:bg-red-900/20 rounded-lg transition-colors z-10"
                  title={language === "ar" ? "حذف الملف" : "Delete file"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              {contentAccessStatus[`file-${file.id}`]?.requiresCode && !verifiedCodes.has(`file-${file.id}`) && (
                <div className="absolute top-3 left-3">
                  <span className="bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    {language === "ar" ? "يتطلب كود" : "Requires Code"}
                  </span>
                </div>
              )}
              <button
                onClick={() => handleFileClick(file)}
                className="block w-full text-right"
              >
                <div className="flex items-start gap-4 flex-row-reverse">
                  <div className="w-12 h-12 bg-green-500/10 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {file.image_url ? (
                      <img src={file.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                    ) : (
                      <FileText className="w-6 h-6 text-green-600 dark:text-green-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 pr-8">
                    <h3 className="font-semibold text-slate-900 dark:text-foreground dark:text-white mb-1 group-hover:text-brand-blue transition-colors">
                      {file.title}
                    </h3>
                    {file.description && (
                      <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 line-clamp-2">
                        {file.description}
                      </p>
                    )}
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="px-2 py-1 bg-muted dark:bg-slate-800 rounded uppercase">
                        {file.file_type}
                      </span>
                      <span>•</span>
                      <span>{formatFileSize(file.file_size)}</span>
                      <span>•</span>
                      <span>{new Date(file.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add File Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-brand-navy/80 flex items-center justify-center z-50 p-4">
          <div className="bg-card dark:bg-slate-900 rounded-xl max-w-md w-full p-6 shadow-2xl border border-border dark:border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground dark:text-white">{language === "ar" ? "ضيف ملف جديد" : "Add New File"}</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setFileUploadMode("url");
                  setUploadedFileName("");
                }}
                className="p-2 hover:bg-muted dark:hover:bg-slate-800 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddFile} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "العنوان *" : "Title *"}</label>
                <input
                  type="text"
                  required
                  value={newFile.title}
                  onChange={(e) => setNewFile({ ...newFile, title: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
                  placeholder={language === "ar" ? "مثال، ملاحظات الوحدة 1" : "e.g., Unit 1 Notes"}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">{language === "ar" ? "الوصف" : "Description"}</label>
                <textarea
                  value={newFile.description}
                  onChange={(e) => setNewFile({ ...newFile, description: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
                  rows={2}
                  placeholder={language === "ar" ? "وصف مختصر..." : "Brief description..."}
                />
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200">{language === "ar" ? "مصدر الملف" : "File Source"}</label>
                <div className="inline-flex h-10 items-center justify-center rounded-lg bg-muted/50 dark:bg-slate-800/50 p-1 border border-border/60 dark:border-slate-700/60 w-full">
                  <button
                    type="button"
                    onClick={() => setFileUploadMode("upload")}
                    className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all flex-1 ${
                      fileUploadMode === "upload"
                        ? "bg-gold/15 text-gold border border-gold/30 shadow-lg shadow-gold/10"
                        : "text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 hover:bg-muted/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {language === "ar" ? "الرفع من الجهاز" : "Upload from Device"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFileUploadMode("url")}
                    className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all flex-1 ${
                      fileUploadMode === "url"
                        ? "bg-gold/15 text-gold border border-gold/30 shadow-lg shadow-gold/10"
                        : "text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 hover:bg-muted/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <LinkIcon className="w-4 h-4 mr-2" />
                    {language === "ar" ? "رابط ملف خارجي" : "External File URL"}
                  </button>
                </div>

                {fileUploadMode === "upload" && (
                  <div className="space-y-2">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      className="hidden"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.gif,.webp"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-6 border-2 border-dashed border-slate-300 dark:border-white/15 dark:border-slate-600 rounded-lg text-sm font-medium text-muted-foreground dark:text-slate-400 hover:border-gold/50 hover:text-gold dark:hover:border-gold/50 dark:hover:text-gold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Upload className="w-5 h-5" />
                      {language === "ar" ? "اختار ملفاً من الجهاز (بحد أقصى 10 ميجابايت)" : "Choose File from Device (Max 10MB)"}
                    </button>
                    {isUploading && (
                      <div>
                        <div className="w-full bg-slate-200 dark:bg-white/10 dark:bg-slate-700 rounded-full h-2.5 mb-1">
                          <div
                            className="bg-gold h-2.5 rounded-full transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="text-xs text-gold font-medium text-right">{uploadProgress}%</p>
                      </div>
                    )}
                    {uploadedFileName && !isUploading && (
                      <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 dark:border-emerald-800 rounded-lg">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-sm text-emerald-600 dark:text-emerald-400 dark:text-emerald-400 font-medium truncate flex-1">{uploadedFileName}</span>
                        <span className="text-xs text-emerald-500/70 dark:text-emerald-400/70 dark:text-emerald-500/70">{language === "ar" ? "اترفع" : "Uploaded"}</span>
                      </div>
                    )}
                  </div>
                )}

                {fileUploadMode === "url" && (
                  <div>
                    <input
                      type="url"
                      required={fileUploadMode === "url"}
                      value={newFile.file_url}
                      onChange={(e) => setNewFile({ ...newFile, file_url: e.target.value })}
                      className="gold-input w-full px-3 py-2 rounded-lg bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
                      placeholder="https://..."
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">File Type</label>
                <select
                  value={newFile.file_type}
                  onChange={(e) => setNewFile({ ...newFile, file_type: e.target.value })}
                  className="gold-select w-full px-3 py-2 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="pdf" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">PDF</option>
                  <option value="doc" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Word</option>
                  <option value="ppt" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">PowerPoint</option>
                  <option value="xls" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Excel</option>
                  <option value="image" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Image</option>
                  <option value="other" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">Cover Image URL (optional)</label>
                <input
                  type="text"
                  value={newFile.image_url}
                  onChange={(e) => setNewFile({ ...newFile, image_url: e.target.value })}
                  className="gold-input w-full px-3 py-2 rounded-lg bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
                  placeholder="https://example.com/file-cover.jpg"
                />
                <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">Paste an external image link. Empty = no image.</p>
              </div>

              {/* Unit/Course Toggle - Only show if showCourseSelection is enabled */}
              {showCourseSelection && courses.length > 0 && (
                <div className="space-y-3 p-3 bg-slate-50 dark:bg-muted dark:bg-slate-800/50 rounded-lg border border-border dark:border-slate-700">
                  <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200">Assign content to:</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setContentTarget("unit")}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        contentTarget === "unit"
                          ? "bg-gold/15 text-gold border border-gold/30"
                          : "bg-card dark:bg-slate-700 text-slate-600 dark:text-muted-foreground dark:text-slate-300 border border-border dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-muted dark:hover:bg-slate-600"
                      }`}
                    >
                      Regular Unit
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentTarget("course")}
                      className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        contentTarget === "course"
                          ? "bg-gold/15 text-gold border border-gold/30"
                          : "bg-card dark:bg-slate-700 text-slate-600 dark:text-muted-foreground dark:text-slate-300 border border-border dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-muted dark:hover:bg-slate-600"
                      }`}
                    >
                      Paid Course
                    </button>
                  </div>
                  {contentTarget === "course" && (
                    <select
                      value={selectedCourseId}
                      onChange={(e) => setSelectedCourseId(e.target.value)}
                      className="w-full px-3 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                    >
                      <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">-- Select Course --</option>
                      {courses.map((course) => (
                        <option key={course.id} value={course.id.toString()} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                          {course.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-white/15 dark:border-slate-600 rounded-lg hover:bg-muted dark:hover:bg-slate-800 text-slate-700 dark:text-muted-foreground dark:text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-gold-primary flex-1 px-4 py-2 rounded-lg"
                >
                  Add File
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}