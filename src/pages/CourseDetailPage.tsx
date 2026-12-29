import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback, useRef, lazy, Suspense } from "react";

const PdfPreviewModal = lazy(() => import("../components/PdfPreviewModal"));
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { motion } from "@/lib/motion";
import YouTubeThumbnailPlayer from "../components/YouTubeThumbnailPlayer";

import {
  X,
  Plus,
  Video,
  FileText,
  HelpCircle,
  Play,
  Download,
  Eye,
  Award,
  Layers,
  ArrowRight,
} from "lucide-react";
import { CursorSpotlight } from "../components/CursorSpotlight";
import { SmartInsightCard } from "../components/SmartInsightCard";
import { PaymentRequestForm } from "../components/PaymentRequestForm";
import {
  isCourseDiscountActive,
  courseDiscountPercent,
  formatPrice,
} from "../lib/coursePricing";

// Device fingerprinting for single-device lock
function generateDeviceFingerprint(): string {
  const components = [
    navigator.userAgent,
    navigator.language,
    screen.colorDepth.toString(),
    `${screen.width}x${screen.height}`,
    new Date().getTimezoneOffset().toString(),
    navigator.hardwareConcurrency?.toString() || "",
    navigator.platform || "",
  ];
  let hash = 0;
  const str = components.join("|||");
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return "DEV-" + Math.abs(hash).toString(36).toUpperCase().padStart(8, "0");
}

function getDeviceId(): string {
  let deviceId = localStorage.getItem("masarx_device_id");
  if (!deviceId) {
    deviceId = generateDeviceFingerprint();
    localStorage.setItem("masarx_device_id", deviceId);
  }
  return deviceId;
}

interface ContentItem {
  id: string;
  title: string;
  type: "video" | "file" | "quiz";
  url?: string;
  file_path?: string;
  description?: string;
}

