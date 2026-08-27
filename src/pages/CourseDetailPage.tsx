import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { motion } from "framer-motion";
import YouTubeThumbnailPlayer from "../components/YouTubeThumbnailPlayer";
import PdfPreviewModal from "../components/PdfPreviewModal";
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
  Lock,
  Key,
  Smartphone,
} from "lucide-react";
import { CursorSpotlight } from "../components/CursorSpotlight";
import { SmartInsightCard } from "../components/SmartInsightCard";
import { Button } from "../components/ui";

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
  const [accessCodeInput, setAccessCodeInput] = useState("");
  const [redeemingCode, setRedeemingCode] = useState(false);

  const isInstructor = () => {
    if (!user || !course) return false;
    return (
      user.id === course.instructor_id ||
      adminRole === "doctor" ||
      adminRole === "admin" ||
      adminRole === "super_admin"
    );
  };

  const [deviceMismatch, setDeviceMismatch] = useState(false);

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
          // Different device - block access
          setDeviceMismatch(true);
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

  const handleRedeemCode = async () => {
    if (!accessCodeInput.trim() || !course) return;
    setRedeemingCode(true);
    try {
      const currentDeviceId = getDeviceId();
      const { data, error } = await supabase.rpc("redeem_course_access_code", {
        p_code: accessCodeInput.trim().toUpperCase(),
        p_course_id: course.id,
        p_device_id: currentDeviceId,
        p_email: user?.email || null,
      });
      if (error) throw error;
      if (data?.success) {
        const toast = (await import("react-hot-toast")).default;
        toast.success(data.message);
        setAccessCodeInput("");
        setDeviceMismatch(false);
        setHasCourseAccess(true);
      } else {
        const toast = (await import("react-hot-toast")).default;
        toast.error(data?.message || "Code is invalid or already used");
      }
    } catch (err) {
      console.error("Error redeeming code:", err);
      const toast = (await import("react-hot-toast")).default;
      toast.error("Code is invalid or already used");
    } finally {
      setRedeemingCode(false);
    }
  };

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
            {language === "ar" ? "الكورس المطلوب غير متاح أو تم إلغاؤه." : "The requested course is not available or has been cancelled."}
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
      <div className="min-h-screen bg-gradient-to-br from-[#0a0a1a] via-[#0d1117] to-[#111827] flex items-center justify-center p-4">
        <div className="max-w-lg w-full">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1a1a2e] via-[#16213e] to-[#0f3460] border border-white/10 shadow-2xl">
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-emerald-500/10 rounded-full blur-3xl" />
            <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-cyan-500/10 rounded-full blur-3xl" />

            <div className="relative z-10 p-8 text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-emerald-400/20 to-cyan-500/20 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-emerald-500/30 shadow-lg shadow-emerald-500/20">
                <Lock className="w-10 h-10 text-emerald-400" />
              </div>

              {deviceMismatch ? (
                /* Device Mismatch Warning */
                <>
                  <div className="w-16 h-16 bg-gradient-to-br from-red-400/20 to-orange-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-red-500/30">
                    <Smartphone className="w-8 h-8 text-red-400" />
                  </div>
                  <h2 className="text-2xl font-bold text-white mb-3 leading-relaxed">
                    {language === "ar" ? "تم اكتشاف اختلاف في الجهاز" : "Device Mismatch Detected"}
                  </h2>
                  <p className="text-gray-400 text-sm mb-6 leading-relaxed">
                    {language === "ar"
                      ? "كود الوصول لهذا الكورس مقفل على جهاز مختلف. لأسباب أمنية، يمكن استخدام الكود فقط من الجهاز الأصلي الذي تم تفعيله عليه لأول مرة."
                      : "This course access code is locked to a different device. For security reasons, the code can only be used from the original device where it was first redeemed."}
                  </p>
                  <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6">
                    <p className="text-red-300/80 text-xs leading-relaxed">
                      {language === "ar"
                        ? "إذا كنت تعتقد أن هذا خطأ، يرجى التواصل مع الدعم الفني للمساعدة."
                        : "If you believe this is an error, please contact technical support for assistance."}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <a
                      href="https://wa.me/201003157008"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                      </svg>
                      WhatsApp {language === "ar" ? "الدعم" : "Support"}
                    </a>
                  </div>
                </>
              ) : (
                /* Normal Paywall */
                <>
                  <h2 className="text-2xl font-bold text-white mb-4 leading-relaxed">
                    {language === "ar"
                      ? "للوصول إلى هذا الكورس، يرجى دفع رسوم الاشتراك"
                      : "To access this course, please pay the subscription fee"}
                  </h2>

                  <div className="inline-block bg-white/5 rounded-2xl px-8 py-4 mb-6 border border-white/10">
                    <p className="text-gray-400 text-sm mb-1">{language === "ar" ? "سعر الكورس" : "Course Price"}</p>
                    <p className="text-3xl font-bold text-white">
                      {course.price} <span className="text-lg text-emerald-400">{language === "ar" ? "ج.م" : "EGP"}</span>
                    </p>
                  </div>

                  <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 rounded-2xl p-4 border border-amber-500/20 mb-6">
                    <p className="text-amber-200/90 text-center leading-relaxed text-sm mb-3">
                      {language === "ar" ? "للاستفسارات، يرجى التواصل مع الدعم الفني:" : "For details, please contact technical support:"}
                    </p>
                    <div className="flex items-center justify-center gap-3 mb-4">
                      <span className="italic font-medium text-blue-400 tracking-wide text-base font-serif">
                        Mr. Mido
                      </span>
                      <span className="text-amber-400/60">{language === "ar" ? "أو" : "or"}</span>
                      <span className="italic font-medium text-blue-400 tracking-wide text-base font-serif">
                        Ms. Nada
                      </span>
                    </div>
                    <div className="flex items-center justify-center gap-3">
                      <a
                        href="https://wa.me/201003157008"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow transition-all"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        {language === "ar" ? "واتساب" : "WhatsApp"}
                      </a>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2 text-center">
                        {language === "ar" ? "كود الوصول" : "Access Code"}
                      </label>
                      <input
                        type="text"
                        value={accessCodeInput}
                        onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX-XXXX"
                        className="w-full p-4 bg-white/5 backdrop-blur-sm border border-white/20 text-white placeholder-gray-500 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-center font-mono text-lg tracking-widest transition-all"
                        dir="ltr"
                        maxLength={20}
                      />
                    </div>

                    <Button
                      onClick={handleRedeemCode}
                      disabled={!accessCodeInput.trim() || redeemingCode}
                      className="w-full bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white font-semibold py-3 rounded-xl shadow-lg shadow-emerald-500/30 transition-all"
                    >
                      {redeemingCode ? (
                        <span className="flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          {language === "ar" ? "جاري التحقق..." : "Verifying..."}
                        </span>
                      ) : (
                        <span className="flex items-center justify-center gap-2">
                          <Key className="w-4 h-4" />
                          {language === "ar" ? "تفعيل الكود" : "Activate Code"}
                        </span>
                      )}
                    </Button>

                    <p className="text-xs text-gray-500 text-center">
                      {language === "ar"
                        ? "الكود مقفل على هذا الجهاز ولا يمكن استخدامه من جهاز آخر"
                        : "The code is locked to this device and cannot be used from another device"}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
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
          className="relative overflow-hidden rounded-2xl border border-zinc-800/50 bg-zinc-900/40 backdrop-blur-xl"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-black" />
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600" />
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4" />

          <div className="relative z-10 p-8">
            <button
              onClick={() => navigate(`/courses`)}
              className="flex items-center gap-2 text-sm text-zinc-500 hover:text-amber-400 transition-colors mb-6 group"
            >
              <ArrowRight className="w-4 h-4 rotate-180 group-hover:-translate-x-1 transition-transform" />
              {language === "ar" ? "العودة للكورسات" : "Back to Courses"}
            </button>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-500/5 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10 shrink-0">
                <Layers className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-white">{course.title}</h1>
                {course.description && (
                  <p className="mt-1 text-zinc-400 text-sm">{course.description}</p>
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
        className="flex gap-1 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-xl p-1"
      >
        {tabConfig.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 ${
              activeTab === tab.key
                ? "bg-zinc-800/80 text-white border border-zinc-700/60 shadow-lg"
                : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.count > 0 && (
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  activeTab === tab.key
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/20"
                    : "bg-zinc-800 text-zinc-500"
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
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] transition-all duration-300"
                  >
                  {renderVideo(v)}
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-blue-400 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-blue-300 transition-colors">
                          {v.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-blue-500/10 text-blue-400 text-xs px-2 py-0.5 rounded-full border border-blue-500/20 font-medium shrink-0">
                        {language === "ar" ? "فيديو" : "Video"}
                      </span>
                    </div>
                    {v.description && v.description !== "No description provided" && (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{v.description}</p>
                    )}
                  </div>
                </motion.div>
                </CursorSpotlight>
              ))
            ) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-blue-500/5 border border-blue-500/10 flex items-center justify-center mb-4">
                  <Video className="w-10 h-10 text-blue-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">{language === "ar" ? "لم يتم رفع فيديوهات بعد." : "No videos uploaded yet."}</p>
                <p className="text-zinc-500 text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريباً." : "Check back soon for new content."}</p>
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
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-emerald-500/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.15)] transition-all duration-300"
                  >
                  <div className="h-56 w-full bg-gradient-to-br from-zinc-900 to-zinc-800 relative flex items-center justify-center">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)]" />
                    <div className="relative w-24 h-24 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-emerald-500/10">
                      <FileText className="w-12 h-12 text-emerald-400" />
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <h3 className="text-base font-bold text-white leading-snug group-hover:text-emerald-300 transition-colors">
                          {f.title}
                        </h3>
                      </div>
                      <span className="inline-block bg-emerald-500/10 text-emerald-400 text-xs px-2 py-0.5 rounded-full border border-emerald-500/20 font-medium shrink-0">
                        PDF
                      </span>
                    </div>
                    {f.description ? (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{f.description}</p>
                    ) : (
                      <p className="text-zinc-500 text-sm italic">{language === "ar" ? "لم يتم تقديم وصف." : "No description provided."}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <button
                        onClick={() => {
                          setPreviewPdfUrl(f.url || '');
                          setPreviewPdfTitle(f.title);
                        }}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/40 rounded-xl transition font-medium text-sm"
                      >
                        <Eye className="w-4 h-4" />
                        {language === "ar" ? "معاينة الملف" : "Preview File"}
                      </button>
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-zinc-800/50 hover:bg-zinc-700/50 text-zinc-400 hover:text-zinc-200 border border-zinc-700/50 rounded-xl transition font-medium text-xs"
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
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center mb-4">
                  <FileText className="w-10 h-10 text-emerald-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">{language === "ar" ? "لم يتم رفع ملفات بعد." : "No files uploaded yet."}</p>
                <p className="text-zinc-500 text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريباً." : "Check back soon for new content."}</p>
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
                    className="bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl overflow-hidden group hover:border-amber-500/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.15)] transition-all duration-300"
                  >
                  <div className="h-40 w-full bg-gradient-to-br from-amber-500/10 to-transparent relative flex items-center justify-center">
                    <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center group-hover:scale-110 transition-transform duration-300 shadow-lg shadow-amber-500/10">
                      <Award className="w-10 h-10 text-amber-400" />
                    </div>
                  </div>
                  <div className="p-6">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-white leading-snug group-hover:text-amber-300 transition-colors">
                        {q.title}
                      </h3>
                      <span className="shrink-0 inline-block bg-amber-500/10 text-amber-400 text-xs px-2 py-0.5 rounded-full border border-amber-500/20 font-medium">
                        {language === "ar" ? "اختبار" : "Quiz"}
                      </span>
                    </div>
                    {q.description && q.description !== "No description provided" && (
                      <p className="text-zinc-400 text-sm leading-relaxed line-clamp-2">{q.description}</p>
                    )}
                    <div className="mt-4 pt-3 border-t border-zinc-800/60 flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          navigate(`/quiz-exam/${q.id}`);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-black rounded-xl font-semibold text-sm shadow-lg shadow-amber-500/10 hover:opacity-95 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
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
              <div className="col-span-full flex flex-col items-center justify-center py-20 rounded-2xl bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 border-dashed">
                <div className="w-20 h-20 rounded-2xl bg-amber-500/5 border border-amber-500/10 flex items-center justify-center mb-4">
                  <Award className="w-10 h-10 text-amber-500/30" />
                </div>
                <p className="text-zinc-400 text-center font-medium">{language === "ar" ? "لم يتم ربط اختبارات بعد." : "No quizzes linked yet."}</p>
                <p className="text-zinc-500 text-sm text-center mt-1">{language === "ar" ? "ترقب محتوى جديد قريباً." : "Check back soon for new content."}</p>
              </div>
            )}
          </motion.div>
        )}
      </div>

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
    </div>
  );
}
