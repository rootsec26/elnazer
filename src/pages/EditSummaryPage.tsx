import { useState, useEffect } from "react";
import { Upload, Save, CheckCircle, ArrowRight } from "lucide-react";
import { supabase } from "../lib/supabase";
import { uploadToCloudinary } from "../lib/cloudinary";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications as useBrowserNotifications } from "../components/NotificationManager";
import { useParams } from "react-router-dom";
import { FileDropzone } from "../components/FileDropzone";
import { useLanguage } from "../contexts/LanguageContext";

interface EditSummaryPageProps {
  onNavigate: (page: string, id?: string) => void;
}

function EditSummaryPage({ onNavigate }: EditSummaryPageProps) {
  const { language, t, dir } = useLanguage();
  const { summaryId } = useParams<{ summaryId: string }>();
  const { user, isAdmin } = useAuth();
  const { sendNotification } = useBrowserNotifications();

  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    content: "",
  });

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [currentPdfUrl, setCurrentPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      if (!summaryId) return;

      try {
        const { data, error } = await supabase
          .from("summaries")
          .select("*")
          .eq("id", summaryId)
          .single();

        if (error) throw error;

        // Check permissions
        if (data.user_id !== user?.id && !isAdmin) {
          setError(
            language === "ar"
              ? "ليس لديك صلاحية لتعديل هذا الملخص"
              : "You don't have permission to edit this summary"
          );
          setLoading(false);
          return;
        }

        setFormData({
          title: data.title,
          subject: data.subject,
          year: data.year,
          department: data.department,
          content: data.content,
        });
        setCurrentPdfUrl(data.pdf_url);
      } catch (err) {
        console.error("Error fetching summary:", err);
        setError(
          language === "ar"
            ? "خطأ في تحميل بيانات الملخص"
            : "Error loading summary data"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [summaryId, user, isAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      let pdfUrl = currentPdfUrl;

      if (pdfFile) {
        const cloudinaryResult = await uploadToCloudinary(pdfFile, {
          folder: "masarx-summaries",
        });
        pdfUrl = cloudinaryResult.url;
      }

      const { error: updateError } = await supabase
        .from("summaries")
        .update({
          title: formData.title,
          subject: formData.subject,
          year: formData.year,
          department: formData.department,
          content: formData.content,
          pdf_url: pdfUrl,
          // Don't update status, let it remain as is or maybe reset to pending if major changes?
          // For now, let's keep it simple and not change status unless requested.
        })
        .eq("id", summaryId);

      if (updateError) throw updateError;

      setSuccess(true);

      sendNotification(
        language === "ar" ? "تم تحديث الملخص بنجاح!" : "Summary updated successfully!",
        {
          body: language === "ar"
            ? `تم تحديث ملخص "${formData.title}"`
            : `Summary "${formData.title}" has been updated`,
          icon: "/icon-192x192.png",
          tag: "summary-updated",
        }
      );

      setTimeout(() => {
        onNavigate("summary", summaryId);
      }, 2000);
    } catch (err) {
      console.error("Error updating summary:", err);
      setError(
        language === "ar"
          ? "حدث خطأ أثناء تحديث الملخص. يرجى المحاولة مرة أخرى."
          : "Error updating summary. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };



  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm p-6 sm:p-8 text-center transition-colors">
          <CheckCircle className="w-12 h-12 sm:w-16 sm:h-16 text-green-600 dark:text-green-400 dark:text-green-400 mx-auto mb-4" />
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white mb-2">
            {language === "ar"
              ? "تم تحديث الملخص بنجاح!"
              : "Summary updated successfully!"}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-500">
            {language === "ar"
              ? "جاري التحويل إلى صفحة الملخص..."
              : "Redirecting to summary page..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 lg:p-8 transition-colors">
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => onNavigate("summary", summaryId)}
            className="p-2 hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-gray-700 rounded-full transition-colors"
          >
            <ArrowRight className="w-6 h-6 text-gray-600 dark:text-muted-foreground dark:text-gray-400" />
          </button>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-foreground dark:text-white">
            {language === "ar" ? "تعديل الملخص" : "Edit Summary"}
          </h1>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-500/10 dark:bg-red-900/30 border border-red-200 dark:border-red-500/30 dark:border-red-800 text-red-800 dark:text-red-300 dark:text-red-300 rounded-lg p-4 mb-6">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div>
            <label
              htmlFor="summary-title"
              className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2"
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
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 text-base"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label
                htmlFor="summary-department"
                className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2"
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
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100 dark:text-slate-200"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "اختر القسم" : "Select Department"}
                </option>
                <option value="Artificial Intelligence" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "الذكاء الاصطناعي" : "Artificial Intelligence ☝"}
                </option>
                <option value="Software Engineering" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "هندسة البرمجيات" : "Software Engineering"}
                </option>
                <option value="Computer Science & Information Systems" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar"
                    ? "علوم الحاسب ونظم المعلومات"
                    : "Computer Science & Information Systems"}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="summary-year"
                className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2"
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
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100 dark:text-slate-200"
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "اختر المستوى" : "Select Level"}
                </option>
                <option value="First Level" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                  {language === "ar" ? "المستوى الأول" : "First Level"}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="summary-subject"
              className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2"
            >
              {language === "ar" ? "اسم المادة " : "Subject Name "}
              <span className="text-red-500 dark:text-red-400">*</span>
            </label>
            <input
              id="summary-subject"
              name="summarySubject"
              type="text"
              required
              autoComplete="off"
              value={formData.subject}
              onChange={(e) =>
                setFormData({ ...formData, subject: e.target.value })
              }
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 text-base"
            />
          </div>

          <div>
            <label
              htmlFor="summary-content"
              className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2"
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
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500 text-base"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-muted-foreground dark:text-gray-300 mb-2">
              {language === "ar" ? "تحديث ملف PDF (اختياري)" : "Update PDF file (Optional)"}
            </label>
            {currentPdfUrl && !pdfFile && (
              <div className="mb-2 text-sm text-blue-600 dark:text-blue-400 dark:text-blue-400">
                {language === "ar"
                  ? "يوجد ملف PDF بالفعل. ارفع ملفاً جديداً لاستبداله."
                  : "A PDF file already exists. Upload a new file to replace it."}
              </div>
            )}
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
                        ? "يرجى اختيار ملف PDF فقط"
                        : "Please select a PDF file only"
                    );
                    setPdfFile(null);
                  }
                }
              }}
              accept=".pdf"
              className="w-full h-32"
            >
              <div className="flex flex-col items-center justify-center w-full h-full border-2 border-gray-300 dark:border-white/15 dark:border-gray-600 border-dashed rounded-lg bg-gray-50 dark:bg-muted dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-gray-600 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  <Upload className="w-8 h-8 text-gray-500 dark:text-muted-foreground dark:text-gray-400 mb-2" />
                  {pdfFile ? (
                    <p className="text-sm text-gray-700 dark:text-muted-foreground dark:text-gray-300">
                      {pdfFile.name}
                    </p>
                  ) : (
                    <>
                      <p className="mb-2 text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">
                        <span className="font-semibold">
                          {language === "ar"
                            ? "انقر أو اسحب لرفع ملف PDF جديد"
                            : "Click or drag to upload a new PDF file"}
                        </span>
                      </p>
                      <p className="text-xs text-gray-500 dark:text-muted-foreground dark:text-gray-500">
                        {language === "ar" ? "PDF فقط (حتى 10 ميجابايت)" : "PDF only (up to 10MB)"}
                      </p>
                    </>
                  )}
                </div>
              </div>
            </FileDropzone>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 text-white px-4 sm:px-6 py-3 sm:py-3 rounded-lg font-medium focus:ring-4 focus:ring-blue-200 dark:focus:ring-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-base touch-manipulation"
          >
            {saving ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span>{language === "ar" ? "جاري الحفظ..." : "Saving..."}</span>
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>{language === "ar" ? "حفظ التغييرات" : "Save Changes"}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default EditSummaryPage;
