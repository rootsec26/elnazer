import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { sanitizeHtml, openSecureLink } from "../utils/sanitize";
import { useProgressTracking } from "../hooks/useProgressTracking";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Badge,
  Textarea,
} from "../components/ui";
import {
  Star,
  Upload,
  Lock,
  Unlock,
  CheckCircle,
  Clock,
  XCircle,
  FileText,
  Video,
  Download,
  Play,
  Plus,
  Edit,
  Trash2,
  Key,
} from "lucide-react";
import { toast } from "react-hot-toast";

interface Course {
  id: string;
  title: string;
  description: string;
  instructor_id: string;
  price: number;
  is_published: boolean;
  created_at: string;
  instructor_name?: string;
}

interface Enrollment {
  id: string;
  status: "pending" | "active" | "rejected";
  payment_screenshot_url?: string;
  created_at: string;
}

interface Review {
  id: string;
  rating: number;
  content?: string;
  created_at: string;
  student_name?: string;
}

interface CourseSummary {
  id: string;
  title: string;
  content: string;
  order_index: number;
  secondary_level?: string | null;
  unit_name?: string | null;
  created_at: string;
}

interface CourseVideo {
  id: string;
  title: string;
  description?: string;
  video_url: string;
  language: "ar" | "en";
  duration?: number;
  order_index: number;
  secondary_level?: string | null;
  unit_name?: string | null;
  lecture_code_id?: string | null;
  created_at: string;
}

interface CourseFile {
  id: string;
  title: string;
  description?: string;
  file_url: string;
  file_type: string;
  file_size?: number;
  order_index: number;
  created_at: string;
}

