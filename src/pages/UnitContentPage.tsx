import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FileText, Video, HelpCircle, Megaphone, ArrowRight, BookOpen, FolderOpen, PlayCircle, FileQuestion, Bell, Plus, FileUp, Trash2, X, Upload, Link as LinkIcon, Sparkles, MoveRight, Lock, Unlock, Key } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { toast } from "react-hot-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui";
import { DynamicWatermark } from "../components/DynamicWatermark";
import { AccessCodeInput, ContentAccessManager } from "../components/access";
import { useAccessCodes } from "../hooks/useAccessCodes";
import { useContentLock } from "../hooks/useContentLock";
import { uploadVideoToCloudinary, uploadFileToCloudinary } from "../utils/cloudinary";
import { getVideosByLevelAndUnit, getFilesByLevelAndUnit, getVocabularyByLevelAndUnit, getAnnouncementsByLevelAndUnit } from "../lib/supabase/queries";
import { getYouTubeEmbedUrl } from "../utils/youtube";
import { toUuidOrNull } from "../lib/uuid";
import { parseRouteId, getContentLevel } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";

// Import new unit components
import UnitHeader from "../components/unit/UnitHeader";
import VideosTab from "../components/unit/tabs/VideosTab";
import FilesTab from "../components/unit/tabs/FilesTab";
import VocabularyTab from "../components/unit/tabs/VocabularyTab";
import QuizzesTab from "../components/unit/tabs/QuizzesTab";
import AnnouncementsTab from "../components/unit/tabs/AnnouncementsTab";

interface CourseSummary {
  id: string;
  course_id: string;
  title: string;
  content: string;
  order_index: number;
  secondary_level: string | null;
  unit_name: string | null;
  created_at: string;
}

interface CourseVideo {
  id: string;
  unit_id?: string;
  title: string;
  description: string | null;
  video_url: string;
  language?: "ar" | "en";
  duration: number | null;
  order_index: number;
  secondary_level: string | null;
  unit_name: string | null;
  created_at: string;
}

interface CourseFile {
  id: string;
  unit_id?: string;
  title: string;
  description: string | null;
  file_url: string;
  file_type: string;
  file_size: number | null;
  order_index: number;
  secondary_level: string | null;
  unit_name: string | null;
  created_at: string;
}

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  secondary_level: string | null;
  unit_name: string | null;
  status: string;
  duration_seconds: number | null;
  created_at: string;
  question_count?: number;
}

interface Announcement {
  id: string;
  title: string;
  content: string;
  created_at: string;
  priority: number;
}

interface VocabularyWord {
  id: string;
  word: string;
  meaning_arabic: string;
  example_sentence: string | null;
  phonetic: string | null;
  secondary_level: string;
  unit_name: string;
  order_index: number;
  created_at: string;
}

// Resolve composite route IDs (e.g., "azhari-2") or legacy IDs ("1", "2", "3")
// to the full level name used in the database.
const resolveLevelName = (rawLevelId: string | undefined): string => {
  if (!rawLevelId) return "";
  const parsed = parseRouteId(rawLevelId);
  if (parsed) {
    return getContentLevel(parsed.systemId, parsed.gradeId);
  }
  // Legacy IDs: "1", "2", "3" map to general system
  if (["1", "2", "3"].includes(rawLevelId)) {
    return getContentLevel("general", rawLevelId as "1" | "2" | "3");
  }
  return "";
};

// Consistent Gold and Dark Blue styling for all levels
const LEVEL_STYLING = {
  gradient: "from-brand-gold/20 to-brand-blue/10",
  border: "border-brand-gold/30",
  accent: "text-brand-gold",
  bg: "bg-brand-gold/10",
};

