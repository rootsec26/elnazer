import { useState, useRef } from "react";
import { Play, PlayCircle, Lock, Trash2, Plus, Upload, Link as LinkIcon, X } from "lucide-react";
import { getYouTubeVideoId, isYouTubeUrl } from "../../../utils/youtube";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/AuthContext";
import { toast } from "react-hot-toast";
import { uploadVideoToCloudinary } from "../../../utils/cloudinary";

interface CourseVideo {
  id: string;
  unit_id?: string;
  title: string;
  description: string | null;
  video_url: string;
  image_url?: string | null;
  language?: "ar" | "en";
  duration: number | null;
  order_index: number;
  secondary_level?: string | null;
  unit_name?: string | null;
  created_at: string;
}

interface VideosTabProps {
  unitId: string;
  levelName: string;
  videos: CourseVideo[];
  onVideoAdded: () => void;
  onVideoDeleted: () => void;
  contentAccessStatus: Record<string, { requiresCode: boolean }>;
  verifiedCodes: Set<string>;
  onProtectedAccess: (type: 'video', contentId: string, contentTitle: string, contentUrl?: string, onSuccess?: () => void) => void;
  contentLockStatus?: Record<string, { hasAccess: boolean; lockReason: string | null }>;
  contentProgress?: Record<string, { is_completed: boolean; completion_percentage: number; quiz_score: number | null }>;
  onVideoProgress?: (videoId: string, percentage: number) => void;
  // Optional props for course selection (used when adding content to courses)
  showCourseSelection?: boolean;
  courses?: { id: string; title: string }[];
  defaultContentTarget?: "unit" | "course";
  courseId?: string;
}