export default function CourseDetailPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { user, isAdmin, adminRole } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summaries, setSummaries] = useState<CourseSummary[]>([]);
  const [videos, setVideos] = useState<CourseVideo[]>([]);
  const [files, setFiles] = useState<CourseFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Subscribe modal state
  const [showSubscribeModal, setShowSubscribeModal] = useState(false);
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);

  // Review state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  // Content management state
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [editingSummary, setEditingSummary] = useState<CourseSummary | null>(null);
  const [summaryTitle, setSummaryTitle] = useState("");
  const [summaryContent, setSummaryContent] = useState("");

  const [showVideoModal, setShowVideoModal] = useState(false);
  const [editingVideo, setEditingVideo] = useState<CourseVideo | null>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoDescription, setVideoDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoLanguage, setVideoLanguage] = useState<"ar" | "en">("ar");
  const [videoDuration, setVideoDuration] = useState("");
  const [videoLectureCodeId, setVideoLectureCodeId] = useState("");

  const [showFileModal, setShowFileModal] = useState(false);
  const [editingFile, setEditingFile] = useState<CourseFile | null>(null);
  const [fileTitle, setFileTitle] = useState("");
  const [fileDescription, setFileDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Video progress tracking
  const [videoProgress, setVideoProgress] = useState<Map<string, any>>(new Map());
  const { markVideoComplete, getContentProgress } = useProgressTracking();

  // Access Code state
  const [showAccessCodeModal, setShowAccessCodeModal] = useState(false);
  const [accessCodeInput, setAccessCodeInput] = useState("");
  const [redeemingCode, setRedeemingCode] = useState(false);

  // Helper to check if current user is the instructor or an admin (doctor, admin, or super_admin)
  const isInstructor = () => {
    if (!user || !course) return false;
    return user.id === course.instructor_id || 
           adminRole === "doctor" || 
           adminRole === "admin" || 
           adminRole === "super_admin";
  };

  // Fetch video progress for enrolled students
  const fetchVideoProgress = useCallback(async () => {
    if (!user || !courseId || videos.length === 0) return;
    if (!enrollment || enrollment.status !== "active") return;

    try {
      const videoIds = videos.map(v => v.id);
      const { data, error } = await supabase
        .from('lecture_progress')
        .select('video_id, progress_percentage, is_completed, watched_duration')
        .eq('student_id', user.id)
        .in('video_id', videoIds);

      if (error) throw error;

      const progressMap = new Map();
      data?.forEach((progress) => {
        progressMap.set(progress.video_id, progress);
      });
      
      setVideoProgress(progressMap);
    } catch (err) {
      console.error('Error fetching video progress:', err);
    }
  }, [user, courseId, videos, enrollment]);

  useEffect(() => {
    if (courseId) {
      fetchCourseData();
    }
  }, [courseId, user]);

  // Fetch video progress after videos are loaded
  useEffect(() => {
    fetchVideoProgress();
  }, [videos, fetchVideoProgress]);

  const fetchCourseData = async () => {
    if (!courseId) return;

    try {
      setLoading(true);

      // Fetch course with instructor name
      let query = supabase
        .from("courses")
        .select(
          `
          *,
          profiles:instructor_id (
            display_name
          )
        `
        )
        .eq("id", courseId);

      // If user is not admin and not the instructor, only show published courses
      // We'll fetch the course first, then check permissions
      const { data: courseData, error: courseError } = await query.single();

      if (courseError) throw courseError;

      if (courseData) {
        // Check if course is published or if user has permission to see it
        const isInstructorUser = user && user.id === courseData.instructor_id;
        const isDoctorAdmin = adminRole === "doctor";

        if (!courseData.is_published && !isInstructorUser && !isDoctorAdmin) {
          throw new Error("Course is not published");
        }

        setCourse({
          ...courseData,
          instructor_name: courseData.profiles?.display_name || "Instructor",
        });

        // Fetch enrollment status if user is logged in
        if (user) {
          const { data: enrollmentData } = await supabase
            .from("enrollments")
            .select("*")
            .eq("student_id", user.id)
            .eq("course_id", courseId)
            .maybeSingle();

          setEnrollment(enrollmentData);
        }

        // Fetch reviews using review_details view
        const { data: reviewsData } = await supabase
          .from("review_details")
          .select("*")
          .eq("course_id", courseId)
          .order("created_at", { ascending: false });

        if (reviewsData) {
          setReviews(
            reviewsData.map((review) => ({
              ...review,
              student_name: review.full_name || review.username || "Student",
            }))
          );
        }

        // Fetch course summaries
        const { data: summariesData } = await supabase
          .from("course_summaries")
          .select("*")
          .eq("course_id", courseId)
          .order("order_index", { ascending: true });

        if (summariesData) {
          setSummaries(summariesData);
        }

        // Fetch course videos
        const { data: videosData } = await supabase
          .from("course_videos")
          .select("*")
          .eq("course_id", courseId)
          .order("order_index", { ascending: true });

        if (videosData) {
          setVideos(videosData);
        }

        // Fetch course files
        const { data: filesData } = await supabase
          .from("course_files")
          .select("*")
          .eq("course_id", courseId)
          .order("order_index", { ascending: true });

        if (filesData) {
          setFiles(filesData);
        }
      }
    } catch (error) {
      console.error("Error fetching course data:", error);
      toast.error("An error occurred while loading course data");
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async () => {
    if (!user || !course || !paymentScreenshot) return;

    try {
      setUploadingScreenshot(true);

      // Upload payment screenshot to private bucket
      const fileExt = paymentScreenshot.name.split(".").pop();
      const fileName = `${user.id}/${course.id}/${Date.now()}.${fileExt}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(fileName, paymentScreenshot);

      if (uploadError) throw uploadError;

      // Create enrollment record
      const { error: enrollmentError } = await supabase
        .from("enrollments")
        .insert({
          student_id: user.id,
          course_id: course.id,
          payment_screenshot_url: uploadData.path,
          status: "pending",
        });

      if (enrollmentError) throw enrollmentError;

      toast.success("Enrollment request submitted successfully! It will be reviewed by the instructor.");
      setShowSubscribeModal(false);
      setPaymentScreenshot(null);

      // Refresh enrollment status
      fetchCourseData();
    } catch (error) {
      console.error("Error subscribing to course:", error);
      toast.error("An error occurred while submitting enrollment request");
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleRedeemCode = async () => {
    if (!accessCodeInput.trim() || !course) return;
    setRedeemingCode(true);
    try {
      const { data, error } = await supabase.rpc("redeem_course_access_code", {
        p_code: accessCodeInput.trim().toUpperCase(),
        p_course_id: course.id,
      });
      if (error) throw error;
      if (data?.success) {
        toast.success(data.message);
        setShowAccessCodeModal(false);
        setAccessCodeInput("");
        fetchCourseData();
      } else {
        toast.error(data?.message || "Code is invalid or already used");
      }
    } catch (err) {
      console.error("Error redeeming code:", err);
      toast.error("Code is invalid or already used");
    } finally {
      setRedeemingCode(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!user || !course || reviewRating < 1 || reviewRating > 5) return;

    try {
      setSubmitting(true);

      const { error } = await supabase.from("reviews").insert({
        user_id: user.id,
        course_id: course.id,
        rating: reviewRating,
        content: reviewComment.trim() || null,
      });

      if (error) throw error;

      toast.success("Review submitted successfully!");
      setShowReviewForm(false);
      setReviewRating(5);
      setReviewComment("");

      // Refresh reviews
      fetchCourseData();
    } catch (error) {
      console.error("Error submitting review:", error);
      toast.error("An error occurred while submitting review");
    } finally {
      setSubmitting(false);
    }
  };

  // Summary management functions
  const handleSaveSummary = async () => {
    if (!course || !summaryTitle.trim() || !summaryContent.trim()) return;

    try {
      setSubmitting(true);

      const summaryData = {
        course_id: course.id,
        title: summaryTitle.trim(),
        content: summaryContent.trim(),
        order_index: editingSummary ? editingSummary.order_index : summaries.length,
      };

      if (editingSummary) {
        const { error } = await supabase
          .from("course_summaries")
          .update(summaryData)
          .eq("id", editingSummary.id);

        if (error) throw error;
        toast.success("Summary updated successfully!");
      } else {
        const { error } = await supabase
          .from("course_summaries")
          .insert(summaryData);

        if (error) throw error;
        toast.success("Summary added successfully!");
      }

      setShowSummaryModal(false);
      setEditingSummary(null);
      setSummaryTitle("");
      setSummaryContent("");
      fetchCourseData();
    } catch (error) {
      console.error("Error saving summary:", error);
      toast.error("An error occurred while saving summary");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSummary = async (summaryId: string) => {
    if (!confirm("Are you sure you want to delete this summary?")) return;

    try {
      const { error } = await supabase
        .from("course_summaries")
        .delete()
        .eq("id", summaryId);

      if (error) throw error;

      toast.success("Summary deleted successfully!");
      fetchCourseData();
    } catch (error) {
      console.error("Error deleting summary:", error);
      toast.error("An error occurred while deleting summary");
    }
  };

  const openSummaryModal = (summary?: CourseSummary) => {
    if (summary) {
      setEditingSummary(summary);
      setSummaryTitle(summary.title);
      setSummaryContent(summary.content);
    } else {
      setEditingSummary(null);
      setSummaryTitle("");
      setSummaryContent("");
    }
    setShowSummaryModal(true);
  };

  // Video management functions
  const handleSaveVideo = async () => {
    if (!course || !videoTitle.trim() || !videoUrl.trim()) return;

    try {
      setSubmitting(true);

      const videoData = {
        course_id: course.id,
        title: videoTitle.trim(),
        description: videoDescription.trim() || null,
        video_url: videoUrl.trim(),
        language: videoLanguage,
        duration: videoDuration ? parseInt(videoDuration) : null,
        order_index: editingVideo ? editingVideo.order_index : videos.length,
        lecture_code_id: videoLectureCodeId.trim() || null,
      };

      if (editingVideo) {
        const { error } = await supabase
          .from("course_videos")
          .update(videoData)
          .eq("id", editingVideo.id);

        if (error) throw error;
        toast.success("Video updated successfully!");
      } else {
        const { error } = await supabase
          .from("course_videos")
          .insert(videoData);

        if (error) throw error;
        toast.success("Video added successfully!");
      }

      setShowVideoModal(false);
      setEditingVideo(null);
      setVideoTitle("");
      setVideoDescription("");
      setVideoUrl("");
      setVideoLanguage("ar");
      setVideoDuration("");
      setVideoLectureCodeId("");
      fetchCourseData();
    } catch (error) {
      console.error("Error saving video:", error);
      toast.error("An error occurred while saving video");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!confirm("Are you sure you want to delete this video?")) return;

    try {
      const { error } = await supabase
        .from("course_videos")
        .delete()
        .eq("id", videoId);

      if (error) throw error;

      toast.success("Video deleted successfully!");
      fetchCourseData();
    } catch (error) {
      console.error("Error deleting video:", error);
      toast.error("An error occurred while deleting video");
    }
  };

  const openVideoModal = (video?: CourseVideo) => {
    if (video) {
      setEditingVideo(video);
      setVideoTitle(video.title);
      setVideoDescription(video.description || "");
      setVideoUrl(video.video_url);
      setVideoLanguage(video.language);
      setVideoDuration(video.duration ? video.duration.toString() : "");
      setVideoLectureCodeId(video.lecture_code_id || "");
    } else {
      setEditingVideo(null);
      setVideoTitle("");
      setVideoDescription("");
      setVideoUrl("");
      setVideoLanguage("ar");
      setVideoDuration("");
      setVideoLectureCodeId("");
    }
    setShowVideoModal(true);
  };

  // File management functions
  const handleSaveFile = async () => {
    if (!course || !fileTitle.trim() || (!selectedFile && !editingFile)) return;

    try {
      setSubmitting(true);

      let fileUrl = editingFile?.file_url || "";

      if (selectedFile) {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${course.id}/${Date.now()}.${fileExt}`;

        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("course-materials")
          .upload(fileName, selectedFile);

        if (uploadError) throw uploadError;
        fileUrl = uploadData.path;
      }

      const fileData = {
        course_id: course.id,
        title: fileTitle.trim(),
        description: fileDescription.trim() || null,
        file_url: fileUrl,
        file_type: selectedFile?.type || editingFile?.file_type || "",
        file_size: selectedFile?.size || editingFile?.file_size || null,
        order_index: editingFile ? editingFile.order_index : files.length,
      };

      if (editingFile) {
        const { error } = await supabase
          .from("course_files")
          .update(fileData)
          .eq("id", editingFile.id);

        if (error) throw error;
        toast.success("File updated successfully!");
      } else {
        const { error } = await supabase
          .from("course_files")
          .insert(fileData);

        if (error) throw error;
        toast.success("File added successfully!");
      }

      setShowFileModal(false);
      setEditingFile(null);
      setFileTitle("");
      setFileDescription("");
      setSelectedFile(null);
      fetchCourseData();
    } catch (error) {
      console.error("Error saving file:", error);
      toast.error("An error occurred while saving file");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm("Are you sure you want to delete this file?")) return;

    try {
      const { error } = await supabase
        .from("course_files")
        .delete()
        .eq("id", fileId);

      if (error) throw error;

      toast.success("File deleted successfully!");
      fetchCourseData();
    } catch (error) {
      console.error("Error deleting file:", error);
      toast.error("An error occurred while deleting file");
    }
  };

  const openFileModal = (file?: CourseFile) => {
    if (file) {
      setEditingFile(file);
      setFileTitle(file.title);
      setFileDescription(file.description || "");
      setSelectedFile(null);
    } else {
      setEditingFile(null);
      setFileTitle("");
      setFileDescription("");
      setSelectedFile(null);
    }
    setShowFileModal(true);
  };

  const getEnrollmentStatus = () => {
    if (!user) return "not_enrolled";
    if (!enrollment) return "not_enrolled";
    return enrollment.status;
  };



  const renderStatusBadge = () => {
    const status = getEnrollmentStatus();

    switch (status) {
      case "active":
        return (
          <Badge className="bg-green-100 text-green-800">
            <CheckCircle className="w-3 h-3 ml-1" />
            Active
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-yellow-100 text-yellow-800">
            <Clock className="w-3 h-3 ml-1" />
            Pending
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-red-100 text-red-800">
            <XCircle className="w-3 h-3 ml-1" />
            Rejected
          </Badge>
        );
      default:
        return null;
    }
  };

  const renderActionButton = () => {
    const status = getEnrollmentStatus();

    if (!user) {
      return (
        <Button onClick={() => navigate("/login")} className="w-full">
          Login to Enroll
        </Button>
      );
    }

    switch (status) {
      case "active":
        return (
          <div className="space-y-3">
            <Button
              variant="outline"
              onClick={() => setShowReviewForm(true)}
              className="w-full"
            >
              <Star className="w-4 h-4 ml-2" />
              Review Course
            </Button>
          </div>
        );
      case "pending":
        return (
          <div className="text-center p-4 bg-yellow-50 rounded-lg">
            <Clock className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
            <p className="text-yellow-800 font-medium">Your request is under review</p>
            <p className="text-yellow-600 text-sm mt-1">
              You will receive a response within 24-48 hours
            </p>
          </div>
        );
      case "rejected":
        return (
          <div className="text-center p-4 bg-red-50 rounded-lg">
            <XCircle className="w-8 h-8 text-red-600 mx-auto mb-2" />
            <p className="text-red-800 font-medium">Enrollment request rejected</p>
            <p className="text-red-600 text-sm mt-1">
              Please review your payment proof and try again
            </p>
            <Button
              onClick={() => setShowSubscribeModal(true)}
              className="mt-3"
              variant="outline"
            >
              Try Again
            </Button>
          </div>
        );
      default:
        return (
          <div className="space-y-3">
            <Button
              onClick={() => setShowSubscribeModal(true)}
              className="w-full"
            >
              <Upload className="w-4 h-4 ml-2" />
              Enroll in Course
            </Button>
            {course && course.price > 0 && (
              <button
                onClick={() => setShowAccessCodeModal(true)}
                className="w-full py-2.5 px-4 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/50 transition-all duration-300 text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Key className="w-4 h-4" />
                Have an Access Code? Redeem it
              </button>
            )}
          </div>
        );
    }
  };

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
            Course Not Found
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            The requested course is not available or has been cancelled.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Course Header */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="text-2xl">{course.title}</CardTitle>
              <CardDescription className="text-lg">
                Instructor: {course.instructor_name}
              </CardDescription>
            </div>
            {renderStatusBadge()}
          </div>
          {course.price > 0 && (
            <div className="text-2xl font-bold text-green-600">
              {course.price} EGP
            </div>
          )}
        </CardHeader>
        <CardContent>
          <p className="text-gray-700 dark:text-gray-300 mb-6">
            {course.description}
          </p>
          {renderActionButton()}
        </CardContent>
      </Card>

      {/* Course Content - Only for active enrollments */}
      {getEnrollmentStatus() === "active" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Unlock className="w-5 h-5 ml-2 text-green-600" />
              Course Content
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-12">
              <Unlock className="w-16 h-16 text-green-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Course Activated!
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                You can now access all course content.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Course Content Sections */}
      <React.Fragment>
          {/* Summaries Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <FileText className="w-5 h-5 ml-2 text-blue-600" />
                  Course Summaries
                </div>
                {isInstructor() && (
                  <Button
                    size="sm"
                    onClick={() => openSummaryModal()}
                    className="flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add Summary
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {getEnrollmentStatus() !== "active" ? (
                <div className="text-center py-8">
                  <Lock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Summaries are only available for enrolled students
                  </p>
                  {user ? (
                    getEnrollmentStatus() === "pending" ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <Clock className="w-3 h-3 ml-1" />
                        Enrollment request under review
                      </Badge>
                    ) : (
                      <Button onClick={() => setShowSubscribeModal(true)}>
                        Enroll in Course
                      </Button>
                    )
                  ) : (
                    <p className="text-sm text-gray-500">
                      Please log in first to enroll in the course
                    </p>
                  )}
                </div>
              ) : summaries.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No summaries available for this course yet
                </p>
              ) : (
                <div className="space-y-4">
                  {summaries.map((summary) => (
                    <div
                      key={summary.id}
                      className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {summary.title}
                        </h4>
                        {isInstructor() && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openSummaryModal(summary)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleDeleteSummary(summary.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                      <div
                        className="text-gray-700 dark:text-gray-300 prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(summary.content) }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Videos Section */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center">
                  <Video className="w-5 h-5 ml-2 text-red-600" />
                  Course Videos
                </CardTitle>
                {isInstructor() && (
                  <Button
                    size="sm"
                    onClick={() => openVideoModal()}
                    className="flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add Video
                  </Button>
                )}
              </div>
              
              {/* Video Progress Stats for Enrolled Students */}
              {getEnrollmentStatus() === "active" && videos.length > 0 && (
                <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Completed {videos.filter(v => videoProgress.get(v.id)?.is_completed).length} of {videos.length} videos
                    </span>
                    <Badge variant={videos.filter(v => videoProgress.get(v.id)?.is_completed).length / videos.length >= 0.8 ? "gold" : "outline"}>
                      {videos.length > 0 ? Math.round((videos.filter(v => videoProgress.get(v.id)?.is_completed).length / videos.length) * 100) : 0}%
                    </Badge>
                  </div>
                  <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 rounded-full transition-all duration-700"
                      style={{ width: `${videos.length > 0 ? (videos.filter(v => videoProgress.get(v.id)?.is_completed).length / videos.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {getEnrollmentStatus() !== "active" ? (
                <div className="text-center py-8">
                  <Lock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Videos are only available for enrolled students
                  </p>
                  {user ? (
                    getEnrollmentStatus() === "pending" ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <Clock className="w-3 h-3 ml-1" />
                        Enrollment request under review
                      </Badge>
                    ) : (
                      <Button onClick={() => setShowSubscribeModal(true)}>
                        Enroll in Course
                      </Button>
                    )
                  ) : (
                    <p className="text-sm text-gray-500">
                      Please log in first to enroll in the course
                    </p>
                  )}
                </div>
              ) : videos.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No videos available for this course yet
                </p>
              ) : (
                <div className="space-y-6">
                  {/* Arabic Videos */}
                  {videos.filter(v => v.language === 'ar').length > 0 && (
                    <div>
                      <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                        <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-sm ml-2">
                          Arabic
                        </span>
                        Arabic Videos
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {videos.filter(v => v.language === 'ar').map((video) => {
                          const progress = videoProgress.get(video.id);
                          const isCompleted = progress?.is_completed;
                          const progressPercentage = progress?.progress_percentage || 0;
                          
                          return (
                            <div
                              key={video.id}
                              className={`border rounded-lg p-4 transition-all duration-300 ${
                                isCompleted 
                                  ? "border-green-500/30 bg-green-50/5 dark:bg-green-900/10" 
                                  : "border-gray-200 dark:border-gray-700 hover:shadow-md"
                              }`}
                            >
                              <div className="flex items-start space-x-3 rtl:space-x-reverse">
                                <div className="flex-shrink-0">
                                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                                    isCompleted 
                                      ? "bg-green-100 dark:bg-green-900/30" 
                                      : "bg-red-100 dark:bg-red-900/30"
                                  }`}>
                                    {isCompleted ? (
                                      <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
                                    ) : (
                                      <Play className="w-6 h-6 text-red-600 dark:text-red-400" />
                                    )}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                      <h5 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                        {video.title}
                                      </h5>
                                      {isCompleted && (
                                         <Badge variant="gold" className="text-xs">✓ Completed</Badge>
                                      )}
                                    </div>
                                    {isInstructor() && (
                                      <div className="flex gap-1 ml-2">
                                        {video.lecture_code_id && (
                                          <Button
                                            size="sm"
                                            variant="default"
                                            onClick={() => navigate(`/admin-dashboard?tab=lecture-codes&lectureId=${encodeURIComponent(video.lecture_code_id!)}`)}
                                             title="Generate Lecture Codes"
                                          >
                                            <Key className="w-3 h-3" />
                                          </Button>
                                        )}
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => openVideoModal(video)}
                                        >
                                          <Edit className="w-3 h-3" />
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          onClick={() => handleDeleteVideo(video.id)}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                  {video.lecture_code_id && (
                                    <div className="mt-1">
                                      <span className="text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded font-mono">
                                        {video.lecture_code_id}
                                      </span>
                                    </div>
                                  )}
                                  {video.description && (
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                                      {video.description}
                                    </p>
                                  )}
                                  {video.duration && (
                                    <div className="flex items-center gap-2 mt-1">
                                      <Clock className="w-3 h-3 text-gray-400" />
                                      <p className="text-xs text-gray-400">
                                         Duration: {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                                      </p>
                                      {progress?.watched_duration > 0 && (
                                        <span className="text-xs text-blue-400">
                                           (Watched {Math.floor(progress.watched_duration / 60)}:{(progress.watched_duration % 60).toString().padStart(2, '0')})
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  
                                  {/* Progress Bar */}
                                  {!isCompleted && progressPercentage > 0 && (
                                    <div className="mt-2">
                                      <div className="flex justify-between text-xs mb-1">
                                         <span className="text-gray-400">Watch Progress</span>
                                        <span className="text-blue-400">{Math.round(progressPercentage)}%</span>
                                      </div>
                                      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                        <div 
                                          className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-500"
                                          style={{ width: `${progressPercentage}%` }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                  
                                  <div className="flex gap-2 mt-3">
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        if (!user) {
                                          window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                                          return;
                                        }
                                        openSecureLink(video.video_url);
                                      }}
                                      className={isCompleted ? "bg-green-600 hover:bg-green-700" : ""}
                                    >
                                      <Play className="w-4 h-4 ml-1" />
                                       {isCompleted ? "Rewatch" : "Watch"}
                                    </Button>
                                    
                                    {!isCompleted && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={async () => {
                                          if (video.duration) {
                                            await markVideoComplete(courseId!, video.id, video.duration);
                                            await fetchVideoProgress();
                                          }
                                        }}
                                      >
                                        <CheckCircle className="w-4 h-4 ml-1" />
                                         Watched
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* English Videos */}
                  {videos.filter(v => v.language === 'en').length > 0 && (
                    <div>
                      <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm ml-2">
                          English
                        </span>
                        English Videos
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {videos.filter(v => v.language === 'en').map((video) => {
                          const progress = videoProgress.get(video.id);
                          const isCompleted = progress?.is_completed;
                          const progressPercentage = progress?.progress_percentage || 0;
                          
                          return (
                            <div
                              key={video.id}
                              className={`border rounded-lg p-4 transition-all duration-300 ${
                                isCompleted 
                                  ? "border-green-500/30 bg-green-50/5 dark:bg-green-900/10" 
                                  : "border-gray-200 dark:border-gray-700 hover:shadow-md"
                              }`}
                            >
                              <div className="flex items-start space-x-3 rtl:space-x-reverse">
                                <div className="flex-shrink-0">
                                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                                    isCompleted 
                                      ? "bg-green-100 dark:bg-green-900/30" 
                                      : "bg-red-100 dark:bg-red-900/30"
                                  }`}>
                                    {isCompleted ? (
                                      <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
                                    ) : (
                                      <Play className="w-6 h-6 text-red-600 dark:text-red-400" />
                                    )}
                                  </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start mb-2">
                                    <div className="flex items-center gap-2">
                                      <h5 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                        {video.title}
                                      </h5>
                                      {isCompleted && (
                                        <Badge variant="gold" className="text-xs">✓ Complete</Badge>
                                      )}
                                    </div>
                                    {isInstructor() && (
                                      <div className="flex gap-1 ml-2">
                                        {video.lecture_code_id && (
                                          <Button
                                            size="sm"
                                            variant="default"
                                            onClick={() => navigate(`/admin-dashboard?tab=lecture-codes&lectureId=${encodeURIComponent(video.lecture_code_id!)}`)}
                                            title="Generate lecture codes"
                                          >
                                            <Key className="w-3 h-3" />
                                          </Button>
                                        )}
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => openVideoModal(video)}
                                        >
                                          <Edit className="w-3 h-3" />
                                        </Button>
                                        <Button
                                          size="sm"
                                          variant="destructive"
                                          onClick={() => handleDeleteVideo(video.id)}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    )}
                                  </div>
                                  {video.lecture_code_id && (
                                    <div className="mt-1">
                                      <span className="text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded font-mono">
                                        {video.lecture_code_id}
                                      </span>
                                    </div>
                                  )}
                                  {video.description && (
                                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                                      {video.description}
                                    </p>
                                  )}
                                  {video.duration && (
                                    <div className="flex items-center gap-2 mt-1">
                                      <Clock className="w-3 h-3 text-gray-400" />
                                      <p className="text-xs text-gray-400">
                                        Duration: {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                                      </p>
                                      {progress?.watched_duration > 0 && (
                                        <span className="text-xs text-blue-400">
                                          (Watched {Math.floor(progress.watched_duration / 60)}:{(progress.watched_duration % 60).toString().padStart(2, '0')})
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  
                                  {/* Progress Bar */}
                                  {!isCompleted && progressPercentage > 0 && (
                                    <div className="mt-2">
                                      <div className="flex justify-between text-xs mb-1">
                                        <span className="text-gray-400">Watch Progress</span>
                                        <span className="text-blue-400">{Math.round(progressPercentage)}%</span>
                                      </div>
                                      <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                        <div 
                                          className="h-full bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-500"
                                          style={{ width: `${progressPercentage}%` }}
                                        />
                                      </div>
                                    </div>
                                  )}
                                  
                                  <div className="flex gap-2 mt-3">
                                    <Button
                                      size="sm"
                                      onClick={() => {
                                        if (!user) {
                                          window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                                          return;
                                        }
                                        openSecureLink(video.video_url);
                                      }}
                                      className={isCompleted ? "bg-green-600 hover:bg-green-700" : ""}
                                    >
                                      <Play className="w-4 h-4 ml-1" />
                                      {isCompleted ? "Rewatch" : "Watch"}
                                    </Button>
                                    
                                    {!isCompleted && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={async () => {
                                          if (video.duration) {
                                            await markVideoComplete(courseId!, video.id, video.duration);
                                            await fetchVideoProgress();
                                          }
                                        }}
                                      >
                                        <CheckCircle className="w-4 h-4 ml-1" />
                                        Mark Complete
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Files Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center">
                  <Download className="w-5 h-5 ml-2 text-green-600" />
                  Course Files
                </div>
                {isInstructor() && (
                  <Button
                    size="sm"
                    onClick={() => openFileModal()}
                    className="flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add File
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {getEnrollmentStatus() !== "active" ? (
                <div className="text-center py-8">
                  <Lock className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Files are only available for enrolled students
                  </p>
                  {user ? (
                    getEnrollmentStatus() === "pending" ? (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <Clock className="w-3 h-3 ml-1" />
                        Enrollment request under review
                      </Badge>
                    ) : (
                      <Button onClick={() => setShowSubscribeModal(true)}>
                        Enroll in Course
                      </Button>
                    )
                  ) : (
                    <p className="text-sm text-gray-500">
                      Please log in first to enroll in the course
                    </p>
                  )}
                </div>
              ) : files.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No files available for this course yet
                </p>
              ) : (
                <div className="space-y-3">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center space-x-3 rtl:space-x-reverse">
                        <div className="flex-shrink-0">
                          <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center">
                            <FileText className="w-5 h-5 text-gray-600 dark:text-gray-400" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <h5 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                                {file.title}
                              </h5>
                              {file.description && (
                                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                  {file.description}
                                </p>
                              )}
                              {file.file_size && (
                                <p className="text-xs text-gray-400 mt-1">
                                   File size: {(file.file_size / 1024 / 1024).toFixed(2)} MB
                                </p>
                              )}
                            </div>
                            {isInstructor() && (
                              <div className="flex gap-1 ml-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openFileModal(file)}
                                >
                                  <Edit className="w-3 h-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => handleDeleteFile(file.id)}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          if (!user) {
                            window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
                            return;
                          }
                          openSecureLink(file.file_url);
                        }}
                      >
                        <Download className="w-4 h-4 ml-1" />
                        Download
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

      {/* Reviews Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Student Reviews</span>
            {getEnrollmentStatus() === "active" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowReviewForm(true)}
              >
                <Star className="w-4 h-4 ml-1" />
                Add Review
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              No reviews yet. Be the first to review this course!
            </p>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <div
                  key={review.id}
                  className="border-b border-gray-200 dark:border-gray-700 pb-4 last:border-b-0"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <div className="flex">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < review.rating
                                ? "text-yellow-400 fill-current"
                                : "text-gray-300"
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm text-gray-600 dark:text-gray-400 mr-2">
                        {review.student_name}
                      </span>
                    </div>
                    <span className="text-sm text-gray-500">
                      {new Date(review.created_at).toLocaleDateString("en-US")}
                    </span>
                  </div>
                  {review.content && (
                    <p className="text-gray-700 dark:text-gray-300">
                      {review.content}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subscribe Modal */}
      {showSubscribeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Enroll in Course</CardTitle>
              <CardDescription>
                Please upload payment proof for the course ({course.price} EGP)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Payment proof (screenshot)
                 </label>
                 <input
                   type="file"
                   accept="image/*"
                   onChange={(e) =>
                     setPaymentScreenshot(e.target.files?.[0] || null)
                   }
                   className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                 />
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg">
                <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                   Available payment methods:
                </h4>
                <div className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                  <p>
                    <strong>InstaPay:</strong> <span className="text-brand-orange font-semibold">Doctor_payment@instapay</span>
                  </p>
                  <p>
                    <strong>Vodafone Cash:</strong> <span className="text-brand-orange font-semibold">0101XXXXXXX</span>
                  </p>
                  <p>
                    <strong>Another Number:</strong> <span className="text-brand-orange font-semibold">011XXXXXXXXX</span>
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleSubscribe}
                  disabled={!paymentScreenshot || uploadingScreenshot}
                  className="flex-1"
                >
                  {uploadingScreenshot ? "Uploading..." : "Submit Request"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowSubscribeModal(false)}
                  className="flex-1"
                >
                   Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Access Code Modal */}
      {showAccessCodeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="w-5 h-5 text-emerald-400" />
                Redeem Access Code
              </CardTitle>
              <CardDescription>
                Enter your one-time access code to enroll in this course
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <input
                  type="text"
                  value={accessCodeInput}
                  onChange={(e) => setAccessCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter access code (e.g., ABC1234567)"
                  className="w-full p-3 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-emerald-500 text-center font-mono text-lg tracking-widest"
                  maxLength={10}
                />
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg">
                <p className="text-sm text-amber-800 dark:text-amber-200 text-center leading-relaxed">
                  للحصول على كود الاشتراك، يرجى التواصل مع مستر ميدو أو ميس ندى عبر واتساب للتحويل عبر فودافون كاش.
                </p>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleRedeemCode}
                  disabled={!accessCodeInput.trim() || redeemingCode}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  {redeemingCode ? "Redeeming..." : "Redeem Code"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => { setShowAccessCodeModal(false); setAccessCodeInput(""); }}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Summary Modal */}
      {showSummaryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <CardTitle>
                {editingSummary ? "Edit Summary" : "Add New Summary"}
              </CardTitle>
              <CardDescription>
                 Enter summary details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Summary Title *
                 </label>
                 <input
                   type="text"
                   value={summaryTitle}
                   onChange={(e) => setSummaryTitle(e.target.value)}
                   className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                    placeholder="Enter summary title"
                 />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Summary Content *
                 </label>
                 <Textarea
                   value={summaryContent}
                   onChange={(e) => setSummaryContent(e.target.value)}
                    placeholder="Enter summary content (HTML supported)"
                   rows={10}
                   className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:ring-indigo-500"
                 />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleSaveSummary}
                  disabled={submitting || !summaryTitle.trim() || !summaryContent.trim()}
                  className="flex-1"
                >
                  {submitting ? "Saving..." : (editingSummary ? "Update" : "Add")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowSummaryModal(false)}
                  className="flex-1"
                >
                   Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Video Modal */}
      {showVideoModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <CardTitle>
                {editingVideo ? "Edit Video" : "Add New Video"}
              </CardTitle>
              <CardDescription>
                 Enter video details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Video Title *
                 </label>
                 <input
                   type="text"
                   value={videoTitle}
                   onChange={(e) => setVideoTitle(e.target.value)}
                   className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                    placeholder="Enter video title"
                 />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Video Description
                 </label>
                 <Textarea
                   value={videoDescription}
                   onChange={(e) => setVideoDescription(e.target.value)}
                    placeholder="Enter video description (optional)"
                   rows={3}
                   className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:ring-indigo-500"
                 />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Video URL *
                 </label>
                 <input
                   type="url"
                   value={videoUrl}
                   onChange={(e) => setVideoUrl(e.target.value)}
                   className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                    placeholder="Enter video URL (YouTube, Vimeo, etc.)"
                 />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2 text-zinc-300">
                     Language *
                  </label>
                  <select
                    value={videoLanguage}
                    onChange={(e) => setVideoLanguage(e.target.value as "ar" | "en")}
                    className="w-full p-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  >
                     <option value="ar" className="bg-zinc-900 text-zinc-100">Arabic</option>
                     <option value="en" className="bg-zinc-900 text-zinc-100">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2 text-zinc-300">
                     Duration (seconds)
                  </label>
                  <input
                    type="number"
                    value={videoDuration}
                    onChange={(e) => setVideoDuration(e.target.value)}
                    className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                     placeholder="e.g.: 3600"
                  />
                </div>
              </div>

              {/* Lecture Code ID Field */}
              <div className="border-t pt-4 mt-4">
                <label className="block text-sm font-medium mb-2 flex items-center gap-2 text-zinc-300">
                  <Key className="w-4 h-4 text-blue-600" />
                   Lecture Code (Lecture ID)
                </label>
                <input
                  type="text"
                  value={videoLectureCodeId}
                  onChange={(e) => setVideoLectureCodeId(e.target.value.toUpperCase())}
                  className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500 font-mono"
                   placeholder="e.g.: LEC-001, UNIT-5-VID-1"
                />
                <p className="text-xs text-zinc-500 mt-1">
                   A custom lecture code used to generate access codes for students (recommended format: LEC-001)
                </p>
                {videoLectureCodeId && (
                  <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                       <strong>Code:</strong> <span className="font-mono">{videoLectureCodeId}</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleSaveVideo}
                  disabled={submitting || !videoTitle.trim() || !videoUrl.trim()}
                  className="flex-1"
                >
                  {submitting ? "Saving..." : (editingVideo ? "Update" : "Add")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowVideoModal(false)}
                  className="flex-1"
                >
                   Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* File Modal */}
      {showFileModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <CardTitle>
                {editingFile ? "Edit File" : "Add New File"}
              </CardTitle>
              <CardDescription>
                 Enter file details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   File Title *
                 </label>
                 <input
                   type="text"
                   value={fileTitle}
                   onChange={(e) => setFileTitle(e.target.value)}
                   className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                    placeholder="Enter file title"
                 />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   File Description
                 </label>
                 <Textarea
                   value={fileDescription}
                   onChange={(e) => setFileDescription(e.target.value)}
                    placeholder="Enter file description (optional)"
                   rows={3}
                   className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:ring-indigo-500"
                 />
              </div>

              {!editingFile && (
                <div>
                  <label className="block text-sm font-medium mb-2 text-zinc-300">
                     Choose File *
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip,.rar"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full p-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 rounded-lg focus:ring-indigo-500"
                  />
                  <p className="text-xs text-zinc-500 mt-1">
                     Supported formats: PDF, Word, PowerPoint, Excel, Text, ZIP
                  </p>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  onClick={handleSaveFile}
                  disabled={submitting || !fileTitle.trim() || (!selectedFile && !editingFile)}
                  className="flex-1"
                >
                  {submitting ? "Saving..." : (editingFile ? "Update" : "Add")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowFileModal(false)}
                  className="flex-1"
                >
                   Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Review Modal */}
      {showReviewForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Course Review</CardTitle>
              <CardDescription>
                Share your review to help other students
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Rating
                 </label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setReviewRating(star)}
                      className="focus:outline-none"
                    >
                      <Star
                        className={`w-8 h-8 ${
                          star <= reviewRating
                            ? "text-yellow-400 fill-current"
                            : "text-gray-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">
                   Comment (optional)
                 </label>
                 <Textarea
                   value={reviewComment}
                   onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share your experience with the course..."
                   rows={3}
                   className="bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:ring-indigo-500"
                 />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleSubmitReview}
                  disabled={submitting}
                  className="flex-1"
                >
                  {submitting ? "Submitting..." : "Submit Review"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowReviewForm(false)}
                  className="flex-1"
                >
                   Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </React.Fragment>
  </div>
);
}
