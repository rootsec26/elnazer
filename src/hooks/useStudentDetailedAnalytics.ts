import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface QuizAttemptDetail {
  quiz_id: string;
  quiz_title: string;
  score: number;
  total_questions: number;
  percentage: number;
  passed: boolean;
  finished_at: string | null;
}

export interface UnopenedQuiz {
  id: string;
  title: string;
}

export interface VideoDetail {
  video_id: string;
  video_title: string;
  course_id: string;
  is_completed: boolean;
  progress_seconds: number;
  last_watched_at: string | null;
}

export interface UnopenedVideo {
  id: string;
  title: string;
  course_id: string;
}

export interface StudentAggregateStats {
  user_id: string;
  total_quizzes_taken: number;
  average_quiz_score: number;
  total_videos_watched: number;
  videos_in_progress: number;
  total_files_opened: number;
}

export interface StudentDetailedAnalytics {
  quizStats: {
    totalAvailable: number;
    totalTaken: number;
    averageScore: number;
    missedQuizzes: number;
    passedCount: number;
    failedCount: number;
    details: QuizAttemptDetail[];
    unopened: UnopenedQuiz[];
  };
  videoStats: {
    totalAvailable: number;
    totalWatched: number;
    totalInProgress: number;
    watchRate: number;
    details: VideoDetail[];
    unopened: UnopenedVideo[];
  };
  fileStats: {
    totalAvailable: number;
    totalOpened: number;
    openRate: number;
  };
}

const PASS_THRESHOLD = 60;

