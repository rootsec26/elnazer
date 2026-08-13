import { useState } from "react";
import { Send, CheckCircle } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications as useBrowserNotifications } from "../components/NotificationManager";
import { useNotifications as useDbNotifications } from "../hooks/useNotifications";
import { toast } from "react-hot-toast";
import type { SummaryInsert } from "../types/database";
import { ACADEMIC_LEVELS, DEPARTMENTS } from "../constants/academic";
import { ENGLISH_SUBJECTS } from "../constants/subjects";

interface AddSummaryPageProps {
  onNavigate: (page: string) => void;
}

function AddSummaryPage({ onNavigate }: AddSummaryPageProps) {
  const { user, displayName } = useAuth();
  const { sendNotification } = useBrowserNotifications();
  const { notifyAdmins } = useDbNotifications();
  const [formData, setFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    content: "",
  });

  const [pdfUrl, setPdfUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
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
          setError("Please enter a valid PDF/document URL");
          setLoading(false);
          return;
        }
      }
      if (imageUrl.trim()) {
        try {
          new URL(imageUrl.trim());
        } catch {
          setError("Please enter a valid image URL");
          setLoading(false);
          return;
        }
      }

      // Create summary record in database
      const summaryData: SummaryInsert = {
        title: formData.title,
        subject: formData.subject,
        year: formData.year,
        department: formData.department,
        content: formData.content,
        contributor_name: displayName || null,
        pdf_url: pdfUrl.trim() || null,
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
        "New summary needs review",
        `Summary "${formData.title}" submitted by ${displayName || "Anonymous"}`,
        "admin_submission",
        insertedData.id,
        "summary"
      );

      toast.success("Summary submitted successfully! It will be reviewed by moderators.");

      setSuccess(true);

      // Send browser notification to user
      sendNotification("Summary submitted successfully!", {
        body: `Summary "${formData.title}" submitted and will be reviewed soon`,
        icon: "/logo.png",
        tag: "summary-submitted",
      });

      setFormData({
        title: "",
        subject: "",
        year: "",
        department: "",
        content: "",
      });
      setPdfUrl("");
      setImageUrl("");

      setTimeout(() => {
        onNavigate("summaries");
      }, 2000);
    } catch (err) {
      console.error("Error submitting summary:", err);
      const message = err instanceof Error ? err.message : "An error occurred while submitting the summary. Please try again.";
      toast.error(message);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 sm:p-8 text-center transition-colors border border-gray-200 dark:border-gray-700">
          <CheckCircle className="w-12 h-12 sm:w-16 sm:h-16 text-green-600 dark:text-green-400 mx-auto mb-4" />
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900 dark:text-white mb-2">
            Summary submitted successfully!
          </h2>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4">
            The summary will be reviewed by moderators and published soon
          </p>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-500">
            Redirecting to summaries...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-4 sm:p-6 lg:p-8 transition-colors border border-gray-200 dark:border-gray-700">
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Add New Summary
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mb-4 sm:mb-6">
          Share your summary with fellow students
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
              Summary Title <span className="text-red-500">*</span>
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
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 text-base transition-colors"
              placeholder="Example: Chapter 1 Summary - Introduction to Programming"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="summary-department"
                className="block text-sm font-medium text-gray-700 dark:text-zinc-300 mb-2"
              >
                Department <span className="text-red-500">*</span>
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
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">Select Department</option>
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
                Academic Level <span className="text-red-500">*</span>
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
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">Select Level</option>
                {ACADEMIC_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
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
              Subject Name <span className="text-red-500">*</span>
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
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 transition-colors"
              >
                <option value="">Select English Subject / Unit Topic</option>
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
              Summary Content <span className="text-red-500">*</span>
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
              className="w-full px-3 sm:px-4 py-3 sm:py-3 border border-gray-300 dark:border-zinc-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 text-base transition-colors"
              placeholder="Write summary content here..."
            />
          </div>

          <div className="space-y-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-zinc-300">
              Attachments <span className="text-gray-400 dark:text-zinc-500 font-normal">(Optional)</span>
            </label>

            {/* PDF / Document Link */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                Document / PDF Link
                <span className="text-gray-400 dark:text-zinc-500 font-normal ml-1">(e.g. Google Drive)</span>
              </label>
              <input
                type="url"
                value={pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
              />
              <p className="text-xs text-gray-500 dark:text-zinc-500 mt-1">
                Make sure the link is publicly accessible
              </p>
            </div>

            {/* Image / Cover Link */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 dark:text-zinc-300 mb-1.5">
                Image / Cover Link
                <span className="text-gray-400 dark:text-zinc-500 font-normal ml-1">(Optional)</span>
              </label>
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-4 py-3 border border-gray-300 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-zinc-900 text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
              />
              <p className="text-xs text-gray-500 dark:text-zinc-500 mt-1">
                Direct link to an image (Imgur, Cloudinary, etc.)
              </p>
            </div>
          </div>

          {displayName && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-800 dark:text-blue-300">
                <strong>Note:</strong> Summary will be published under name:{" "}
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
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Submit Summary</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddSummaryPage;
