import { useState } from "react";
import { Send, CheckCircle, Upload, FileText, Image as ImageIcon } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications as useBrowserNotifications } from "../components/NotificationManager";
import { useNotifications as useDbNotifications } from "../hooks/useNotifications";
import { toast } from "react-hot-toast";
import type { SummaryInsert } from "../types/database";
import { DEPARTMENTS } from "../constants/academic";
import { getSystemLabels, getSystemDef } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { ENGLISH_SUBJECTS } from "../constants/subjects";
import { useLanguage } from "../contexts/LanguageContext";
import { FileDropzone } from "../components/FileDropzone";

interface AddSummaryPageProps {
  onNavigate: (page: string) => void;
}

function AddSummaryPage({ onNavigate }: AddSummaryPageProps) {
  const { language, t, dir } = useLanguage();
  const { user, displayName } = useAuth();
  const { sendNotification } = useBrowserNotifications();
  const { notifyAdmins } = useDbNotifications();
  const { systems, levelOptions } = useAcademicSystems();
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    system: "general",
    content: "",
  });

  const [pdfUrl, setPdfUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Validate URLs if provided
      if (pdfUrl.trim()) {
        try {
          new URL(pdfUrl.trim());
        } catch {
          setError(
            language === "ar"
              ? "يرجى إدخال رابط PDF/مستند صالح"
              : "Please enter a valid PDF/document URL"
          );
          setLoading(false);
          return;
        }
      }
      if (imageUrl.trim()) {
        try {
          new URL(imageUrl.trim());
        } catch {
          setError(
            language === "ar"
              ? "يرجى إدخال رابط صورة صالح"
              : "Please enter a valid image URL"
          );
          setLoading(false);
          return;
        }
      }

      // Uploaded file wins over the manual link when both are provided.
      let finalPdfUrl = pdfUrl.trim() || null;
      if (attachmentFile) {
        const safeName = attachmentFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const filePath = `summaries/${Date.now()}_${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("summaries-pdfs")
          .upload(filePath, attachmentFile);
        if (uploadError) throw uploadError;
        const {
          data: { publicUrl },
        } = supabase.storage.from("summaries-pdfs").getPublicUrl(filePath);
        finalPdfUrl = publicUrl;
      }

      // Create summary record in database
      // Dynamic stages: the stage slug IS the academic level.
      const isDynamicStage = !!getSystemDef(formData.system)?.isDynamic;
      const summaryData: SummaryInsert = {
        title: formData.title,
        subject: formData.subject,
        year: isDynamicStage ? formData.system : formData.year,
        department: formData.department,
        system: formData.system,
        content: formData.content,
        contributor_name: displayName || null,
        pdf_url: finalPdfUrl,
        status: "pending",
        user_id: user?.id || "",
      };

      const { data: insertedData, error: insertError } = await supabase
        .from("summaries")
        .insert(summaryData)
        .select()
        .single();

      if (insertError) throw insertError;

      // Send notification to admins
      notifyAdmins(
        language === "ar" ? "ملخص جديد يحتاج مراجعة" : "New summary needs review",
        language === "ar"
          ? `تم إرسال ملخص "${formData.title}" بواسطة ${displayName || "مجهول"}`
          : `Summary "${formData.title}" submitted by ${displayName || "Anonymous"}`,
        "admin_submission",
        insertedData.id,
        "summary"
      );

      toast.success(
        language === "ar"
          ? "تم إرسال الملخص بنجاح! سيتم مراجعته من قبل المشرفين."
          : "Summary submitted successfully! It will be reviewed by moderators."
      );

      setSuccess(true);

      // Send browser notification to user
      sendNotification(
        language === "ar" ? "تم إرسال الملخص بنجاح!" : "Summary submitted successfully!",
        {
          body: language === "ar"
            ? `تم إرسال ملخص "${formData.title}" وسيتم مراجعته قريباً`
            : `Summary "${formData.title}" submitted and will be reviewed soon`,
          icon: "/icon-192x192.png",
          tag: "summary-submitted",
        }
      );

      setFormData({
        title: "",
        subject: "",
        year: "",
        department: "",
        system: "general",
        content: "",
      });
      setPdfUrl("");
      setImageUrl("");
      setAttachmentFile(null);

      setTimeout(() => {
        onNavigate("summaries");
      }, 2000);
    } catch (err) {
      console.error("Error submitting summary:", err);
      const message =
        err instanceof Error
          ? err.message
          : language === "ar"
          ? "حدث خطأ أثناء إرسال الملخص. يرجى المحاولة مرة أخرى."
          : "An error occurred while submitting the summary. Please try again.";
      toast.error(message);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm dark:shadow-none p-6 sm:p-8 text-center transition-colors border border-gray-200 dark:border-gray-700">
          <CheckCircle className="w-12 h-12 sm:w-16 sm:h-16 text-green-600 dark:text-green-400 mx-auto mb-4" />
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {language === "ar"
              ? "تم إرسال الملخص بنجاح!"
              : "Summary submitted successfully!"}
          </h2>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4">
            {language === "ar"
              ? "سيتم مراجعة الملخص من قبل المشرفين ونشره قريباً"
              : "The summary will be reviewed by moderators and published soon"}
          </p>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-500">
            {language === "ar"
              ? "جاري التحويل إلى صفحة الملخصات..."
              : "Redirecting to summaries..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm dark:shadow-none p-4 sm:p-6 lg:p-8 transition-colors border border-gray-200 dark:border-gray-700">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          {language === "ar" ? "إضافة ملخص جديد" : "Add New Summary"}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4 sm:mb-6">
          {language === "ar"
            ? "شارك ملخصك مع زملائك الطلاب"
            : "Share your summary with fellow students"}
        </p>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg p-4 mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div>
            <label
              htmlFor="summary-title"
              className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
            >
              {language === "ar" ? "عنوان الملخص " : "Summary Title "}
              <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <input
              id="summary-title"
              name="summaryTitle"
              type="text"
              required
              autoComplete="off"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 text-base transition-colors"
              placeholder={language === "ar" ? "مثال: ملخص الفصل الأول" : "Example: Chapter 1 Summary - Introduction to Programming"}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="summary-system"
                className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
              >
                {language === "ar" ? "النظام الدراسي " : "Academic System "}
                <span className="text-red-500 dark:text-red-400">*</span>
              </label>
              <select
                id="summary-system"
                name="summarySystem"
                required
                autoComplete="off"
                value={formData.system}
                onChange={(e) =>
                  setFormData({ ...formData, system: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                {systems.map((sys) => (
                  <option key={sys.id} value={sys.id}>
                    {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="summary-department"
                className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
              >
                {language === "ar" ? "القسم " : "Department "}
                <span className="text-red-500 dark:text-red-400">*</span>
              </label>
              <select
                id="summary-department"
                name="summaryDepartment"
                required
                autoComplete="off"
                value={formData.department}
                onChange={(e) =>
                  setFormData({ ...formData, department: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">
                  {language === "ar" ? "اختر القسم" : "Select Department"}
                </option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="summary-year"
                className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
              >
                {language === "ar" ? "المستوى الأكاديمي " : "Academic Level "}
                <span className="text-red-500 dark:text-red-400">*</span>
              </label>
              <select
                id="summary-year"
                name="summaryYear"
                required
                autoComplete="off"
                value={formData.year}
                onChange={(e) =>
                  setFormData({ ...formData, year: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">
                  {language === "ar" ? "اختر المستوى" : "Select Level"}
                </option>
                {levelOptions.map((level) => (
                  <option key={level.value} value={level.value}>
                    {language === "ar" ? level.ar : level.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="summary-subject"
              className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
            >
              {language === "ar" ? "اسم المادة " : "Subject Name "}
              <span className="text-red-500 dark:text-red-400">*</span>
            </label>
              <select
                id="summary-subject"
                name="summarySubject"
                required
                autoComplete="off"
                value={formData.subject}
                onChange={(e) =>
                  setFormData({ ...formData, subject: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">
                  {language === "ar"
                    ? "اختر المادة الإنجليزية / موضوع الوحدة"
                    : "Select English Subject / Unit Topic"}
                </option>
                {ENGLISH_SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
          </div>

          <div>
            <label
              htmlFor="summary-content"
              className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
            >
              {language === "ar" ? "محتوى الملخص " : "Summary Content "}
              <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <textarea
              id="summary-content"
              name="summaryContent"
              required
              autoComplete="off"
              value={formData.content}
              onChange={(e) =>
                setFormData({ ...formData, content: e.target.value })
              }
              rows={10}
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 text-base transition-colors"
              placeholder={language === "ar" ? "اكتب محتوى الملخص هنا..." : "Write summary content here..."}
            />
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-zinc-300">
              {language === "ar" ? "المرفقات " : "Attachments "}
              <span className="text-gray-400 dark:text-zinc-500 font-normal">
                {language === "ar" ? "(اختياري)" : "(Optional)"}
              </span>
            </label>

            {/* Direct file upload: PDF or image */}
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                {language === "ar" ? "رفع ملف (PDF أو صورة)" : "Upload file (PDF or image)"}
                <span className="text-gray-400 dark:text-zinc-500 font-normal mr-1">
                  {language === "ar" ? "(حتى 10 ميجابايت)" : "(up to 10MB)"}
                </span>
              </p>
              <FileDropzone
                onFileSelect={(files) => {
                  const file = files[0];
                  if (!file) return;
                  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
                  const isImage = file.type.startsWith("image/");
                  if (!isPdf && !isImage) {
                    setError(
                      language === "ar"
                        ? "اختار ملف PDF أو صورة فقط"
                        : "Please choose a PDF or image file only"
                    );
                    setAttachmentFile(null);
                    return;
                  }
                  if (file.size > 10 * 1024 * 1024) {
                    setError(
                      language === "ar"
                        ? "حجم الملف أكبر من 10 ميجابايت"
                        : "File is larger than 10MB"
                    );
                    setAttachmentFile(null);
                    return;
                  }
                  setAttachmentFile(file);
                  setError("");
                }}
                accept=".pdf,image/png,image/jpeg,image/webp,image/gif"
                className="w-full"
              >
                <div className="flex flex-col items-center justify-center w-full min-h-[110px] border-2 border-dashed border-gray-300 dark:border-zinc-700 rounded-xl bg-gray-50 dark:bg-white/[0.03] hover:border-blue-400 dark:hover:border-blue-500/50 transition-colors cursor-pointer px-4 py-4 text-center">
                  {attachmentFile ? (
                    <div className="flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-300">
                      {attachmentFile.type === "application/pdf" || /\.pdf$/i.test(attachmentFile.name) ? (
                        <FileText className="w-5 h-5 shrink-0" />
                      ) : (
                        <ImageIcon className="w-5 h-5 shrink-0" />
                      )}
                      <span className="truncate max-w-[260px]">{attachmentFile.name}</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-7 h-7 text-gray-400 dark:text-zinc-500 mb-1.5" />
                      <p className="text-sm text-gray-600 dark:text-zinc-300">
                        {language === "ar" ? "اسحب الملف هنا أو اضغط للاختيار" : "Drag & drop or click to choose"}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">PDF, PNG, JPG, WebP, GIF</p>
                    </>
                  )}
                </div>
              </FileDropzone>
            </div>

            {/* PDF / Document Link */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                {language === "ar" ? "رابط المستند / PDF" : "Document / PDF Link"}
                <span className="text-gray-400 dark:text-zinc-500 font-normal ml-1">
                  {language === "ar" ? "(مثال: Google Drive)" : "(e.g. Google Drive)"}
                </span>
              </label>
              <input
                type="url"
                value={pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
              />
              <p className="text-xs text-gray-500 dark:text-zinc-500 mt-1">
                {language === "ar"
                  ? "تأكد من أن الرابط متاح للجميع"
                  : "Make sure the link is publicly accessible"}
              </p>
            </div>

            {/* Image / Cover Link */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                {language === "ar" ? "رابط الصورة / الغلاف" : "Image / Cover Link"}
                <span className="text-gray-400 dark:text-zinc-500 font-normal ml-1">
                  {language === "ar" ? "(اختياري)" : "(Optional)"}
                </span>
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
              />
              <p className="text-xs text-gray-500 dark:text-zinc-500 mt-1">
                {language === "ar"
                  ? "رابط مباشر لصورة (Imgur, Cloudinary, إلخ)"
                  : "Direct link to an image (Imgur, Cloudinary, etc.)"}
              </p>
            </div>
          </div>

          {displayName && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>{language === "ar" ? "ملاحظة: " : "Note: "}</strong>
                {language === "ar"
                  ? "سيتم نشر الملخص باسم: "
                  : "Summary will be published under name: "}
                <strong>{displayName}</strong>
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-lg font-medium focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>{language === "ar" ? "جاري الإرسال..." : "Submitting..."}</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>{language === "ar" ? "إرسال الملخص" : "Submit Summary"}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddSummaryPage;
