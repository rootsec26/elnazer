import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { queryCache, cacheKeys, cacheTTL } from '../lib/queryCache';

// ---------- Types ----------
export interface QuizScore {
  quiz_id: string;
  score: number;
  taken_at: string;
}
export interface StudentAnalytics {
  student_id: string;
  full_name: string | null;
  avatar_url: string | null;
  points: number;
  level: number;
  total_study_minutes: number;
  streak_days: number;
  active_courses: number;
  completed_lectures: number;
  total_quizzes_taken: number;
  average_quiz_score: number;
  best_quiz_score: number;
  recent_quiz_scores: QuizScore[] | null;
  achievements_count: number;
}
export interface CourseProgress {
  enrollment_id: string;
  student_id: string;
  course_id: string;
  enrollment_status: string;
  course_title: string;
  instructor_id: string;
  instructor_name: string | null;
  total_videos: number;
  total_summaries: number;
  total_content: number;
  completed_videos: number;
  completed_summaries: number;
  completed_content: number;
  progress_percentage: number;
  total_study_seconds: number;
  enrolled_at: string;
}
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string | null;
  points_reward: number;
  condition_type: string;
  condition_value: number;
  earned_at?: string;
}
export interface RemainingLectures {
  course_title: string;
  total_lectures: number;
  completed_lectures: number;
  remaining_lectures: number;
  progress_percentage: number;
}

// Safe defaults so consumers never read undefined numeric/array properties
const EMPTY_ANALYTICS: StudentAnalytics = {
  student_id: '',
  full_name: null,
  avatar_url: null,
  points: 0,
  level: 1,
  total_study_minutes: 0,
  streak_days: 0,
  active_courses: 0,
  completed_lectures: 0,
  total_quizzes_taken: 0,
  average_quiz_score: 0,
  best_quiz_score: 0,
  recent_quiz_scores: [],
  achievements_count: 0,
};

// ---------- Hook ----------
export function useStudentAnalytics() {
  const [analytics, setAnalytics] = useState<StudentAnalytics | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Store the authenticated user once – avoids multiple concurrent getUser calls
  const [authUser, setAuthUser] = useState<any>(null);

  // ----- Fetch Functions -----
  const fetchAnalytics = useCallback(async (skipCache = false) => {
    try {
      if (!authUser?.id) return; // no user → abort
      const cacheKey = cacheKeys.analytics(authUser.id);

      // Try cache first (unless we explicitly skip it)
      if (!skipCache) {
        const cached = queryCache.get<StudentAnalytics>(cacheKey);
        if (cached) {
          setAnalytics(cached);
          setLoading(false);
          return;
        }
      }

      const { data, error: fetchError } = await supabase
        .from('student_notes_summary')
        .select('*')
        .eq('student_id', authUser.id)
        .maybeSingle();

      if (fetchError) throw fetchError;
      // Merge over safe defaults so partial/missing DB columns never surface
      // as undefined to consumers (prevents NaN/undefined render crashes).
      const safeAnalytics = data ? { ...EMPTY_ANALYTICS, ...data } : null;
      setAnalytics(safeAnalytics);
      queryCache.set(cacheKey, safeAnalytics, cacheTTL.analytics);
    } catch (err) {
      console.error('Error fetching student analytics:', err);
      setError('Failed to load analytics data');
    } finally {
      setLoading(false);
    }
  }, [authUser]);

  const fetchCourseProgress = useCallback(async () => {
    try {
      if (!authUser?.id) return;
      const { data, error: fetchError } = await supabase
        .from('course_enrollment_progress')
        .select('*')
        .eq('student_id', authUser.id)
        .order('enrolled_at', { ascending: false });

      if (fetchError) throw fetchError;
      setCourseProgress(data || []);
    } catch (err) {
      console.error('Error fetching course progress:', err);
    }
  }, [authUser]);

  const fetchAchievements = useCallback(async () => {
    try {
      if (!authUser?.id) return;

      const { data: allAchievements, error: achievementsError } = await supabase
        .from('achievements')
        .select('*')
        .order('points_reward', { ascending: true });

      if (achievementsError) throw achievementsError;

      const { data: earnedAchievements, error: earnedError } = await supabase
        .from('student_achievements')
        .select('achievement_id, earned_at')
        .eq('student_id', authUser.id);

      if (earnedError) throw earnedError;

      const earnedMap = new Map(
        earnedAchievements?.map((a: any) => [a.achievement_id, a.earned_at]) || []
      );

      const achievementsWithStatus = allAchievements?.map((a: any) => ({
        ...a,
        earned_at: earnedMap.get(a.id),
      })) || [];

      setAchievements(achievementsWithStatus);
    } catch (err) {
      console.error('Error fetching achievements:', err);
    }
  }, [authUser]);

  const getRemainingLectures = useCallback(
    async (courseId: string): Promise<RemainingLectures | null> => {
      if (!authUser?.id) return null;
      const { data, error: fetchError } = await supabase.rpc(
        'get_student_course_remaining',
        { p_student_id: authUser.id, p_course_id: courseId }
      );
      if (fetchError) throw fetchError;
      return data?.[0] || null;
    },
    [authUser]
  );

  // ----- Refresh all data -----
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      // Run sequentially to avoid concurrent auth calls
      await fetchAnalytics(true);
      await fetchCourseProgress();
      await fetchAchievements();
    } catch (err) {
      console.error('Error refreshing analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchAnalytics, fetchCourseProgress, fetchAchievements]);

  // ----- Initialise authenticated user once on mount -----
  useEffect(() => {
    const initUser = async () => {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      setAuthUser(user || null);
    };
    initUser();
  }, []);

  // Load data whenever the user becomes available
  useEffect(() => {
    if (!authUser) return;
    fetchAnalytics();
    fetchCourseProgress();
    fetchAchievements();
  }, [authUser, fetchAnalytics, fetchCourseProgress, fetchAchievements]);

  // ---------- Return ----------
  return {
    analytics,
    courseProgress,
    achievements,
    loading,
    error,
    refresh,
    getRemainingLectures,
  };
}
