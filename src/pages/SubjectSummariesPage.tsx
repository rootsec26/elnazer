import { useEffect, useMemo, useState } from "react";
import { FileText, Calendar, User, Video, FolderOpen, ClipboardList, Play, Search } from "lucide-react";
import { useSummaries } from "../hooks/useSummaries";
import { useAuth } from "../contexts/AuthContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { EditSummaryModal } from "../components/EditSummaryModal";
import { supabase } from "../lib/supabase";
import { Quiz, Summary } from "../types/database";
import { openSecureLink } from "../utils/sanitize";
import { useLanguage } from "../contexts/LanguageContext";
import { getDateLocale } from "../lib/formatDate";

interface SubjectSummariesPageProps {
  subjectId: string;
  level?: string;
  onNavigate: (page: string, id?: string) => void;
}

function SubjectSummariesPage({ subjectId, level, onNavigate }: SubjectSummariesPageProps) {
  const { language, t, dir } = useLanguage();
  const { user, isAdmin } = useAuth();
  const summariesHook = useSummaries();
  const { trackSummaryClick } = useAnalytics();
  const [filteredSummaries, setFilteredSummaries] = useState<Summary[]>([]);
  const [editingSummary, setEditingSummary] = useState<Summary | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [activeTab, setActiveTab] = useState<"summaries" | "videos" | "files" | "exams">("summaries");
  const [activeVideoLang, setActiveVideoLang] = useState<"ar" | "en">("ar");
  const [subjectQuizzes, setSubjectQuizzes] = useState<Quiz[]>([]);
  const [quizzesLoading, setQuizzesLoading] = useState(false);
  const [summarySearchTerm, setSummarySearchTerm] = useState("");

  // Decode subject name from URL
  const subjectName = subjectId ? decodeURIComponent(subjectId) : "";

  // Memoize level to prevent unnecessary re-renders
  const normalizedLevel = useMemo(() => level?.trim(), [level]);

  const normalizedSubjectName = useMemo(() => subjectName.trim(), [subjectName]);

  useEffect(() => {
    // Filter summaries by subject and level (if provided)
    let subjectSummaries = summariesHook.summaries
      .filter(
        (summary) =>
          summary.status === "approved" && summary.subject === normalizedSubjectName
      );

    // Apply level filter if specified (summaries use year field for level)
    if (normalizedLevel) {
      subjectSummaries = subjectSummaries.filter(
        (summary) => summary.year === normalizedLevel
      );
    }

    // Apply search filter
    if (summarySearchTerm) {
      const term = summarySearchTerm.toLowerCase();
      subjectSummaries = subjectSummaries.filter(
        (summary) =>
          summary.title.toLowerCase().includes(term) ||
          summary.content.toLowerCase().includes(term) ||
          (summary.contributor_name && summary.contributor_name.toLowerCase().includes(term))
      );
    }

    subjectSummaries = subjectSummaries.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    setFilteredSummaries(subjectSummaries);
  }, [summariesHook.summaries, normalizedSubjectName, normalizedLevel, summarySearchTerm]);

  useEffect(() => {
    const fetchSubjectQuizzes = async () => {
      if (!normalizedSubjectName || activeTab !== "exams") return;

      try {
        setQuizzesLoading(true);

        // Some quizzes store subject/department/year inside description JSON (see QuizDashboardPage).
        // To support both legacy and new formats, we fetch a recent batch and filter client-side.
        let query = supabase.from("quizzes").select("*");
        if (!isAdmin) query = query.eq("status", "approved");

        const { data, error } = await query
          .order("created_at", { ascending: false })
          .limit(300);

        if (error) throw error;

        let quizzes = (data || []).filter((q) => {
          const now = new Date();
          if (q.delete_at && now >= new Date(q.delete_at)) return false;

          const directSubject = (q as any).subject as string | null | undefined;
          if (directSubject && directSubject.trim() === normalizedSubjectName) return true;

          const desc = (q as any).description as string | null | undefined;
          if (!desc || !desc.trim().startsWith("{")) return false;

          try {
            const parsed = JSON.parse(desc);
            return typeof parsed?.subject === "string" && parsed.subject.trim() === normalizedSubjectName;
          } catch {
            return false;
          }
        });

        // Apply level filter to quizzes if specified (with optional chaining for safety)
        if (normalizedLevel) {
          quizzes = quizzes.filter((q) => {
            const quiz = q as any;
            // Match by secondary_level if available, or fall back to year field
            return quiz?.secondary_level === normalizedLevel ||
              (!quiz?.secondary_level && quiz?.year === normalizedLevel);
          });
        }

        setSubjectQuizzes(quizzes as Quiz[]);
      } catch (error) {
        console.error("Error fetching subject quizzes:", error);
        setSubjectQuizzes([]);
      } finally {
        setQuizzesLoading(false);
      }
    };

    fetchSubjectQuizzes();
  }, [activeTab, isAdmin, normalizedSubjectName, normalizedLevel]);



  const headerContent = useMemo(() => {
    const levelPrefix = normalizedLevel ? `${normalizedLevel} - ` : "";
    switch (activeTab) {
      case "videos":
        return {
          title: `${levelPrefix}${normalizedSubjectName} ${language === "ar" ? "فيديوهات" : "Videos"}`,
          description: normalizedLevel
            ? `${normalizedLevel} ${language === "ar" ? "فيديو لالمادة دي، مرتبة حسب اللغة لسهولة المذاكرة" : "videos for this subject, sorted by language for easier studying"}`
            : language === "ar"
              ? "كل الفيديوهات المتاحة لالمادة دي، مرتبة حسب اللغة لسهولة المذاكرة"
              : "All available videos for this subject, sorted by language for easier studying",
        };
      case "files":
        return {
          title: `${levelPrefix}${normalizedSubjectName} ${language === "ar" ? "ملفات" : "Files"}`,
          description: normalizedLevel
            ? `${normalizedLevel} ${language === "ar" ? "كتب وملفات مساعدة لالمادة دي" : "books and helpful files for this subject"}`
            : language === "ar"
              ? "كتب وملفات مساعدة لالمادة دي"
              : "Books and helpful files for this subject",
        };
      case "exams":
        return {
          title: `${levelPrefix}${normalizedSubjectName} ${language === "ar" ? "اختبارات" : "Exams"}`,
          description: normalizedLevel
            ? `${normalizedLevel} ${language === "ar" ? "اختبارات واختبارات لالمادة دي" : "quizzes and exams for this subject"}`
            : language === "ar"
              ? "اختبر نفسك مع اختبارات واختبارات المادة دي"
              : "Test yourself with quizzes and exams for this subject",
        };
      case "summaries":
      default:
        return {
          title: `${levelPrefix}${normalizedSubjectName} ${language === "ar" ? "ملخصات" : "Summaries"}`,
          description: normalizedLevel
            ? `${normalizedLevel} ${language === "ar" ? "ملخصات لالمادة دي، منسقة ومراجعة لأفضل تجربة تعلم" : "summaries for this subject, formatted and reviewed for the best learning experience"}`
            : language === "ar"
              ? "كل الملخصات المتاحة لالمادة دي، منسقة ومراجعة لأفضل تجربة تعلم"
              : "All available summaries for this subject, formatted and reviewed for the best learning experience",
        };
    }
  }, [activeTab, normalizedSubjectName, normalizedLevel, language]);

  const subjectFiles = useMemo(() => {
    // Files can be added per subject as needed
    return [] as Array<{ title: string; description: string; url: string }>;
  }, [normalizedSubjectName]);

  const handleEditSummary = (summary: Summary) => {
    setEditingSummary(summary);
    setShowEditModal(true);
  };

  const handleSaveSummary = async (id: string, updates: any) => {
    await summariesHook.editSummary(id, updates);
    setShowEditModal(false);
    setEditingSummary(null);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-foreground dark:text-white mb-4 tracking-tight">
          {headerContent.title}
        </h1>
        <p className="text-slate-600 dark:text-muted-foreground dark:text-slate-400 text-lg">
          {headerContent.description}
        </p>
      </div>

      {/* Tabs */}
      <div className="modern-card p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => setActiveTab("summaries")}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "summaries"
                ? "bg-brand-blue/10 text-brand-blue"
                : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
            }`}
          >
            <FileText className="w-4 h-4" />
            {language === "ar" ? "الملخصات" : "Summaries"}
          </button>

          <button
            onClick={() => setActiveTab("videos")}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "videos"
                ? "bg-brand-blue/10 text-brand-blue"
                : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
            }`}
          >
            <Video className="w-4 h-4" />
            {language === "ar" ? "الفيديوهات" : "Videos"}
          </button>

          <button
            onClick={() => setActiveTab("files")}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "files"
                ? "bg-brand-blue/10 text-brand-blue"
                : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            {language === "ar" ? "الملفات" : "Files"}
          </button>

          <button
            onClick={() => setActiveTab("exams")}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
              activeTab === "exams"
                ? "bg-brand-blue/10 text-brand-blue"
                : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            {language === "ar" ? "الاختبارات" : "Exams"}
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "summaries" && (
        <>
          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-muted-foreground w-5 h-5" />
            <input
              type="text"
              placeholder={language === "ar" ? "دوّر في الملخصات بالعنوان أو المحتوى أو اسم المساهم..." : "Search summaries by title, content, or contributor..."}
              value={summarySearchTerm}
              onChange={(e) => setSummarySearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border border-gray-300 dark:border-white/15 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-foreground dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
            />
          </div>

          {filteredSummaries.length === 0 ? (
            <div className="modern-card p-12 text-center">
              <FileText className="w-20 h-20 text-slate-200 dark:text-slate-200 dark:text-slate-800 mx-auto mb-6" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-2">
                {summarySearchTerm
                  ? language === "ar"
                    ? "مفيش ملخصات مطابقة"
                    : "No Matching Summaries"
                  : language === "ar"
                    ? "مفيش ملخصات بعد"
                    : "No Summaries Yet"}
              </h2>
              <p className="text-muted-foreground dark:text-slate-400">
                {summarySearchTerm
                  ? language === "ar"
                    ? "مفيش ملخصات تطابق بحثك. جرّب مصطلحاً مختلفاً."
                    : "No summaries match your search. Try a different term."
                  : language === "ar"
                    ? "مفيش ملخصات متاحة لالمادة دي بعد. كن أول من يساهم!"
                    : "No summaries available for this subject yet. Be the first to contribute!"}
              </p>
            </div>
          ) : (
            <div className="summary-grid">
              {filteredSummaries.map((summary) => {
                const canEdit = user && (isAdmin || summary.user_id === user.id);

                return (
                  <div
                    key={summary.id}
                    className="modern-card p-6 cursor-pointer group hover:border-brand-blue/50 transition-all duration-300"
                    onClick={() => {
                      if (!user) {
                        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                        return;
                      }
                      trackSummaryClick(summary.id, "subject_page_click");
                      onNavigate("summary", summary.id);
                    }}
                  >
                    <div className="flex justify-between items-start mb-4">
                      <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-foreground dark:text-white group-hover:text-brand-blue transition-colors line-clamp-2 pr-2">
                        {summary.title}
                      </h2>
                      {canEdit && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditSummary(summary);
                          }}
                          className="text-slate-400 dark:text-muted-foreground hover:text-brand-blue p-2 rounded-xl hover:bg-brand-blue/5 transition-all"
                          title={language === "ar" ? "تعديل الملخص" : "Edit Summary"}
                        >
                          <svg
                            className="w-5 h-5"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 mb-6">
                      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground dark:text-slate-400">
                        <Calendar className="w-4 h-4 text-brand-gold" />
                        <span className="truncate">
                          {summary.year} - {summary.department}
                        </span>
                      </div>

                      {summary.contributor_name && (
                        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground dark:text-slate-400">
                          <User className="w-4 h-4 text-brand-blue" />
                          <span className="truncate">{summary.contributor_name}</span>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-border dark:border-slate-800">
                      <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {summary.content}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-400 dark:text-muted-foreground">
                        {new Date(summary.created_at).toLocaleDateString(getDateLocale(language), {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                      <span className="text-brand-blue text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                        {language === "ar" ? "اقرأ المزيد" : "Read more"} →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === "videos" && (
        <div className="space-y-4">
          <div className="modern-card p-3 sm:p-4">
            <div className="flex gap-2">
              <button
                onClick={() => setActiveVideoLang("ar")}
                className={`flex-1 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  activeVideoLang === "ar"
                    ? "bg-brand-blue/10 text-brand-blue"
                    : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
                }`}
              >
                {language === "ar" ? "العربية" : "Arabic"}
              </button>
              <button
                onClick={() => setActiveVideoLang("en")}
                className={`flex-1 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  activeVideoLang === "en"
                    ? "bg-brand-blue/10 text-brand-blue"
                    : "text-slate-600 dark:text-muted-foreground dark:text-slate-400 hover:bg-muted dark:hover:bg-slate-800"
                }`}
              >
                {language === "ar" ? "الإنجليزية" : "English"}
              </button>
            </div>
          </div>

          <div className="modern-card p-12 text-center">
            <Video className="w-20 h-20 text-slate-200 dark:text-slate-200 dark:text-slate-800 mx-auto mb-6" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-2">
              {language === "ar" ? "مفيش فيديوهات بعد" : "No Videos Yet"}
            </h2>
            <p className="text-muted-foreground dark:text-slate-400">
              {language === "ar"
                ? `مفيش ${activeVideoLang === "ar" ? "فيديوهات عربية" : "فيديوهات إنجليزية"} متاحة لالمادة دي بعد`
                : `No ${activeVideoLang === "ar" ? "Arabic" : "English"} videos available for this subject yet`}
            </p>
          </div>
        </div>
      )}

      {activeTab === "files" && (
        <div className="space-y-4">
          {subjectFiles.length === 0 ? (
            <div className="modern-card p-12 text-center">
              <FolderOpen className="w-20 h-20 text-slate-200 dark:text-slate-200 dark:text-slate-800 mx-auto mb-6" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-2">
                {language === "ar" ? "مفيش ملفات بعد" : "No Files Yet"}
              </h2>
              <p className="text-muted-foreground dark:text-slate-400">
                {language === "ar" ? "مفيش ملفات متاحة لالمادة دي بعد" : "No files available for this subject yet"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subjectFiles.map((file) => (
                <div key={file.title} className="modern-card p-6">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 bg-brand-blue/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                      <FolderOpen className="w-6 h-6 text-brand-blue" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-foreground dark:text-white mb-1">
                        {file.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 mb-4">
                        {file.description}
                      </p>
                      <button
                        onClick={() => {
                          if (!user) {
                            window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                            return;
                          }
                          openSecureLink(file.url);
                        }}
                        className="px-4 py-2 rounded-xl text-sm font-semibold bg-brand-blue text-white hover:bg-brand-sky transition-all duration-200"
                      >
                        {language === "ar" ? "فتح" : "Open"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "exams" && (
        <div className="space-y-4">
          {quizzesLoading ? (
            <div className="modern-card p-12 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-slate-600 dark:text-muted-foreground dark:text-slate-400">{language === "ar" ? "بنحمّل..." : "Loading..."}</p>
            </div>
          ) : subjectQuizzes.length === 0 ? (
            <div className="modern-card p-12 text-center">
              <ClipboardList className="w-20 h-20 text-slate-200 dark:text-slate-200 dark:text-slate-800 mx-auto mb-6" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-2">
                {language === "ar" ? "مفيش اختبارات بعد" : "No Exams Yet"}
              </h2>
              <p className="text-muted-foreground dark:text-slate-400">
                {language === "ar" ? "مفيش اختبارات متاحة لالمادة دي بعد" : "No exams available for this subject yet"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subjectQuizzes.map((quiz) => (
                <div key={quiz.id} className="modern-card p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-foreground dark:text-white mb-1 line-clamp-2">
                        {quiz.title}
                      </h3>
                      <p className="text-xs text-slate-400 dark:text-muted-foreground">
                        {new Date(quiz.created_at).toLocaleDateString(getDateLocale(language), {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>
                    <button
                      onClick={() => onNavigate("quiz-exam", quiz.id)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-brand-blue text-white hover:bg-brand-sky transition-all duration-200 flex-shrink-0"
                    >
                      <Play className="w-4 h-4" />
                      {language === "ar" ? "ابدأ" : "Start"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <EditSummaryModal
        summary={editingSummary}
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={handleSaveSummary}
      />
    </div>
  );
}

export default SubjectSummariesPage;