export default function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user, isAdmin, adminRole } = useAuth();
  const navigate = useNavigate();
  const { language, t, dir } = useLanguage();

  const [course, setCourse] = useState<any>(null);
  const [contentItems, setContentItems] = useState<ContentItem[]>([]);
  const [activeTab, setActiveTab] = useState<"videos" | "files" | "quizzes">("videos");
  const [loading, setLoading] = useState(true);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewPdfTitle, setPreviewPdfTitle] = useState("");

  // Access control state
  const [hasCourseAccess, setHasCourseAccess] = useState(false);

  const isInstructor = () => {
    if (!user || !course) return false;
    return (
      user.id === course.instructor_id ||
      adminRole === "doctor" ||
      adminRole === "admin" ||
      adminRole === "super_admin"
    );
  };

  const checkCourseAccess = useCallback(async () => {
    if (!user || !courseId) {
      setHasCourseAccess(false);
      return;
    }

    // Admin/Super Admin bypass - check roles directly without needing course loaded
    if (adminRole === "doctor" || adminRole === "admin" || adminRole === "super_admin") {
      setHasCourseAccess(true);
      return;
    }

    // Instructor bypass (needs course loaded to check instructor_id)
    if (course && user.id === course.instructor_id) {
      setHasCourseAccess(true);
      return;
    }

    try {
      // Check enrollment first (highest priority)
      const { data: enrollmentData } = await supabase
        .from("enrollments")
        .select("status")
        .eq("student_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle();

      if (enrollmentData?.status === "active") {
        setHasCourseAccess(true);
        return;
      }

      // Check course_access_codes with device lock
      const currentDeviceId = getDeviceId();
      const { data: codeData, error: codeError } = await supabase
        .from("course_access_codes")
        .select("*")
        .eq("course_id", courseId)
        .eq("is_used", true)
        .eq("used_by", user.id)
        .maybeSingle();

      if (codeError) throw codeError;

      if (codeData) {
        // Code exists and is used by this user - check device lock
        if (codeData.device_id && codeData.device_id !== currentDeviceId) {
          // Different device - no access via this code
          setHasCourseAccess(false);
          return;
        }
        setHasCourseAccess(true);
        return;
      }

      // Also check content-level access codes for backward compatibility
      const { data: contentAccessData } = await supabase
        .from("access_codes")
        .select("*")
        .eq("content_type", "course")
        .eq("content_id", courseId)
        .eq("student_email", user.email)
        .eq("is_active", true)
        .maybeSingle();

      if (contentAccessData) {
        setHasCourseAccess(true);
        return;
      }

      setHasCourseAccess(false);
    } catch (err) {
      console.error("Error checking course access:", err);
      setHasCourseAccess(false);
    }
  }, [user, courseId, adminRole]);

  useEffect(() => {
    if (!courseId) return;
    const fetchCourse = async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("id", courseId)
        .single();
      if (!error) setCourse(data);
      setLoading(false);
    };
    fetchCourse();
  }, [courseId]);

  useEffect(() => {
    if (courseId && user) {
      checkCourseAccess();
    }
  }, [courseId, user, course]);

  // Fetch content only when access is granted
  const fetchedContentRef = useRef(false);

  useEffect(() => {
    if (hasCourseAccess && courseId) {
      fetchContent();
    }
  }, [hasCourseAccess, courseId]);

  const fetchContent = useCallback(async () => {
    if (!courseId) return;
    if (fetchedContentRef.current) return;
    fetchedContentRef.current = true;

    const contentItemsList: ContentItem[] = [];

    const { data: videosData } = await supabase
      .from("course_videos")
      .select("id, title, description, video_url")
      .eq("course_id", courseId);

    if (videosData) {
      videosData.forEach((v: any) => {
        contentItemsList.push({
          id: v.id,
          title: v.title,
          type: "video",
          url: v.video_url,
          description: v.description,
        });
      });
    }

    const { data: filesData } = await supabase
      .from("course_files")
      .select("id, title, description, file_url")
      .eq("course_id", courseId);

    if (filesData) {
      filesData.forEach((f: any) => {
        contentItemsList.push({
          id: f.id,
          title: f.title,
          type: "file",
          url: f.file_url,
          description: f.description,
        });
      });
    }

    const { data: quizzesData } = await supabase
      .from("quizzes")
      .select("id, title, description")
      .eq("course_id", courseId);

    if (quizzesData) {
      quizzesData.forEach((q: any) => {
        contentItemsList.push({
          id: q.id,
          title: q.title,
          type: "quiz",
          description: q.description,
        });
      });
    }

    setContentItems(contentItemsList);
  }, [courseId]);

  const filtered = {
    videos: contentItems.filter((c) => c.type === "video"),
    files: contentItems.filter((c) => c.type === "file"),
    quizzes: contentItems.filter((c) => c.type === "quiz"),
  };

  const tabConfig = [
    {
      key: "videos" as const,
      label: language === "ar" ? "الفيديوهات" : "Videos",
      icon: <Video className="w-4 h-4" />,
      count: filtered.videos.length,
      color: "blue",
    },
    {
      key: "files" as const,
      label: language === "ar" ? "الملفات" : "Files",
      icon: <FileText className="w-4 h-4" />,
      count: filtered.files.length,
      color: "emerald",
    },
    {
      key: "quizzes" as const,
      label: language === "ar" ? "الاختبارات" : "Quizzes",
      icon: <Award className="w-4 h-4" />,
      count: filtered.quizzes.length,
      color: "amber",
    },
  ];

  const renderVideo = (v: ContentItem) => (
    <YouTubeThumbnailPlayer videoUrl={v.url!} title={v.title} />
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {language === "ar" ? "الكورس غير موجود" : "Course Not Found"}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {language === "ar" ? "الكورس المطلوب مش متاح أو تم إلغاؤه." : "The requested course is not available or has been cancelled."}
          </p>
        </div>
      </div>
    );
  }

  const isFreeCourse = !course.price || course.price === 0;
  const isAdminOrSuperAdmin = adminRole === "admin" || adminRole === "super_admin" || adminRole === "doctor";

  // GATEKEEPER: Show FIRST for paid courses until access is granted
  // Admins/Super Admins bypass this completely
  if (!hasCourseAccess && !isAdminOrSuperAdmin && !isFreeCourse) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] flex items-center justify-center p-4">
        <div className="max-w-lg w-full">
          <PaymentRequestForm
            course={course}
            user={user}
            language={language}
            dir={dir}
            onAccessGranted={checkCourseAccess}
          />
        </div>
      </div>
    );
  }

  // ACCESS GRANTED: Show the cloned UnitPage UI
  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">
      {/* Hero Banner */}
      {course && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-zinc-900/40 backdrop-blur"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

          <div className="relative z-10 p-8">
            <button
              onClick={() => navigate(`/courses`)}
              className="flex items-center gap-2 text-sm text-zinc-500 dark:text-muted-foreground hover:text-amber-400 dark:hover:text-amber-300 transition-colors mb-6 group"
            >
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              {language === "ar" ? "ارجع للكورسات" : "Back to Courses"}
            </button>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center shadow-lg dark:shadow-none shadow-amber-500/10 shrink-0">
                <Layers className="w-7 h-7 text-amber-400 dark:text-amber-300" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-white">{course.title}</h1>
                {course.description && (
                  <p className="mt-1 text-zinc-400 dark:text-muted-foreground text-sm">{course.description}</p>
                )}
                {isCourseDiscountActive(course) && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {courseDiscountPercent(course)}% OFF — {formatPrice(Number(course.discount_price))} EGP
                    </span>
                    {course.discount_label && (
                      <span className="text-xs font-bold text-amber-300">{course.discount_label}</span>
                    )}
                    {course.discount_ends_at && (
                      <span className="text-[11px] text-zinc-500">
                        {language === "ar" ? "ينتهي العرض في" : "Offer ends"}{" "}
                        {new Date(course.discount_ends_at).toLocaleString(language === "ar" ? "ar-EG" : "en-GB", {
                          day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                        })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* Tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="flex gap-1 bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-xl p-1"
      >
        {tabConfig.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 ${
              activeTab === tab.key
                ? "bg-zinc-800/80 text-white border border-zinc-700/60 shadow-lg"
                : "text-zinc-500 dark:text-muted-foreground hover:text-zinc-300 dark:hover:text-slate-200 hover:bg-zinc-800/30"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  activeTab === tab.key
                    ? "bg-amber-500/15 text-amber-400 dark:text-amber-300 border border-amber-500/20"
                    : "bg-zinc-800 text-zinc-500 dark:text-muted-foreground"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </motion.div>

      {/* Smart Insight Card */}
      <SmartInsightCard
        unitTitle={course?.title}
        videoCount={filtered.videos.length}
        quizCount={filtered.quizzes.length}
      />

      {/* Tab Content */}
      <div className="space-y-6">
        {/* VIDEOS */}
        {activeTab === "videos" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.videos.length ? (
              filtered.videos.map((v) => (
                <CursorSpotlight key={v.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] transition-all duration-300"
                  >
                  {renderVideo(v)}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-blue-400 dark:text-blue-300 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-blue-300 dark:group-hover:text-blue-300 transition-colors">
                          {v.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-blue-500/10 text-blue-400 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full border border-blue-500/20 font-medium shrink-0">
                        {language === "ar" ? "فيديو" : "Video"}
                      </span>
                    </div>
                    {v.description && v.description !== "No description provided" && (
                      <p className="text-zinc-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2">{v.description}</p>
                    )}
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex items-center justify-center mb-4">
                  <Video className="w-10 h-10 text-blue-500/30 dark:text-blue-400/30" />
                </div>
                <p className="text-zinc-400 dark:text-muted-foreground text-center font-medium">{language === "ar" ? "لسه ما رفع فيديوهات بعد." : "No videos uploaded yet."}</p>
                <p className="text-zinc-500 dark:text-muted-foreground text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريب." : "Check back soon for new content."}</p>
              </div>
            )}
          </motion.div>
        )}

        {/* FILES */}
        {activeTab === "files" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.files.length ? (
              filtered.files.map((f) => (
                <CursorSpotlight key={f.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-emerald-500/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.15)] transition-all duration-300"
                  >
                  <div className="h-56 w-full bg-gradient-to-br from-zinc-900 to-zinc-800 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)]" />
                    <div className="relative w-24 h-24 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg dark:shadow-none shadow-emerald-500/10">
                      <FileText className="w-12 h-12 text-emerald-400 dark:text-emerald-300" />
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400 dark:text-emerald-300 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-emerald-300 dark:group-hover:text-emerald-300 transition-colors">
                          {f.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-emerald-500/10 text-emerald-400 dark:text-emerald-300 text-xs px-2 py-0.5 rounded-full border border-emerald-500/20 font-medium shrink-0">
                        PDF
                      </span>
                    </div>
                    {f.description ? (
                      <p className="text-zinc-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2">{f.description}</p>
                    ) : (
                      <p className="text-zinc-500 dark:text-muted-foreground text-sm italic">{language === "ar" ? "لسه ما تقديم وصف." : "No description provided."}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <button
                        onClick={() => {
                          setPreviewPdfUrl(f.url || '');
                          setPreviewPdfTitle(f.title);
                        }}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 hover:text-emerald-300 dark:hover:text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/40 rounded-xl transition font-medium text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        {language === "ar" ? "معاينة الملف" : "Preview File"}
                      </button>
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-zinc-800/50 hover:bg-zinc-700/50 text-zinc-400 dark:text-muted-foreground hover:text-zinc-200 dark:hover:text-slate-200 border border-zinc-700/50 rounded-xl transition font-medium text-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {language === "ar" ? "تحميل" : "Download"}
                      </a>
                    </div>
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-4">
                  <FileText className="w-10 h-10 text-emerald-500/30 dark:text-emerald-400/30" />
                </div>
                <p className="text-zinc-400 dark:text-muted-foreground text-center font-medium">{language === "ar" ? "لسه ما رفع ملفات بعد." : "No files uploaded yet."}</p>
                <p className="text-zinc-500 dark:text-muted-foreground text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريب." : "Check back soon for new content."}</p>
              </div>
            )}
          </motion.div>
        )}

        {/* QUIZZES */}
        {activeTab === "quizzes" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
          >
            {filtered.quizzes.length ? (
              filtered.quizzes.map((q) => (
                <CursorSpotlight key={q.id}>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    whileHover={{ scale: 1.02, transition: { type: "spring", stiffness: 400, damping: 25 } }}
                    className="bg-zinc-900/40 backdrop-blur border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] transition-all duration-300"
                  >
                  <div className="h-40 w-full bg-gradient-to-br from-amber-500/10 to-transparent relative flex items-center justify-center">
                    <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg dark:shadow-none shadow-amber-500/10">
                      <Award className="w-10 h-10 text-amber-400 dark:text-amber-300" />
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-white leading-snug group-hover:text-amber-300 dark:group-hover:text-amber-300 transition-colors">
                        {q.title}
                      </h3>
                      <span className="shrink-0 inline-block bg-amber-500/10 text-amber-400 dark:text-amber-300 text-xs px-2 py-0.5 rounded-full border border-amber-500/20 font-medium">
                        {language === "ar" ? "اختبار" : "Quiz"}
                      </span>
                    </div>
                    {q.description && q.description !== "No description provided" && (
                      <p className="text-zinc-400 dark:text-muted-foreground text-sm leading-relaxed line-clamp-2">{q.description}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(`/quiz-exam/${q.id}`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-black rounded-xl font-semibold text-sm shadow-lg dark:shadow-none shadow-amber-500/10 hover:opacity-95 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                      >
                        <Play className="w-4 h-4" />
                        {language === "ar" ? "ابدأ الاختبار" : "Start Quiz"}
                      </button>
                    </div>
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center justify-center mb-4">
                  <Award className="w-10 h-10 text-amber-500/30 dark:text-amber-400/30" />
                </div>
                <p className="text-zinc-400 dark:text-muted-foreground text-center font-medium">{language === "ar" ? "لسه ما ربط اختبارات بعد." : "No quizzes linked yet."}</p>
                <p className="text-zinc-500 dark:text-muted-foreground text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريب." : "Check back soon for new content."}</p>
              </div>
            )}
          </motion.div>
        )}
      </div>

      <Suspense fallback={null}>
        <PdfPreviewModal
        isOpen={!!previewPdfUrl}
        onClose={() => setPreviewPdfUrl(null)}
        pdfUrl={previewPdfUrl || ''}
        title={previewPdfTitle}
        student={
          user
            ? {
                name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Unknown',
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