export default function VideosTab({
  unitId,
  levelName,
  videos,
  onVideoAdded,
  onVideoDeleted,
  contentAccessStatus,
  verifiedCodes,
  onProtectedAccess,
  contentLockStatus = {},
  contentProgress = {},
  onVideoProgress,
  showCourseSelection = false,
  courses = [],
  defaultContentTarget = "unit",
  courseId = ""
}: VideosTabProps) {
  const { user, isAdmin, adminRole } = useAuth();
  const isSuperAdmin = adminRole === "super_admin";
  const [showAddModal, setShowAddModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [videoUploadMode, setVideoUploadMode] = useState<"upload" | "url">("upload");
  const [uploadedVideoFileName, setUploadedVideoFileName] = useState("");
  const videoFileInputRef = useRef<HTMLInputElement>(null);
  const videoUrlRef = useRef("");

  const [newVideo, setNewVideo] = useState({
    title: "",
    description: "",
    video_url: "",
    image_url: "",
    language: "en" as "ar" | "en",
    lecture_code_id: ""
  });

  // Course selection state
  const [contentTarget, setContentTarget] = useState<"unit" | "course">(defaultContentTarget);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const videoUrl = await uploadVideoToCloudinary(file, (progress) => {
        setUploadProgress(progress);
      });

      videoUrlRef.current = videoUrl;
      setNewVideo((prev) => ({ ...prev, video_url: videoUrl }));
      setUploadedVideoFileName(file.name);
      toast.success("Video uploaded successfully!");
    } catch (error: any) {
      console.error("Error uploading video:", error);
      toast.error(`Failed to upload video: ${error?.message || "Unknown error"}`);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;

    const resolvedVideoUrl = videoUrlRef.current || newVideo.video_url;

    if (!resolvedVideoUrl || !resolvedVideoUrl.trim()) {
      toast.error("Please upload a video or provide a URL");
      return;
    }

    try {
      const payload = {
        ...newVideo,
        video_url: resolvedVideoUrl,
        secondary_level: contentTarget === "unit" ? levelName : null,
        unit_name: contentTarget === "unit" ? unitId : null,
        course_id: contentTarget === "course" ? (courseId || selectedCourseId || null) : null,
        lecture_code_id: newVideo.lecture_code_id || null,
        order_index: videos.length,
      };

      const { error } = await supabase.from("course_videos").insert([payload]);

      if (error) throw error;

      toast.success("Video added successfully");
      setShowAddModal(false);
      setNewVideo({ title: "", description: "", video_url: "", image_url: "", language: "en", lecture_code_id: "" });
      setVideoUploadMode("upload");
      setUploadedVideoFileName("");
      setContentTarget(defaultContentTarget);
      setSelectedCourseId("");
      onVideoAdded();
    } catch (error) {
      console.error("Error adding video:", error);
      toast.error("Failed to add video");
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!isSuperAdmin) return;
    if (!confirm("Are you sure you want to delete this video?")) return;

    try {
      const { error } = await supabase.from("course_videos").delete().eq("id", videoId);
      if (error) throw error;

      toast.success("Video deleted successfully");
      onVideoDeleted();
    } catch (error) {
      console.error("Error deleting video:", error);
      toast.error("Failed to delete video");
    }
  };

  const handleVideoClick = (video: CourseVideo) => {
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }

    const lockKey = `video-${video.id}`;
    const lockStatus = contentLockStatus[lockKey];
    
    if (lockStatus && !lockStatus.hasAccess) {
      toast.error(lockStatus.lockReason || 'Content is locked. Complete the previous content first.');
      return;
    }

    onProtectedAccess('video', video.id, video.title, video.video_url, () => {
      window.open(video.video_url, '_blank', 'noopener,noreferrer');
    });
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-4">
      {/* Add Video Button - Super Admin Only */}
      {isSuperAdmin && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add Video
          </button>
        </div>
      )}

      {videos.length === 0 ? (
        <div className="modern-card p-12 text-center">
          <PlayCircle className="w-16 h-16 text-slate-300 dark:text-slate-200 dark:text-slate-700 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground dark:text-white mb-2">
            No Videos Available
          </h3>
          <p className="text-slate-600 dark:text-muted-foreground dark:text-slate-400">
            Video lessons for this unit are being prepared.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {videos.map((video) => {
            const lockKey = `video-${video.id}`;
            const lockStatus = contentLockStatus[lockKey];
            const progress = contentProgress[lockKey];
            const isLocked = lockStatus && !lockStatus.hasAccess;
            const isCompleted = progress?.is_completed || false;
            const completionPercentage = progress?.completion_percentage || 0;

            return (
              <div key={video.id} className={`modern-card overflow-hidden group relative ${isLocked ? 'opacity-60' : ''}`}>
                {/* Delete Button - Super Admin Only */}
                {isSuperAdmin && (
                  <button
                    onClick={() => handleDeleteVideo(video.id)}
                    className="absolute top-3 right-3 p-2 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:bg-red-900/20 rounded-lg transition-colors z-10 bg-card/90 dark:bg-black/50"
                    title="Delete video"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                {/* Completion Badge */}
                {isCompleted && (
                  <div className="absolute top-3 left-3 z-10 bg-emerald-500 text-white text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1">
                    <span>✓</span> Completed
                  </div>
                )}

                {/* Lock Overlay */}
                {isLocked && (
                  <div className="absolute inset-0 bg-black/70 z-20 flex items-center justify-center cursor-not-allowed" onClick={() => {
                    toast.error(lockStatus?.lockReason || 'Content is locked');
                  }}>
                    <div className="text-center text-white">
                      <Lock className="w-12 h-12 mx-auto mb-2 opacity-80" />
                      <p className="text-sm font-medium">Complete previous content first</p>
                      <p className="text-xs text-gray-300 dark:text-slate-200 mt-1">Watch 85% or score 60% to unlock</p>
                    </div>
                  </div>
                )}

                <div 
                  className={`aspect-video bg-muted dark:bg-slate-900 relative video-protected-container overflow-hidden ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  onClick={() => !isLocked && handleVideoClick(video)}
                >
                  {/* Cover Image / YouTube Thumbnail */}
                  {video.image_url ? (
                    <img
                      src={video.image_url}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : video.video_url && isYouTubeUrl(video.video_url) ? (
                    <img
                      src={`https://img.youtube.com/vi/${getYouTubeVideoId(video.video_url)}/maxresdefault.jpg`}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover"
                      onError={(e) => {
                        const img = e.target as HTMLImageElement;
                        if (!img.src.includes("hqdefault")) {
                          const id = getYouTubeVideoId(video.video_url);
                          if (id) img.src = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
                        }
                      }}
                      loading="lazy"
                    />
                  ) : null}

                  {/* Dark Hover Overlay */}
                  {!isLocked && (
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-300" />
                  )}

                  {/* Play Button */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 group-hover:bg-white/30 shadow-lg shadow-black/20">
                      {contentAccessStatus[`video-${video.id}`]?.requiresCode && !verifiedCodes.has(`video-${video.id}`) ? (
                        <Lock className="w-8 h-8 text-white" />
                      ) : (
                        <Play className="w-8 h-8 text-white ml-0.5" />
                      )}
                    </div>
                  </div>

                  {/* Access Code Overlay */}
                  {contentAccessStatus[`video-${video.id}`]?.requiresCode && !verifiedCodes.has(`video-${video.id}`) && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <div className="text-center text-white">
                        <Lock className="w-12 h-12 mx-auto mb-2 opacity-80" />
                        <p className="text-sm">Access Code Required</p>
                      </div>
                    </div>
                  )}

                  {/* Duration Badge */}
                  {video.duration && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                      {formatDuration(video.duration)}
                    </div>
                  )}

                  {/* Progress Bar */}
                  {completionPercentage > 0 && !isCompleted && (
                    <div className="absolute bottom-0 left-0 right-0 bg-black/50 p-2">
                      <div className="w-full bg-gray-600 rounded-full h-1.5">
                        <div 
                          className="bg-brand-gold h-1.5 rounded-full transition-all" 
                          style={{ width: `${completionPercentage}%` }}
                        />
                      </div>
                      <p className="text-xs text-white text-center mt-1">{Math.round(completionPercentage)}% watched</p>
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <h3 className={`font-semibold mb-1 transition-colors ${isLocked ? 'text-gray-400 dark:text-muted-foreground' : 'text-slate-900 dark:text-foreground dark:text-white group-hover:text-brand-blue'}`}>
                    {video.title}
                  </h3>
                  {video.description && video.description !== "No description provided" && (
                    <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 line-clamp-2">
                      {video.description}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className={`px-2 py-1 rounded ${video.language === "ar" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400"}`}>
                      {video.language === "ar" ? "Arabic" : "English"}
                    </span>
                    <span>•</span>
                    <span>{new Date(video.created_at).toLocaleDateString()}</span>
                    {isCompleted && (
                      <>
                        <span>•</span>
                        <span className="text-emerald-500 dark:text-emerald-400 font-medium">✓ Done</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Video Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-brand-navy/80 flex items-center justify-center z-50 p-4">
          <div className="bg-card dark:bg-slate-900 rounded-xl max-w-md w-full p-6 shadow-2xl border border-border dark:border-slate-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-foreground dark:text-white">Add New Video</h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setVideoUploadMode("upload");
                  setUploadedVideoFileName("");
                }}
                className="p-2 hover:bg-muted dark:hover:bg-slate-800 rounded-lg text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddVideo} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={newVideo.title}
                  onChange={(e) => setNewVideo({ ...newVideo, title: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  placeholder="e.g., Lesson 1: Introduction"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">Description</label>
                <textarea
                  value={newVideo.description}
                  onChange={(e) => setNewVideo({ ...newVideo, description: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  rows={2}
                  placeholder="Brief description..."
                />
              </div>
              <div className="space-y-3">
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200">Video Source</label>
                <div className="inline-flex h-10 items-center justify-center rounded-lg bg-muted/50 dark:bg-slate-800/50 p-1 border border-border/60 dark:border-slate-700/60 w-full">
                  <button
                    type="button"
                    onClick={() => setVideoUploadMode("upload")}
                    className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all flex-1 ${
                      videoUploadMode === "upload"
                        ? "bg-gold/15 text-gold border border-gold/30 shadow-lg shadow-gold/10"
                        : "text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 hover:bg-muted/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Upload from Device
                  </button>
                  <button
                    type="button"
                    onClick={() => setVideoUploadMode("url")}
                    className={`inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-all flex-1 ${
                      videoUploadMode === "url"
                        ? "bg-gold/15 text-gold border border-gold/30 shadow-lg shadow-gold/10"
                        : "text-muted-foreground dark:text-slate-400 hover:text-slate-700 dark:hover:text-muted-foreground dark:hover:text-slate-200 hover:bg-muted/50 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <LinkIcon className="w-4 h-4 mr-2" />
                    External Video URL
                  </button>
                </div>

                {videoUploadMode === "upload" && (
                  <div className="space-y-2">
                    <input
                      type="file"
                      accept="video/*"
                      onChange={handleVideoFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => videoFileInputRef.current?.click()}
                      disabled={isUploading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-6 border-2 border-dashed border-slate-300 dark:border-white/15 dark:border-slate-600 rounded-lg text-sm font-medium text-muted-foreground dark:text-slate-400 hover:border-gold/50 hover:text-gold dark:hover:border-gold/50 dark:hover:text-gold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Upload className="w-5 h-5" />
                      Choose Video File from Device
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
                    {uploadedVideoFileName && !isUploading && (
                      <div className="flex items-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-500/10 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 dark:border-emerald-800 rounded-lg">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-sm text-emerald-600 dark:text-emerald-400 dark:text-emerald-400 font-medium truncate flex-1">{uploadedVideoFileName}</span>
                        <span className="text-xs text-emerald-500/70 dark:text-emerald-400/70 dark:text-emerald-500/70">Uploaded</span>
                      </div>
                    )}
                  </div>
                )}

                {videoUploadMode === "url" && (
                  <div>
                    <input
                      type="url"
                      required={videoUploadMode === "url"}
                      value={newVideo.video_url}
                      onChange={(e) => setNewVideo({ ...newVideo, video_url: e.target.value })}
                      className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                      placeholder="https://youtube.com/... or https://drive.google.com/..."
                    />
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">Cover Image URL (optional)</label>
                <input
                  type="text"
                  value={newVideo.image_url}
                  onChange={(e) => setNewVideo({ ...newVideo, image_url: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  placeholder="https://example.com/video-cover.jpg"
                />
                <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">Paste an external image link. Empty = no image.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">Language</label>
                <select
                  value={newVideo.language}
                  onChange={(e) => setNewVideo({ ...newVideo, language: e.target.value as "ar" | "en" })}
                  className="w-full px-3 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 dark:text-slate-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                >
                  <option value="en" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">English</option>
                  <option value="ar" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Arabic</option>
                </select>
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

              <div>
                <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
                  Lecture Code ID <span className="text-zinc-500 dark:text-muted-foreground">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={newVideo.lecture_code_id}
                  onChange={(e) => setNewVideo({ ...newVideo, lecture_code_id: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-950/50 backdrop-blur-sm border border-zinc-800 text-zinc-100 dark:text-slate-200 placeholder-zinc-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  placeholder="e.g., LEC-001, UNIT-5-VID-1"
                />
              </div>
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
                  Add Video
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}