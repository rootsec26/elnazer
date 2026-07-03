import React, { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "../ui";
import { Video, Plus, Edit, Trash2, Play, CheckCircle, Clock, RotateCcw } from "lucide-react";
import type { CourseVideo } from "./types";
import { openSecureLink } from "../../utils/sanitize";
import { useProgressTracking } from "../../hooks/useProgressTracking";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

interface CourseVideosSectionProps {
  videos: CourseVideo[];
  courseId: string;
  isInstructor: boolean;
  isEnrolled?: boolean;
  onAddVideo: () => void;
  onEditVideo: (video: CourseVideo) => void;
  onDeleteVideo: (videoId: string) => void;
}

interface VideoProgress {
  video_id: string;
  progress_percentage: number;
  is_completed: boolean;
  watched_duration: number;
}

function VideoCard({
  video,
  isInstructor,
  isEnrolled,
  progress,
  courseId,
  onEdit,
  onDelete,
  isArabic,
  onProgressUpdate,
}: {
  video: CourseVideo;
  isInstructor: boolean;
  isEnrolled?: boolean;
  progress?: VideoProgress;
  courseId: string;
  onEdit: () => void;
  onDelete: () => void;
  isArabic: boolean;
  onProgressUpdate?: () => void;
}) {
  const { markVideoComplete } = useProgressTracking();
  const { user } = useAuth();
  const [isMarkingComplete, setIsMarkingComplete] = useState(false);

  const handleWatchClick = () => {
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    openSecureLink(video.video_url);
    // Track video start
    if (isEnrolled && video.duration) {
      setTimeout(() => {
        onProgressUpdate?.();
      }, 5000); // Update progress after 5 seconds of watching
    }
  };

  const handleMarkComplete = async () => {
    if (!isEnrolled || !video.duration) return;
    
    setIsMarkingComplete(true);
    await markVideoComplete(courseId, video.id, video.duration);
    onProgressUpdate?.();
    setIsMarkingComplete(false);
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const isCompleted = progress?.is_completed;
  const progressPercentage = progress?.progress_percentage || 0;

  return (
    <div className={`border rounded-lg p-4 transition-all duration-300 ${
      isCompleted 
        ? "border-green-500/30 bg-green-50/5 dark:bg-green-900/10" 
        : "border-gray-200 dark:border-gray-700 hover:shadow-md"
    }`}>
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
                <Badge variant="gold" className="text-xs">
                  ✓ Completed
                </Badge>
              )}
            </div>
            {isInstructor && (
              <div className="flex gap-1 ml-2">
                <Button size="sm" variant="outline" onClick={onEdit}>
                  <Edit className="w-3 h-3" />
                </Button>
                <Button size="sm" variant="destructive" onClick={onDelete}>
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            )}
          </div>
          
          {video.description && (
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
              {video.description}
            </p>
          )}
          
          {video.duration && (
            <div className="flex items-center gap-2 mt-2">
              <Clock className="w-3 h-3 text-gray-400" />
              <p className="text-xs text-gray-400">
                {formatDuration(video.duration)}
              </p>
              {progress?.watched_duration > 0 && (
                <span className="text-xs text-blue-400">
                  (Watched {formatDuration(progress.watched_duration)})
                </span>
              )}
            </div>
          )}

          {/* Progress Bar */}
          {isEnrolled && !isCompleted && progressPercentage > 0 && (
            <div className="mt-3">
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
              onClick={handleWatchClick}
              className={isCompleted ? "bg-green-600 hover:bg-green-700" : ""}
            >
              <Play className="w-4 h-4 ml-1" />
              {isCompleted ? "Rewatch" : "Watch"}
            </Button>
            
            {isEnrolled && !isCompleted && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleMarkComplete}
                disabled={isMarkingComplete}
              >
                <CheckCircle className="w-4 h-4 ml-1" />
                {isMarkingComplete ? "Processing..." : "Watched"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CourseVideosSection({
  videos,
  courseId,
  isInstructor,
  isEnrolled = false,
  onAddVideo,
  onEditVideo,
  onDeleteVideo,
}: CourseVideosSectionProps) {
  const [videoProgress, setVideoProgress] = useState<Map<string, VideoProgress>>(new Map());
  const [loading, setLoading] = useState(false);
  
  const arabicVideos = videos.filter((v) => v.language === "ar");
  const englishVideos = videos.filter((v) => v.language === "en");

  // Fetch video progress for enrolled students
  const fetchProgress = async () => {
    if (!isEnrolled || videos.length === 0) return;
    
    try {
      const { getCurrentUser } = await import('../../hooks/useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const videoIds = videos.map(v => v.id);
      
      const { data, error } = await supabase
        .from('lecture_progress')
        .select('video_id, progress_percentage, is_completed, watched_duration')
        .eq('student_id', user.id)
        .in('video_id', videoIds);

      if (error) throw error;

      const progressMap = new Map<string, VideoProgress>();
      data?.forEach((progress: VideoProgress) => {
        progressMap.set(progress.video_id, progress);
      });
      
      setVideoProgress(progressMap);
    } catch (err) {
      console.error('Error fetching video progress:', err);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, [isEnrolled, videos.length]);

  // Calculate overall progress stats
  const completedCount = videos.filter(v => videoProgress.get(v.id)?.is_completed).length;
  const overallProgress = videos.length > 0 
    ? Math.round((completedCount / videos.length) * 100) 
    : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center">
            <Video className="w-5 h-5 ml-2 text-red-600" />
            Course Videos
          </CardTitle>
          {isInstructor && (
            <Button
              size="sm"
              onClick={onAddVideo}
              className="flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
               Add Video
            </Button>
          )}
        </div>
        
        {/* Progress Stats for Enrolled Students */}
        {isEnrolled && videos.length > 0 && (
          <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {completedCount} of {videos.length} videos completed
              </span>
              <Badge variant={overallProgress >= 80 ? "gold" : "outline"}>
                {overallProgress}%
              </Badge>
            </div>
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 rounded-full transition-all duration-700"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {videos.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No videos available for this course yet
          </p>
        ) : (
          <div className="space-y-6">
            {/* Arabic Videos */}
            {arabicVideos.length > 0 && (
              <div>
                <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-sm ml-2">
                     Arabic
                   </span>
                   Arabic Videos
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {arabicVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isInstructor={isInstructor}
                      isEnrolled={isEnrolled}
                      progress={videoProgress.get(video.id)}
                      courseId={courseId}
                      onEdit={() => onEditVideo(video)}
                      onDelete={() => onDeleteVideo(video.id)}
                      onProgressUpdate={fetchProgress}
                      isArabic={true}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* English Videos */}
            {englishVideos.length > 0 && (
              <div>
                <h4 className="text-md font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm ml-2">
                    English
                  </span>
                   English Videos
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {englishVideos.map((video) => (
                    <VideoCard
                      key={video.id}
                      video={video}
                      isInstructor={isInstructor}
                      isEnrolled={isEnrolled}
                      progress={videoProgress.get(video.id)}
                      courseId={courseId}
                      onEdit={() => onEditVideo(video)}
                      onDelete={() => onDeleteVideo(video.id)}
                      onProgressUpdate={fetchProgress}
                      isArabic={false}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
