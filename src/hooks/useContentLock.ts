import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface ContentLockStatus {
  hasAccess: boolean;
  lockReason: string | null;
  loading: boolean;
}

interface ContentProgress {
  is_completed: boolean;
  completion_percentage: number;
  quiz_score: number | null;
}

export function useContentLock() {
  const { user } = useAuth();

  const checkAccess = useCallback(async (
    contentType: 'video' | 'quiz',
    contentId: string,
    courseId: string
  ): Promise<ContentLockStatus> => {
    if (!user) {
      return { hasAccess: true, lockReason: null, loading: false };
    }

    try {
      const { data, error } = await supabase.rpc('check_content_access', {
        p_user_id: user.id,
        p_content_type: contentType,
        p_content_id: contentId,
        p_course_id: courseId,
      });

      if (error) {
        console.error('Error checking content access:', error);
        return { hasAccess: true, lockReason: null, loading: false };
      }

      return {
        hasAccess: data?.has_access ?? true,
        lockReason: data?.lock_reason ?? null,
        loading: false,
      };
    } catch (error) {
      console.error('Error checking content access:', error);
      return { hasAccess: true, lockReason: null, loading: false };
    }
  }, [user]);

  const updateProgress = useCallback(async (
    contentType: 'video' | 'quiz',
    contentId: string,
    courseId: string,
    completionPercentage?: number,
    quizScore?: number
  ): Promise<ContentProgress | null> => {
    if (!user) return null;

    try {
      const { data, error } = await supabase.rpc('update_content_progress', {
        p_user_id: user.id,
        p_content_type: contentType,
        p_content_id: contentId,
        p_course_id: courseId,
        p_completion_percentage: completionPercentage ?? null,
        p_quiz_score: quizScore ?? null,
      });

      if (error) {
        console.error('Error updating content progress:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error updating content progress:', error);
      return null;
    }
  }, [user]);

  const getProgress = useCallback(async (
    contentType: 'video' | 'quiz',
    contentId: string
  ): Promise<ContentProgress | null> => {
    if (!user) return null;

    try {
      const { data, error } = await supabase
        .from('content_progress')
        .select('is_completed, completion_percentage, quiz_score')
        .eq('user_id', user.id)
        .eq('content_type', contentType)
        .eq('content_id', contentId)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error getting content progress:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error getting content progress:', error);
      return null;
    }
  }, [user]);

  const checkRestriction = useCallback(async (
    contentType: string,
    contentId: string
  ): Promise<{ isBlocked: boolean; message: string | null }> => {
    if (!user) {
      return { isBlocked: false, message: null };
    }

    try {
      const { data, error } = await supabase
        .from('user_content_restrictions')
        .select('is_blocked')
        .eq('user_id', user.id)
        .eq('content_id', contentId)
        .eq('content_type', contentType)
        .maybeSingle();

      if (error) {
        console.error('Error checking content restriction:', error);
        return { isBlocked: false, message: null };
      }

      if (data?.is_blocked) {
        return {
          isBlocked: true,
          message: 'Access to this specific lesson has been restricted by Admin.',
        };
      }

      return { isBlocked: false, message: null };
    } catch (error) {
      console.error('Error checking content restriction:', error);
      return { isBlocked: false, message: null };
    }
  }, [user]);

  return {
    checkAccess,
    updateProgress,
    getProgress,
    checkRestriction,
  };
}

export function useVideoProgress(
  videoId: string,
  courseId: string,
  onProgress?: (percentage: number) => void
) {
  const { user } = useAuth();
  const [lastSavedPercentage, setLastSavedPercentage] = useState(0);

  const handleProgress = useCallback(async (percentage: number) => {
    if (!user || !courseId) return;

    // Only save at 5% intervals to reduce DB writes
    const roundedPercentage = Math.floor(percentage / 5) * 5;
    if (roundedPercentage <= lastSavedPercentage) return;

    setLastSavedPercentage(roundedPercentage);

    try {
      await supabase.rpc('update_content_progress', {
        p_user_id: user.id,
        p_content_type: 'video',
        p_content_id: videoId,
        p_course_id: courseId,
        p_completion_percentage: roundedPercentage,
        p_quiz_score: null,
      });

      onProgress?.(roundedPercentage);
    } catch (error) {
      console.error('Error saving video progress:', error);
    }
  }, [user, videoId, courseId, lastSavedPercentage, onProgress]);

  return { handleProgress };
}
