import { useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from 'react-hot-toast';

export interface ProgressUpdate {
  studentId: string;
  courseId: string;
  contentId: string;
  contentType: 'video' | 'summary';
  progressPercentage: number;
  watchedSeconds: number;
  totalDuration?: number;
}

export function useProgressTracking() {
  // Update lecture progress
  const updateProgress = useCallback(async ({
    courseId,
    contentId,
    contentType,
    progressPercentage,
    watchedSeconds,
    totalDuration
  }: Omit<ProgressUpdate, 'studentId'>) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return false;

      const { error } = await supabase.rpc('update_lecture_progress', {
        p_student_id: user.id,
        p_course_id: courseId,
        p_content_id: contentId,
        p_content_type: contentType,
        p_progress_percentage: Math.min(100, Math.max(0, progressPercentage)),
        p_watched_seconds: watchedSeconds,
        p_total_duration: totalDuration
      });

      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Error updating progress:', err);
      return false;
    }
  }, []);

  // Track video progress with time updates
  const trackVideoProgress = useCallback(async (
    courseId: string,
    videoId: string,
    currentTime: number,
    duration: number
  ) => {
    if (!duration || duration <= 0) return;

    const progressPercentage = Math.round((currentTime / duration) * 100);
    
    await updateProgress({
      courseId,
      contentId: videoId,
      contentType: 'video',
      progressPercentage,
      watchedSeconds: Math.round(currentTime),
      totalDuration: Math.round(duration)
    });
  }, [updateProgress]);

  // Mark video as completed
  const markVideoComplete = useCallback(async (
    courseId: string,
    videoId: string,
    duration: number
  ) => {
    const success = await updateProgress({
      courseId,
      contentId: videoId,
      contentType: 'video',
      progressPercentage: 100,
      watchedSeconds: Math.round(duration),
      totalDuration: Math.round(duration)
    });

    if (success) {
      toast.success('Lecture completed! +10 points', {
        duration: 3000,
        icon: '📚'
      });
    }

    return success;
  }, [updateProgress]);

  // Track summary reading progress
  const trackSummaryProgress = useCallback(async (
    courseId: string,
    summaryId: string,
    readPercentage: number
  ) => {
    await updateProgress({
      courseId,
      contentId: summaryId,
      contentType: 'summary',
      progressPercentage: readPercentage,
      watchedSeconds: 0
    });
  }, [updateProgress]);

  // Mark summary as completed
  const markSummaryComplete = useCallback(async (
    courseId: string,
    summaryId: string
  ) => {
    const success = await updateProgress({
      courseId,
      contentId: summaryId,
      contentType: 'summary',
      progressPercentage: 100,
      watchedSeconds: 0
    });

    if (success) {
      toast.success('Summary completed! +10 points', {
        duration: 3000,
        icon: '📖'
      });
    }

    return success;
  }, [updateProgress]);

  // Get progress for specific content
  const getContentProgress = useCallback(async (
    contentId: string,
    contentType: 'video' | 'summary'
  ) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from('lecture_progress')
        .select('*')
        .eq('student_id', user.id)
        .eq(contentType === 'video' ? 'video_id' : 'summary_id', contentId)
        .single();

      if (error) return null;
      return data;
    } catch (err) {
      console.error('Error fetching content progress:', err);
      return null;
    }
  }, []);

  return {
    updateProgress,
    trackVideoProgress,
    markVideoComplete,
    trackSummaryProgress,
    markSummaryComplete,
    getContentProgress
  };
}