export function useStudentDetailedAnalytics() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDetailedAnalytics = useCallback(async (studentId: string): Promise<StudentDetailedAnalytics | null> => {
    setLoading(true);
    setError(null);

    try {
      const [
        quizAttemptsResult,
        publishedQuizzesResult,
        videoProgressResult,
        allVideosResult,
        fileAnalyticsResult,
        allFilesResult,
      ] = await Promise.all([
        supabase
          .from('quiz_attempts')
          .select('id, quiz_id, score, total_questions, percentage_score, finished_at')
          .eq('user_id', studentId)
          .not('finished_at', 'is', null)
          .order('finished_at', { ascending: false }),
        supabase
          .from('quizzes')
          .select('id, title')
          .eq('status', 'published'),
        supabase
          .from('video_progress')
          .select('video_id, course_id, is_completed, progress_seconds, last_watched_at')
          .eq('user_id', studentId),
        supabase
          .from('course_videos')
          .select('id, title, course_id'),
        supabase
          .from('analytics')
          .select('content_id, created_at')
          .eq('user_id', studentId)
          .eq('action_type', 'download')
          .eq('content_type', 'file'),
        supabase
          .from('course_files')
          .select('id'),
      ]);

      if (quizAttemptsResult.error) throw quizAttemptsResult.error;
      if (publishedQuizzesResult.error) throw publishedQuizzesResult.error;
      if (videoProgressResult.error) throw videoProgressResult.error;
      if (allVideosResult.error) throw allVideosResult.error;
      if (fileAnalyticsResult.error) throw fileAnalyticsResult.error;
      if (allFilesResult.error) throw allFilesResult.error;

      const attempts = quizAttemptsResult.data || [];
      const allPublishedQuizzes = publishedQuizzesResult.data || [];
      const videoProgress = videoProgressResult.data || [];
      const allVideos = allVideosResult.data || [];
      const fileDownloads = fileAnalyticsResult.data || [];
      const allFiles = allFilesResult.data || [];

      const attemptedQuizIds = new Set(attempts.map(a => a.quiz_id));

      const quizDetails: QuizAttemptDetail[] = attempts.map(a => ({
        quiz_id: a.quiz_id,
        quiz_title: allPublishedQuizzes.find(q => q.id === a.quiz_id)?.title || 'Unknown Quiz',
        score: a.score,
        total_questions: a.total_questions,
        percentage: a.percentage_score ?? (a.total_questions > 0 ? (a.score / a.total_questions) * 100 : 0),
        passed: (a.percentage_score ?? (a.total_questions > 0 ? (a.score / a.total_questions) * 100 : 0)) >= PASS_THRESHOLD,
        finished_at: a.finished_at,
      }));

      const unopenedQuizzes = allPublishedQuizzes
        .filter(q => !attemptedQuizIds.has(q.id))
        .map(q => ({ id: q.id, title: q.title }));

      const avgScore = attempts.length > 0
        ? attempts.reduce((sum, a) => {
            const pct = a.percentage_score ?? (a.total_questions > 0 ? (a.score / a.total_questions) * 100 : 0);
            return sum + pct;
          }, 0) / attempts.length
        : 0;

      const videoIdsWithProgress = new Map(videoProgress.map(v => [v.video_id, v]));
      const videoDetails: VideoDetail[] = videoProgress.map(v => ({
        video_id: v.video_id,
        video_title: allVideos.find(cv => cv.id === v.video_id)?.title || 'Unknown Video',
        course_id: v.course_id,
        is_completed: v.is_completed,
        progress_seconds: v.progress_seconds,
        last_watched_at: v.last_watched_at,
      }));

      const unopenedVideos = allVideos
        .filter(v => !videoIdsWithProgress.has(v.id))
        .map(v => ({ id: v.id, title: v.title, course_id: v.course_id }));

      const uniqueFileDownloads = new Set(fileDownloads.map(f => f.content_id));

      return {
        quizStats: {
          totalAvailable: allPublishedQuizzes.length,
          totalTaken: attempts.length,
          averageScore: Math.round(avgScore * 100) / 100,
          missedQuizzes: allPublishedQuizzes.length - attempts.length,
          passedCount: quizDetails.filter(d => d.passed).length,
          failedCount: quizDetails.filter(d => !d.passed).length,
          details: quizDetails,
          unopened: unopenedQuizzes,
        },
        videoStats: {
          totalAvailable: allVideos.length,
          totalWatched: videoProgress.filter(v => v.is_completed).length,
          totalInProgress: videoProgress.filter(v => !v.is_completed && v.progress_seconds > 0).length,
          watchRate: allVideos.length > 0
            ? Math.round((videoProgress.filter(v => v.is_completed).length / allVideos.length) * 100)
            : 0,
          details: videoDetails,
          unopened: unopenedVideos,
        },
        fileStats: {
          totalAvailable: allFiles.length,
          totalOpened: uniqueFileDownloads.size,
          openRate: allFiles.length > 0
            ? Math.round((uniqueFileDownloads.size / allFiles.length) * 100)
            : 0,
        },
      };
    } catch (err: any) {
      console.error('Error fetching student detailed analytics:', err);
      setError(err.message || 'Failed to load detailed analytics');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAllStudentsAggregateStats = useCallback(async (): Promise<Map<string, StudentAggregateStats>> => {
    try {
      const [quizResult, videoResult, fileResult] = await Promise.all([
        supabase
          .from('quiz_attempts')
          .select('user_id, score, total_questions, percentage_score')
          .not('finished_at', 'is', null),
        supabase
          .from('video_progress')
          .select('user_id, is_completed'),
        supabase
          .from('analytics')
          .select('user_id, content_id')
          .eq('action_type', 'download')
          .eq('content_type', 'file'),
      ]);

      if (quizResult.error) throw quizResult.error;
      if (videoResult.error) throw videoResult.error;
      if (fileResult.error) throw fileResult.error;

      const statsMap = new Map<string, StudentAggregateStats>();

      const scoreSums = new Map<string, { count: number; sum: number }>();
      const quizData = quizResult.data || [];
      for (const q of quizData) {
        if (!statsMap.has(q.user_id)) {
          statsMap.set(q.user_id, {
            user_id: q.user_id,
            total_quizzes_taken: 0,
            average_quiz_score: 0,
            total_videos_watched: 0,
            videos_in_progress: 0,
            total_files_opened: 0,
          });
        }
        const s = statsMap.get(q.user_id)!;
        s.total_quizzes_taken++;

        if (!scoreSums.has(q.user_id)) {
          scoreSums.set(q.user_id, { count: 0, sum: 0 });
        }
        const acc = scoreSums.get(q.user_id)!;
        acc.count++;
        acc.sum += q.percentage_score ?? (q.total_questions > 0 ? (q.score / q.total_questions) * 100 : 0);
      }

      for (const [userId, acc] of scoreSums) {
        const s = statsMap.get(userId);
        if (s) {
          s.average_quiz_score = acc.sum / acc.count;
        }
      }

      const videoData = videoResult.data || [];
      for (const v of videoData) {
        const s = statsMap.get(v.user_id);
        if (s) {
          if (v.is_completed) s.total_videos_watched++;
          else s.videos_in_progress++;
        } else {
          statsMap.set(v.user_id, {
            user_id: v.user_id,
            total_quizzes_taken: 0,
            average_quiz_score: 0,
            total_videos_watched: v.is_completed ? 1 : 0,
            videos_in_progress: v.is_completed ? 0 : 1,
            total_files_opened: 0,
          });
        }
      }

      const fileData = fileResult.data || [];
      const fileCounts = new Map<string, Set<string>>();
      for (const f of fileData) {
        if (!fileCounts.has(f.user_id)) {
          fileCounts.set(f.user_id, new Set());
        }
        if (f.content_id) fileCounts.get(f.user_id)!.add(f.content_id);
      }
      for (const [uid, ids] of fileCounts) {
        const s = statsMap.get(uid);
        if (s) {
          s.total_files_opened = ids.size;
        } else {
          statsMap.set(uid, {
            user_id: uid,
            total_quizzes_taken: 0,
            average_quiz_score: 0,
            total_videos_watched: 0,
            videos_in_progress: 0,
            total_files_opened: ids.size,
          });
        }
      }

      return statsMap;
    } catch (err) {
      console.error('Error fetching aggregate stats:', err);
      return new Map();
    }
  }, []);

  const fetchTotalCounts = useCallback(async (): Promise<{
    totalQuizzes: number;
    totalVideos: number;
    totalFiles: number;
  }> => {
    try {
      const [qResult, vResult, fResult] = await Promise.all([
        supabase.from('quizzes').select('id', { count: 'exact', head: true }).eq('status', 'published'),
        supabase.from('course_videos').select('id', { count: 'exact', head: true }),
        supabase.from('course_files').select('id', { count: 'exact', head: true }),
      ]);
      return {
        totalQuizzes: qResult.count ?? 0,
        totalVideos: vResult.count ?? 0,
        totalFiles: fResult.count ?? 0,
      };
    } catch {
      return { totalQuizzes: 0, totalVideos: 0, totalFiles: 0 };
    }
  }, []);

  return {
    loading,
    error,
    fetchDetailedAnalytics,
    fetchAllStudentsAggregateStats,
    fetchTotalCounts,
  };
}
