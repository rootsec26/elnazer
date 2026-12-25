import { useEffect, useState, lazy, Suspense } from "react";

const PdfPreviewModal = lazy(() => import("../components/PdfPreviewModal"));
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  User,
  Download,
  Eye,
  FileText,
  Flag,
  Edit,
  Play,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { Summary, Quiz } from "../types/database";
import { AppealFormModal } from "../components/AppealFormModal";
import { ReviewSection } from "../components/ReviewSection";

import { SUBJECT_ICONS } from "../constants/subjects";
import { useLanguage } from "../contexts/LanguageContext";
import { openSecureLink } from "../utils/sanitize";

interface SummaryDetailPageProps {
  summaryId: string;
  onNavigate: (page: string, id?: string) => void;
}

interface ExtendedSummary extends Summary {
  profiles: {
    display_name: string | null;
    avatar_url: string | null;
    username: string | null;
  } | null;
}

function SummaryDetailPage({ summaryId, onNavigate }: SummaryDetailPageProps) {
  const { language, t, dir } = useLanguage();
  const { user, isAdmin } = useAuth();
  const { trackSummaryView } = useAnalytics();
  const [summary, setSummary] = useState<ExtendedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAppealForm, setShowAppealForm] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [summaryImages, setSummaryImages] = useState<string[]>([]);
  const [cleanContent, setCleanContent] = useState("");
  const [linkedQuiz, setLinkedQuiz] = useState<Quiz | null>(null);

  const extractImagesFromContent = (content: string) => {
    const imagesMatch = content.match(/\[IMAGES:(\[.*?\])\]/);
    if (imagesMatch) {
      try {
        const images = JSON.parse(imagesMatch[1]);
        const cleanContent = content.replace(/\[IMAGES:(\[.*?\])\]/, "").trim();
        return { images, cleanContent };
      } catch (e) {
        return { images: [], cleanContent: content };
      }
    }
    return { images: [], cleanContent: content };
  };

  useEffect(() => {
    fetchSummary();
  }, [summaryId]);

  const fetchSummary = async () => {
    try {
      const { data: summaryData, error: summaryError } = await supabase
        .from("summaries")
        .select("*")
        .eq("id", summaryId)
        .eq("status", "approved")
        .maybeSingle();

      if (summaryError) throw summaryError;

      if (!summaryData) {
        setError(
          language === "ar"
            ? "الملخص غير موجود أو قيد المراجعة"
            : "Summary not found or pending review"
        );
        return;
      }

      // Fetch profile separately since the relationship might be missing in the schema cache
      let profileData = null;
      if (summaryData.user_id) {
        try {
          const { data: pData } = await supabase
            .from("public_profiles_safe")
            .select("display_name, avatar_url, username")
            .eq("id", summaryData.user_id)
            .maybeSingle();
          profileData = pData;
        } catch (profileError) {
          // If profiles table doesn't exist yet, silently continue without profile data
          console.warn("Profiles table not available:", profileError);
          profileData = null;
        }
      }

      const fullSummary = { ...summaryData, profiles: profileData };
      setSummary(fullSummary);

      // Track summary view
      trackSummaryView(summaryData.id, {
        subject: summaryData.subject,
        year: summaryData.year,
        department: summaryData.department,
      });

      // Extract images from content
      const { images, cleanContent } = extractImagesFromContent(
        summaryData.content
      );
      setSummaryImages(images);
      setCleanContent(cleanContent);

      // Fetch linked quiz (only approved for normal users)
      let quizQuery = supabase
        .from("quizzes")
        .select("*")
        .eq("summary_id", summaryId);

      // Normal users should only see approved quizzes
      if (!isAdmin) {
        quizQuery = quizQuery.eq("status", "approved");
      }

      const { data: quizData } = await quizQuery.maybeSingle();

      if (quizData) {
        setLinkedQuiz(quizData);
      }
    } catch (err) {
      console.error("Error fetching summary:", err);
      setError(
        language === "ar"
          ? "حصلت مشكلة أثناء تحميل الملخص"
          : "An error occurred while loading the summary"
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-brand-blue/20 border-t-brand-blue rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400 font-bold">
            {language === "ar" ? "بنحمّل..." : "Loading..."}
          </p>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-card dark:bg-gray-800 rounded-xl shadow-sm dark:shadow-none p-8 text-center transition-colors">
          <FileText className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            {error}
          </h2>
          <button
            onClick={() => onNavigate("home")}
            className="mt-4 text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
          >
            {language === "ar" ? "ارجع للرئيسية" : "Back to Home"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <button
        onClick={() => onNavigate("home")}
        className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>{language === "ar" ? "ارجع للقائمة" : "Back to List"}</span>
      </button>

      <div className="modern-card overflow-hidden">
        <div className="bg-gradient-to-br from-brand-navy to-brand-blue px-6 sm:px-10 py-10 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 dark:bg-white/[0.06] rounded-full -mr-32 -mt-32 blur-3xl" />
          <div className="relative z-10">
            <h1 className="text-2xl sm:text-4xl font-extrabold mb-6 tracking-tight leading-tight">
              {summary.title}
            </h1>

            <div className="flex flex-wrap gap-3 text-sm font-semibold">
              <div className="flex items-center gap-2 bg-white/10 dark:bg-white/[0.06] backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
                {(() => {
                  const IconComponent =
                    SUBJECT_ICONS[summary.subject] || BookOpen;
                  return <IconComponent className="w-4 h-4 text-brand-gold" />;
                })()}
                <span>{summary.subject}</span>
              </div>

              <div className="flex items-center gap-2 bg-white/10 dark:bg-white/[0.06] backdrop-blur-md px-4 py-2 rounded-xl border border-white/10">
                <Calendar className="w-4 h-4 text-brand-gold" />
                <span>
                  {summary.year} - {summary.department}
                </span>
              </div>

              {summary.contributor_name && (
                <div className="flex items-center gap-2 bg-white/10 dark:bg-white/[0.06] backdrop-blur-md px-5 py-3 rounded-xl border border-white/10">
                  {summary.profiles?.avatar_url ? (
                    <img
                      src={summary.profiles.avatar_url}
                      alt={language === "ar" ? "صورة المساهم" : "Contributor Avatar"}
                      className="w-8 h-8 rounded-full object-cover border border-white/20"
                    />
                  ) : (
                    <User className="w-5 h-5 text-brand-gold" />
                  )}
                  <span>{summary.contributor_name}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          {summary.pdf_url && (
            <div className="mb-10 p-6 bg-brand-blue/5 dark:bg-brand-blue/10 rounded-2xl border border-brand-blue/10 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="bg-brand-blue p-3 rounded-2xl shadow-lg dark:shadow-none shadow-brand-blue/20">
                  <FileText className="w-6 h-6 text-white" />
                </div>
                <div className="text-center sm:text-right">
                  <p className="font-bold text-slate-900 dark:text-white text-lg">
                    {language === "ar" ? "ملف PDF متاح" : "PDF Available"}
                  </p>
                  <p className="text-sm text-muted-foreground dark:text-slate-400">
                    {language === "ar"
                      ? "عاين أو حمّل الملخص بصيغة PDF"
                      : "Preview or download the summary as PDF"}
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    if (!user) {
                      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                      return;
                    }
                    setPreviewPdfUrl(summary.pdf_url!);
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-700 shadow-lg dark:shadow-none shadow-emerald-600/25 transition-all duration-300"
                >
                  <Eye className="w-5 h-5" />
                  <span>{language === "ar" ? "معاينة" : "Preview"}</span>
                </button>
                <a
                  href={summary.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!user) {
                      e.preventDefault();
                      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                    }
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 bg-brand-blue text-white px-6 py-3 rounded-xl font-bold hover:bg-brand-blue/80 shadow-lg dark:shadow-none shadow-brand-blue/25 transition-all duration-300"
                >
                  <Download className="w-5 h-5" />
                  <span>{language === "ar" ? "تحميل" : "Download"}</span>
                </a>
              </div>
            </div>
          )}

          {linkedQuiz && (
            <div className="mb-10 p-6 bg-green-50 dark:bg-green-900/10 rounded-2xl border border-green-100 dark:border-green-900/20 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="bg-green-600 p-3 rounded-2xl shadow-lg dark:shadow-none shadow-green-600/20">
                  <Play className="w-6 h-6 text-white" />
                </div>
                <div className="text-center sm:text-right">
                  <p className="font-bold text-slate-900 dark:text-white text-lg">
                    {language === "ar" ? "اختبر معلوماتك" : "Test Your Knowledge"}
                  </p>
                  <p className="text-sm text-muted-foreground dark:text-slate-400">
                    {linkedQuiz.title}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (!user) {
                    window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                    return;
                  }
                  onNavigate("quiz-exam", linkedQuiz.id);
                }}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-green-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-green-700 shadow-lg dark:shadow-none shadow-green-600/25 transition-all duration-300"
              >
                <Play className="w-5 h-5" />
                <span>{language === "ar" ? "ابدأ الاختبار" : "Start Quiz"}</span>
              </button>
            </div>
          )}

          <div className="prose prose-lg dark:prose-invert max-w-none">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-3">
              <span className="w-1.5 h-8 bg-brand-blue rounded-full" />
              {language === "ar" ? "محتوى الملخص" : "Summary Content"}
            </h2>
            <div className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed text-lg">
              {cleanContent}
            </div>

            {/* Display attached images if available */}
            {summaryImages.length > 0 && (
              <div className="mt-12">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-3">
                  <span className="w-1.5 h-8 bg-brand-gold rounded-full" />
                  {language === "ar" ? "الصور المرفقة" : "Attached Images"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {summaryImages.map((imageUrl, index) => (
                    <div
                      key={index}
                      className="relative group overflow-hidden rounded-2xl shadow-md dark:shadow-none hover:shadow-xl dark:hover:shadow-none transition-all duration-300"
                    >
                      <img
                        src={imageUrl}
                        alt={language === "ar" ? `صورة ${index + 1}` : `Image ${index + 1}`}
                        className="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                        onClick={() => openSecureLink(imageUrl)}
                      />
                      <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openSecureLink(imageUrl);
                          }}
                          className="bg-white/20 dark:bg-white/[0.06] backdrop-blur-md text-white px-4 py-2 rounded-xl border border-white/20 text-sm font-bold hover:bg-white/30 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          {language === "ar" ? "عرض الصورة" : "View Image"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <p className="text-sm font-medium text-slate-400 dark:text-muted-foreground">
                {language === "ar" ? "نُشر في " : "Published on "}
                {new Date(summary.created_at).toLocaleDateString(
                  language === "ar" ? "ar" : "en-US",
                  {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  }
                )}
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowAppealForm(true)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-brand-gold/10 text-brand-gold rounded-xl hover:bg-brand-gold/20 transition-all text-sm font-bold"
                >
                  <Flag className="w-4 h-4" />
                  <span>{language === "ar" ? "الإبلاغ عن المحتوى" : "Report Content"}</span>
                </button>

                {/* Edit Button for Owner or Admin */}
                {(isAdmin || (user && user.id === summary.user_id)) && (
                  <button
                    onClick={() => onNavigate("edit", summary.id)}
                    className="flex items-center gap-2 px-5 py-2.5 bg-brand-blue/10 text-brand-blue rounded-xl hover:bg-brand-blue/20 transition-all text-sm font-bold"
                  >
                    <Edit className="w-4 h-4" />
                    <span>{language === "ar" ? "تعديل الملخص" : "Edit Summary"}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <ReviewSection contentId={summary.id} contentType="summary" />

      <AppealFormModal
        isOpen={showAppealForm}
        onClose={() => setShowAppealForm(false)}
        contentId={summary.id}
        contentType="summary"
        contentTitle={summary.title}
      />

      <Suspense fallback={null}>
        <PdfPreviewModal
        isOpen={!!previewPdfUrl}
        onClose={() => setPreviewPdfUrl(null)}
        pdfUrl={previewPdfUrl || ''}
        title={summary.title}
        student={
          user
            ? {
                name: user.user_metadata?.full_name || user.email?.split('@')[0] || (language === "ar" ? 'مش معروف' : 'Unknown'),
                phone: user.user_metadata?.student_phone || '',
                email: user.email || '',
              }
            : null
        }
      />
      </Suspense>
    </div>
  );
}

export default SummaryDetailPage;