export default function UnitContentPage() {
  const { levelId, unitId } = useParams<{ levelId: string; unitId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin, adminRole } = useAuth();
  const { language, t, dir } = useLanguage();
  // Hydrates the dynamic-stage registry so /level/<slug>/unit/... resolves.
  useAcademicSystems();

  // Resolve composite or legacy route ID to full level name for data fetching
  const decodedLevel = resolveLevelName(levelId);
  let decodedUnit = "";
  try {
    decodedUnit = unitId ? decodeURIComponent(unitId) : "";
  } catch {
    decodedUnit = unitId || "";
  }
  const colors = LEVEL_STYLING;

  const [summaries, setSummaries] = useState<CourseSummary[]>([]);
  const [videos, setVideos] = useState<CourseVideo[]>([]);
  const [files, setFiles] = useState<CourseFile[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [vocabulary, setVocabulary] = useState<VocabularyWord[]>([]);
  const [unitUuid, setUnitUuid] = useState<string>("");
  const [activeTab, setActiveTab] = useState("files");
  const [loading, setLoading] = useState(true);
  const [studentName, setStudentName] = useState<string>("");
  const [hasAccess, setHasAccess] = useState(true);

  // Check if user is super_admin
  const isSuperAdmin = adminRole === "super_admin";

  // Content Lock System
  const { checkAccess, updateProgress, getProgress } = useContentLock();
  const [contentLockStatus, setContentLockStatus] = useState<Record<string, { hasAccess: boolean; lockReason: string | null }>>({});
  const [contentProgress, setContentProgress] = useState<Record<string, { is_completed: boolean; completion_percentage: number; quiz_score: number | null }>>({});

  // Access Code System
  const { checkContentAccess, verifyCode } = useAccessCodes();
  const [accessCodeDialog, setAccessCodeDialog] = useState<{
    isOpen: boolean;
    contentType: 'lecture' | 'video' | 'quiz' | 'file' | 'summary';
    contentId: string;
    contentTitle: string;
    contentUrl?: string;
    onSuccess: () => void;
  } | null>(null);
  const [verifiedCodes, setVerifiedCodes] = useState<Set<string>>(new Set());
  const [contentAccessStatus, setContentAccessStatus] = useState<Record<string, { requiresCode: boolean }>>({});

  // Fetch student name from user metadata
  useEffect(() => {
    if (user) {
      const name = user.user_metadata?.full_name || user.user_metadata?.display_name || user.email?.split('@')[0] || (language === "ar" ? "طالب" : "Student");
      setStudentName(name);
    }
  }, [user]);

  // Modal states for adding items
  const [showAddFileModal, setShowAddFileModal] = useState(false);
  const [showAddVideoModal, setShowAddVideoModal] = useState(false);
  const [showAddAnnouncementModal, setShowAddAnnouncementModal] = useState(false);

  // Form states
  const [newFile, setNewFile] = useState({ title: "", description: "", file_url: "", file_type: "pdf" });
  const [newVideo, setNewVideo] = useState({ title: "", description: "", video_url: "", language: "en" as "ar" | "en", lecture_code_id: "" });
  const [newAnnouncement, setNewAnnouncement] = useState({ title: "", content: "", priority: 0 });
  
  // File upload states
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileUrlRef = useRef("");
  const [fileUploadMode, setFileUploadMode] = useState<"upload" | "url">("upload");
  const [uploadedFileNameManual, setUploadedFileNameManual] = useState<string>("");
  
  // Video upload states (dedicated to avoid conflicts with file uploads)
  const [isVideoUploading, setIsVideoUploading] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState(0);
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const videoUrlRef = useRef("");
  const [videoUploadMode, setVideoUploadMode] = useState<"upload" | "url">("upload");
  const [uploadedVideoFileName, setUploadedVideoFileName] = useState<string>("");

  // Course selection for Unit/Course toggle
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [contentTarget, setContentTarget] = useState<"unit" | "course">("unit");
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");

  // Fetch courses for the dropdown
  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase.from("courses").select("id, title").order("title");
        if (error) throw error;
        if (data) setCourses(data);
      } catch (error) {
        console.error("Error fetching courses:", error);
      }
    };
    fetchCourses().catch(console.error);
  }, []);

  const fetchedContentRef = useRef(false);

  useEffect(() => {
    if (fetchedContentRef.current) return;
    if (decodedLevel && decodedUnit) {
      fetchedContentRef.current = true;
      (async () => {
        await fetchUnitContent();
        checkAllContentAccess();
      })();
    }
  }, [decodedLevel, decodedUnit]);

  // Check sequential content locks for all content
  const checkContentLocks = useCallback(async () => {
    if (!user || isSuperAdmin) return;

    const lockStatuses: Record<string, { hasAccess: boolean; lockReason: string | null }> = {};
    const progressData: Record<string, { is_completed: boolean; completion_percentage: number; quiz_score: number | null }> = {};

    // Check videos
    for (const video of videos) {
      const courseId = (video as any).course_id || '';
      if (courseId) {
        const status = await checkAccess('video', video.id, courseId);
        lockStatuses[`video-${video.id}`] = status;

        const progress = await getProgress('video', video.id);
        if (progress) {
          progressData[`video-${video.id}`] = progress;
        }
      }
    }

    // Check quizzes
    for (const quiz of quizzes) {
      const courseId = (quiz as any).course_id || '';
      if (courseId) {
        const status = await checkAccess('quiz', quiz.id, courseId);
        lockStatuses[`quiz-${quiz.id}`] = status;

        const progress = await getProgress('quiz', quiz.id);
        if (progress) {
          progressData[`quiz-${quiz.id}`] = progress;
        }
      }
    }

    setContentLockStatus(lockStatuses);
    setContentProgress(progressData);
  }, [user, isSuperAdmin, videos, quizzes, checkAccess, getProgress]);

  useEffect(() => {
    if (videos.length > 0 || quizzes.length > 0) {
      checkContentLocks();
    }
  }, [videos, quizzes, checkContentLocks]);

  // Check access requirements for all content
  const checkAllContentAccess = async () => {
    const allContent = [
      ...summaries.map(s => ({ id: s.id, type: 'summary' as const })),
      ...videos.map(v => ({ id: v.id, type: 'video' as const })),
      ...files.map(f => ({ id: f.id, type: 'file' as const })),
      ...quizzes.map(q => ({ id: q.id, type: 'quiz' as const })),
    ];

    const statusMap: Record<string, { requiresCode: boolean }> = {};

    for (const content of allContent) {
      try {
        const { requiresCode } = await checkContentAccess(content.type, content.id);
        statusMap[`${content.type}-${content.id}`] = { requiresCode };
      } catch (error) {
        console.error(`Error checking access for ${content.type}-${content.id}:`, error);
      }
    }

    setContentAccessStatus(statusMap);
  };

  // Handle protected content access
  const handleProtectedAccess = async (
    contentType: 'lecture' | 'video' | 'quiz' | 'file' | 'summary',
    contentId: string,
    contentTitle: string,
    contentUrl?: string,
    onSuccess?: () => void
  ) => {
    const cacheKey = `${contentType}-${contentId}`;

    // Check if already verified in this session
    if (verifiedCodes.has(cacheKey)) {
      onSuccess?.();
      return;
    }

    // Check if requires code
    const status = contentAccessStatus[cacheKey];
    if (!status?.requiresCode) {
      onSuccess?.();
      return;
    }

    // Open access code dialog
    setAccessCodeDialog({
      isOpen: true,
      contentType,
      contentId,
      contentTitle,
      contentUrl,
      onSuccess: () => {
        setVerifiedCodes(prev => new Set([...prev, cacheKey]));
        setAccessCodeDialog(null);
        onSuccess?.();
      },
    });
  };

  const fetchUnitContent = async () => {
    try {
      setLoading(true);

      // Fetch summaries (treated as files/notes)
      const { data: summariesData } = await supabase
        .from("course_summaries")
        .select("*")
        .eq("secondary_level", decodedLevel)
        .eq("unit_name", decodedUnit)
        .order("order_index", { ascending: true });

      setSummaries(summariesData || []);

      // Fetch videos using query function
      const videosData = await getVideosByLevelAndUnit(decodedLevel, decodedUnit);
      setVideos(videosData);

      // Fetch files using query function
      const filesData = await getFilesByLevelAndUnit(decodedLevel, decodedUnit);
      setFiles(filesData);

      // Fetch quizzes (without joins to avoid permission issues)
      const { data: quizzesData } = await supabase
        .from("quizzes")
        .select("*")
        .order("created_at", { ascending: false });

      // Fetch question counts separately for each quiz
      const quizzesWithCount = await Promise.all(
        (quizzesData || []).map(async (q: any) => {
          let questionCount = 0;
          try {
            const { count } = await supabase
              .from("quiz_questions")
              .select("id", { count: "exact", head: true })
              .eq("quiz_id", q.id);
            questionCount = count || 0;
          } catch (err) {
            // Silently handle - question count is optional
          }
          return {
            ...q,
            question_count: questionCount,
          };
        })
      );

      const filteredQuizzes = quizzesWithCount.filter((q: any) => {
        const now = new Date();
        if (q.delete_at && now >= new Date(q.delete_at)) return false;
        // Filter by current unit
        return q.unit_name === decodedUnit && q.secondary_level === decodedLevel;
      });

      setQuizzes(filteredQuizzes);

      // Fetch announcements from news table
      const newsData = await getAnnouncementsByLevelAndUnit(decodedLevel, decodedUnit);
      setAnnouncements(newsData);

      // Fetch vocabulary using query function with unit_id
      // First get the unit's actual UUID
      const { data: unitData } = await supabase
        .from("units")
        .select("id")
        .eq("unit_name", decodedUnit)
        .eq("secondary_level", decodedLevel)
        .single();

      if (unitData) {
        setUnitUuid(unitData.id);
        const vocabularyData = await getVocabularyByLevelAndUnit(unitData.id);
        setVocabulary(vocabularyData);
      }
    } catch (error) {
      console.error("Error fetching unit content:", error);
      toast.error(language === "ar" ? "معرفناش نحمّل محتوى الوحدة" : "Failed to load unit content");
    } finally {
      setLoading(false);
    }
  };

  const handleQuizClick = (quizId: string, quizTitle?: string) => {
    const lockKey = `quiz-${quizId}`;
    const lockStatus = contentLockStatus[lockKey];
    
    if (lockStatus && !lockStatus.hasAccess) {
      toast.error(lockStatus.lockReason || (language === "ar" ? "المحتوى مقفل. أكمل المحتوى السابق أولاً." : 'Content is locked. Complete the previous content first.'));
      return;
    }

    handleProtectedAccess('quiz', quizId, quizTitle || (language === "ar" ? "اختبار" : 'Quiz'), undefined, () => {
      navigate(`/quiz-exam/${quizId}`);
    });
  };

  const handleVideoClick = (video: CourseVideo) => {
    const lockKey = `video-${video.id}`;
    const lockStatus = contentLockStatus[lockKey];
    
    if (lockStatus && !lockStatus.hasAccess) {
      toast.error(lockStatus.lockReason || (language === "ar" ? "المحتوى مقفل. أكمل المحتوى السابق أولاً." : 'Content is locked. Complete the previous content first.'));
      return;
    }

    handleProtectedAccess('video', video.id, video.title, video.video_url, () => {
      window.open(video.video_url, '_blank', 'noopener,noreferrer');
    });
  };

  // Track video progress for sequential unlocking
  const handleVideoProgress = async (videoId: string, percentage: number) => {
    if (!user || isSuperAdmin) return;
    
    const video = videos.find(v => v.id === videoId);
    const courseId = (video as any)?.course_id || '';
    if (!courseId) return;

    const result = await updateProgress('video', videoId, courseId, percentage);
    if (result) {
      setContentProgress(prev => ({
        ...prev,
        [`video-${videoId}`]: {
          is_completed: result.is_completed,
          completion_percentage: result.completion_percentage,
          quiz_score: result.quiz_score,
        },
      }));

      // Re-check locks after progress update
      if (result.is_completed) {
        checkContentLocks();
      }
    }
  };

  const handleFileClick = (file: CourseFile) => {
    handleProtectedAccess('file', file.id, file.title, file.file_url, () => {
      window.open(file.file_url, '_blank', 'noopener,noreferrer');
    });
  };

  // Add File
  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    // Use ref (prioritized for Cloudinary uploads) or state (for URL mode)
    const resolvedFileUrl = fileUrlRef.current || newFile.file_url;

    if (!resolvedFileUrl || !resolvedFileUrl.trim()) {
      toast.error(language === "ar" ? "ارفع ملف أو حط لينك الملف" : "Please upload a file or provide a file URL");
      return;
    }

    try {
      const payload = {
        ...newFile,
        file_url: resolvedFileUrl,
        secondary_level: contentTarget === "unit" ? decodedLevel : null,
        unit_name: contentTarget === "unit" ? decodedUnit : null,
        course_id: contentTarget === "course" && selectedCourseId ? toUuidOrNull(selectedCourseId) : null,
      };

      const { error } = await supabase.from("course_files").insert([payload]);

      if (error) throw error;

      toast.success(language === "ar" ? "اتضاف الملف بنجاح" : "File added successfully");
      setShowAddFileModal(false);
      setNewFile({ title: "", description: "", file_url: "", file_type: "pdf" });
      fileUrlRef.current = "";
      setFileUploadMode("url");
      setUploadedFileNameManual("");
      setContentTarget("unit");
      setSelectedCourseId("");
      fetchUnitContent();
    } catch (error) {
      console.error("Error adding file:", error);
      toast.error(language === "ar" ? "معرفناش نضيف الملف" : "Failed to add file");
    }
  };

  // Delete File
  const handleDeleteFile = async (fileId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(language === "ar" ? "متأكد إنك عايز تمسح الملف ده؟" : "Are you sure you want to delete this file?")) return;

    try {
      const { error } = await supabase.from("course_files").delete().eq("id", fileId);
      if (error) throw error;

      // Optimistic UI: remove from state immediately
      setFiles(prev => prev.filter(f => f.id !== fileId));
      toast.success(language === "ar" ? "اتمسح الملف بنجاح" : "File deleted successfully");
    } catch (error) {
      console.error("Error deleting file:", error);
      toast.error(language === "ar" ? "معرفناش نمسح الملف" : "Failed to delete file");
    }
  };

  // Add Video
  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    // Use ref (prioritized for Cloudinary uploads) or state (for URL mode)
    const resolvedVideoUrl = videoUrlRef.current || newVideo.video_url;

    if (!resolvedVideoUrl || !resolvedVideoUrl.trim()) {
      toast.error(language === "ar" ? "ارفع ملف فيديو أو حط لينك الفيديو" : "Please upload a video file or provide a video URL");
      return;
    }

    try {
      // Convert YouTube URL to embed format before saving
      const processedUrl = getYouTubeEmbedUrl(resolvedVideoUrl);
      
      const payload = {
        ...newVideo,
        video_url: processedUrl,
        secondary_level: contentTarget === "unit" ? decodedLevel : null,
        unit_name: contentTarget === "unit" ? decodedUnit : null,
        course_id: contentTarget === "course" && selectedCourseId ? toUuidOrNull(selectedCourseId) : null,
        lecture_code_id: newVideo.lecture_code_id || null,
      };

      const { error } = await supabase.from("course_videos").insert([payload]);

      if (error) throw error;

      toast.success(language === "ar" ? "اتضاف الفيديو بنجاح" : "Video added successfully");
      setShowAddVideoModal(false);
      setNewVideo({ title: "", description: "", video_url: "", language: "en", lecture_code_id: "" });
      videoUrlRef.current = "";
      setVideoUploadMode("upload");
      setUploadedVideoFileName("");
      setContentTarget("unit");
      setSelectedCourseId("");
      fetchUnitContent();
    } catch (error) {
      console.error("Error adding video:", error);
      toast.error(language === "ar" ? "معرفناش نضيف الفيديو" : "Failed to add video");
    }
  };

  // Delete Video
  const handleDeleteVideo = async (videoId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(language === "ar" ? "متأكد إنك عايز تمسح الفيديو ده؟" : "Are you sure you want to delete this video?")) return;

    try {
      const { error } = await supabase.from("course_videos").delete().eq("id", videoId);
      if (error) throw error;

      // Optimistic UI: remove from state immediately
      setVideos(prev => prev.filter(v => v.id !== videoId));
      toast.success(language === "ar" ? "اتمسح الفيديو بنجاح" : "Video deleted successfully");
    } catch (error) {
      console.error("Error deleting video:", error);
      toast.error(language === "ar" ? "معرفناش نمسح الفيديو" : "Failed to delete video");
    }
  };

  // Add Announcement
  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    try {
      const { error } = await supabase.from("news").insert([{
        ...newAnnouncement,
        year: decodedLevel,
        unit_name: decodedUnit,
        is_active: true,
      }]);

      if (error) throw error;

      toast.success(language === "ar" ? "اتضاف الإعلان بنجاح" : "Announcement added successfully");
      setShowAddAnnouncementModal(false);
      setNewAnnouncement({ title: "", content: "", priority: 0 });
      fetchUnitContent();
    } catch (error) {
      console.error("Error adding announcement:", error);
      toast.error(language === "ar" ? "معرفناش نضيف الإعلان" : "Failed to add announcement");
    }
  };

  // Delete Announcement
  const handleDeleteAnnouncement = async (announcementId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm(language === "ar" ? "متأكد إنك عايز تمسح الإعلان ده؟" : "Are you sure you want to delete this announcement?")) return;

    try {
      const { error } = await supabase.from("news").delete().eq("id", announcementId);
      if (error) throw error;

      // Optimistic UI: remove from state immediately
      setAnnouncements(prev => prev.filter(a => a.id !== announcementId));
      toast.success(language === "ar" ? "اتمسح الإعلان بنجاح" : "Announcement deleted successfully");
    } catch (error) {
      console.error("Error deleting announcement:", error);
      toast.error(language === "ar" ? "معرفناش نمسح الإعلان" : "Failed to delete announcement");
    }
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return language === "ar" ? "حجم مش معروف" : "Unknown size";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsVideoUploading(true);
    setVideoUploadProgress(0);

    try {
      const secureUrl = await uploadVideoToCloudinary(file, (progress) => {
        setVideoUploadProgress(progress);
      });
      videoUrlRef.current = secureUrl;
      setNewVideo((prev) => ({ ...prev, video_url: secureUrl }));
      setUploadedVideoFileName(file.name);
      toast.success(language === "ar" ? "تم رفع الفيديو إلى Cloudinary بنجاح!" : "Video uploaded to Cloudinary successfully!");
    } catch (error: any) {
      console.error("Error uploading video:", {
        message: error?.message,
        stack: error?.stack,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
      });
      toast.error(language === "ar" ? `معرفناش نرفع الفيديو: ${error?.message || "حصلت مشكلة مش معروفة"}` : `Failed to upload video: ${error?.message || "Unknown error"}`);
    } finally {
      setIsVideoUploading(false);
      setVideoUploadProgress(0);
      if (videoFileInputRef.current) videoFileInputRef.current.value = "";
    }
  };

  const handleFileSelectManual = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error(language === "ar" ? "حجم الملف لازم يكون أقل من 10 ميجابايت" : "File size must be less than 10MB");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const secureUrl = await uploadFileToCloudinary(file, (progress) => {
        setUploadProgress(progress);
      });
      fileUrlRef.current = secureUrl;
      setNewFile((prev) => ({ ...prev, file_url: secureUrl }));
      setUploadedFileNameManual(file.name);
      toast.success(language === "ar" ? "تم رفع الملف إلى Cloudinary بنجاح!" : "File uploaded to Cloudinary successfully!");
    } catch (error: any) {
      console.error("Error uploading file:", {
        message: error?.message,
        stack: error?.stack,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type
      });
      toast.error(language === "ar" ? `معرفناش نرفع الملف: ${error?.message || "حصلت مشكلة مش معروفة"}` : `Failed to upload file: ${error?.message || "Unknown error"}`);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8 space-y-6">
        {/* New Unit Header Component */}
        <UnitHeader 
          unitName={decodedUnit} 
          levelName={decodedLevel} 
          hasAccess={hasAccess} 
        />

        {/* Welcome Message Banner */}
        {studentName && (
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-brand-blue/10 via-[#111111] to-brand-blue/10 border border-brand-blue/30 p-4">
            {/* Animated background glow */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-brand-blue/5 to-transparent animate-pulse" />

            <div className="relative z-10 flex items-center gap-4">
              {/* Animated Arrow Icon */}
              <div className="relative flex-shrink-0">
                <div className="absolute inset-0 bg-brand-blue/20 rounded-full blur-md animate-ping" />
                <div className="relative w-12 h-12 bg-brand-blue/10 rounded-full flex items-center justify-center border border-brand-blue/30">
                  <MoveRight className="w-6 h-6 text-brand-blue animate-bounce" />
                </div>
              </div>

              {/* Welcome Message */}
              <div className="flex-1">
                <p className="text-brand-blue font-semibold text-lg">
                  {language === "ar" ? "مرحباً يا " : "Welcome, "}<span className="text-white font-bold">{studentName}</span>!
                </p>
                <p className="text-brand-blue/80 text-sm">
                  {language === "ar"
                    ? "نتمنى لك التوفيق في دراستك! وفقك الله."
                    : "We wish you success in your studies! May God bless your efforts."}
                </p>
              </div>

              {/* Decorative sparkles */}
              <Sparkles className="w-5 h-5 text-brand-blue/60 hidden sm:block" />
            </div>
          </div>
        )}

        {/* Guest empty-state: course-linked content is hidden until login */}
        {!user && summaries.length + videos.length + files.length + quizzes.length + announcements.length + vocabulary.length === 0 && (
          <div className="rounded-xl border border-border dark:border-slate-700 bg-card dark:bg-slate-800 p-8 text-center space-y-4">
            <p className="text-slate-600 dark:text-slate-300 font-medium">
              {language === "ar" ? "سجّل دخولك عشان تشوف المحتوى" : "Log in to view the content"}
            </p>
            <button
              onClick={() => navigate("/login")}
              className="px-6 py-2 rounded-lg bg-brand-blue text-white font-semibold hover:opacity-90 transition"
            >
              {language === "ar" ? "تسجيل الدخول" : "Log in"}
            </button>
          </div>
        )}

        {/* Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5 h-auto bg-card dark:bg-gray-800 p-1 rounded-xl shadow-lg dark:shadow-none">
            <TabsTrigger 
              value="files" 
              className="flex flex-col gap-2 py-4 px-2 rounded-lg transition-all data-[state=active]:bg-gradient-to-br data-[state=active]:from-blue-500 data-[state=active]:to-cyan-600 data-[state=active]:text-white"
            >
              <FileText className="h-5 w-5" />
              <span className="text-xs md:text-sm font-medium">{language === "ar" ? "الملفات" : "Files"}</span>
            </TabsTrigger>
            
            <TabsTrigger 
              value="videos" 
              className="flex flex-col gap-2 py-4 px-2 rounded-lg transition-all data-[state=active]:bg-gradient-to-br data-[state=active]:from-red-500 data-[state=active]:to-pink-600 data-[state=active]:text-white"
            >
              <Video className="h-5 w-5" />
              <span className="text-xs md:text-sm font-medium">{language === "ar" ? "الفيديوهات" : "Videos"}</span>
            </TabsTrigger>
            
            <TabsTrigger 
              value="vocabulary" 
              className="flex flex-col gap-2 py-4 px-2 rounded-lg transition-all data-[state=active]:bg-gradient-to-br data-[state=active]:from-green-500 data-[state=active]:to-emerald-600 data-[state=active]:text-white"
            >
              <BookOpen className="h-5 w-5" />
              <span className="text-xs md:text-sm font-medium">{language === "ar" ? "المفردات" : "Vocabulary"}</span>
            </TabsTrigger>
            
            <TabsTrigger 
              value="quizzes" 
              className="flex flex-col gap-2 py-4 px-2 rounded-lg transition-all data-[state=active]:bg-gradient-to-br data-[state=active]:from-blue-500 data-[state=active]:to-violet-600 data-[state=active]:text-white"
            >
              <HelpCircle className="h-5 w-5" />
              <span className="text-xs md:text-sm font-medium">{language === "ar" ? "الاختبارات" : "Quizzes"}</span>
            </TabsTrigger>
            
            <TabsTrigger 
              value="announcements" 
              className="flex flex-col gap-2 py-4 px-2 rounded-lg transition-all data-[state=active]:bg-gradient-to-br data-[state=active]:from-orange-500 data-[state=active]:to-amber-600 data-[state=active]:text-white"
            >
              <Bell className="h-5 w-5" />
              <span className="text-xs md:text-sm font-medium">{language === "ar" ? "الإعلانات" : "Announcements"}</span>
            </TabsTrigger>
          </TabsList>

          <div className="mt-6">
            <TabsContent value="files" className="mt-0">
              <FilesTab
                unitId={decodedUnit}
                levelName={decodedLevel}
                files={files}
                summaries={summaries}
                onFileAdded={fetchUnitContent}
                onFileDeleted={fetchUnitContent}
                contentAccessStatus={contentAccessStatus}
                verifiedCodes={verifiedCodes}
                onProtectedAccess={handleProtectedAccess}
                onSummaryClick={(summaryId) => navigate(`/summary/${summaryId}`)}
              />
            </TabsContent>

            <TabsContent value="videos" className="mt-0">
              <VideosTab
                unitId={decodedUnit}
                levelName={decodedLevel}
                videos={videos}
                onVideoAdded={fetchUnitContent}
                onVideoDeleted={fetchUnitContent}
                contentAccessStatus={contentAccessStatus}
                verifiedCodes={verifiedCodes}
                onProtectedAccess={handleProtectedAccess}
                contentLockStatus={contentLockStatus}
                contentProgress={contentProgress}
                onVideoProgress={handleVideoProgress}
              />
            </TabsContent>

            <TabsContent value="vocabulary" className="mt-0">
              <VocabularyTab 
                unitId={unitUuid}
              />
            </TabsContent>

            <TabsContent value="quizzes" className="mt-0">
              <QuizzesTab
                quizzes={quizzes}
                isSuperAdmin={isSuperAdmin}
                unitUuid={unitUuid}
                decodedLevel={decodedLevel}
                decodedUnit={decodedUnit}
                onQuizCreated={fetchUnitContent}
                contentLockStatus={contentLockStatus}
                contentProgress={contentProgress}
              />
            </TabsContent>

            <TabsContent value="announcements" className="mt-0">
              <AnnouncementsTab announcements={announcements} />
            </TabsContent>
          </div>
        </Tabs>

        {!hasAccess && (
          <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-amber-500/10 via-[#111111] to-amber-500/10 border border-amber-500/30 p-4">
            <div className="relative z-10 flex items-center gap-4">
              <Lock className="w-6 h-6 text-amber-500 dark:text-amber-400 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-amber-500 dark:text-amber-400 font-semibold">
                  {language === "ar"
                    ? "شوية المحتوى في الوحدة دي متاح بس للمشتركين"
                    : "Some content in this unit is available only to subscribers"}
                </p>
                <p className="text-amber-500/80 dark:text-amber-400/80 text-sm">
                  <a href="/subscribe" className="underline font-bold">{language === "ar" ? "اشترك دلوقتي" : "Subscribe now"}</a>
                  {language === "ar" ? " للوصول الكامل!" : " for full access!"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}