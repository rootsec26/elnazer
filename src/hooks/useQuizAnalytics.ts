import { useState, useCallback, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface CategoryBreakdown {
  category_name: string;
  category_color: string;
  category_icon: string;
  total_questions: number;
  correct_answers: number;
  accuracy_percentage: number;
  sub_categories: string[];
}

export interface WeakPoint {
  category: string;
  sub_category: string;
  accuracy: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  suggestion: string;
  unit_reference: string | null;
}

export interface Strength {
  category: string;
  sub_category: string;
  accuracy: number;
}

export interface TimeAnalysis {
  total_seconds: number;
  average_per_question: number;
  fastest_answer_seconds: number;
  slowest_answer_seconds: number;
}

export interface QuizPerformanceReport {
  attempt_id: string;
  student_id: string;
  quiz_id: string;
  overall: {
    score: number;
    total_questions: number;
    percentage: number;
    time_taken_minutes: number;
  };
  category_breakdown: CategoryBreakdown[];
  weak_points: WeakPoint[];
  strengths: Strength[];
  time_analysis: TimeAnalysis;
  improvement_tips: string[];
}

export interface PerformanceTrend {
  date: string;
  quizzes_taken: number;
  avg_score: number;
  best_category: string;
  weakest_category: string;
}

export interface StudentWeakPoint {
  id: string;
  category_name: string;
  category_color: string;
  category_icon: string;
  sub_category: string | null;
  unit_reference: string | null;
  total_attempts: number;
  correct_answers: number;
  accuracy_percentage: number;
  priority_level: 'low' | 'medium' | 'high' | 'critical';
  suggested_review: string | null;
  last_attempt_date: string;
}

export function useQuizAnalytics() {
  const [report, setReport] = useState<QuizPerformanceReport | null>(null);
  const [trends, setTrends] = useState<PerformanceTrend[]>([]);
  const [weakPoints, setWeakPoints] = useState<StudentWeakPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch detailed performance report for an attempt
  const fetchPerformanceReport = useCallback(async (attemptId: string) => {
    setLoading(true);
    setError(null);
    
    try {
      const { data, error: fetchError } = await supabase
        .rpc('get_quiz_performance_report', {
          p_attempt_id: attemptId
        });

      if (fetchError) throw fetchError;
      
      setReport(data);
      return data;
    } catch (err) {
      console.error('Error fetching performance report:', err);
      setError('Failed to load performance report');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch student performance trends
  const fetchPerformanceTrends = useCallback(async (daysBack: number = 30) => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const { data, error } = await supabase
        .rpc('get_student_performance_trends', {
          p_student_id: user.id,
          p_days_back: daysBack
        });

      if (error) throw error;
      setTrends(data || []);
    } catch (err) {
      console.error('Error fetching performance trends:', err);
    }
  }, []);

  // Fetch student's weak points
  const fetchWeakPoints = useCallback(async () => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('student_weak_points_summary')
        .select('*')
        .eq('student_id', user.id)
        .order('priority_level', { ascending: false })
        .order('accuracy_percentage', { ascending: true });

      if (error) throw error;
      setWeakPoints(data || []);
    } catch (err) {
      console.error('Error fetching weak points:', err);
    }
  }, []);

  // Record quiz attempt details
  const recordAttemptDetails = useCallback(async (
    attemptId: string,
    answers: Array<{
      questionId: string;
      selectedAnswer: number;
      isCorrect: boolean;
      timeSpentSeconds: number;
      confidenceLevel: 'low' | 'medium' | 'high';
    }>
  ) => {
    try {
      for (const answer of answers) {
        const { error } = await supabase
          .rpc('record_quiz_attempt_details', {
            p_attempt_id: attemptId,
            p_question_id: answer.questionId,
            p_selected_answer: answer.selectedAnswer,
            p_is_correct: answer.isCorrect,
            p_time_spent_seconds: answer.timeSpentSeconds,
            p_confidence_level: answer.confidenceLevel
          });

        if (error) throw error;
      }
    } catch (err) {
      console.error('Error recording attempt details:', err);
    }
  }, []);

  // Analyze weak points
  const analyzeWeakPoints = useCallback(async () => {
    try {
      const { getCurrentUser } = await import('./useCurrentUser');
      const user = await getCurrentUser();
      if (!user) return [];

      const { data, error } = await supabase
        .rpc('analyze_student_weak_points', {
          p_student_id: user.id
        });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('Error analyzing weak points:', err);
      return [];
    }
  }, []);

  // Mark weak point as resolved
  const resolveWeakPoint = useCallback(async (weakPointId: string) => {
    try {
      const { error } = await supabase
        .from('student_weak_points')
        .update({
          is_resolved: true,
          resolved_at: new Date().toISOString()
        })
        .eq('id', weakPointId);

      if (error) throw error;
      await fetchWeakPoints();
    } catch (err) {
      console.error('Error resolving weak point:', err);
    }
  }, [fetchWeakPoints]);

  // Get category color
  const getCategoryColor = useCallback((categoryName: string): string => {
    const colorMap: Record<string, string> = {
      'Grammar': '#3B82F6',
      'Vocabulary': '#10B981',
      'Reading Comprehension': '#F59E0B',
      'Listening': '#8B5CF6',
      'Writing': '#EC4899',
      'Speaking': '#14B8A6'
    };
    return colorMap[categoryName] || '#6B7280';
  }, []);

  // Get priority color
  const getPriorityColor = useCallback((priority: string): { bg: string; text: string; border: string } => {
    const colors: Record<string, { bg: string; text: string; border: string }> = {
      critical: { bg: 'bg-red-500/20', text: 'text-red-400', border: 'border-red-500/50' },
      high: { bg: 'bg-orange-500/20', text: 'text-orange-400', border: 'border-orange-500/50' },
      medium: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', border: 'border-yellow-500/50' },
      low: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/50' }
    };
    return colors[priority] || colors.medium;
  }, []);

  // Calculate improvement since last attempt
  const calculateImprovement = useCallback((currentScore: number, previousScore?: number) => {
    if (!previousScore) return null;
    const diff = currentScore - previousScore;
    return {
      difference: Math.abs(diff),
      isPositive: diff > 0,
      percentage: Math.round((diff / previousScore) * 100)
    };
  }, []);

  // Load initial data
  useEffect(() => {
    fetchWeakPoints();
    fetchPerformanceTrends();
  }, [fetchWeakPoints, fetchPerformanceTrends]);

  return {
    report,
    trends,
    weakPoints,
    loading,
    error,
    fetchPerformanceReport,
    fetchPerformanceTrends,
    fetchWeakPoints,
    recordAttemptDetails,
    analyzeWeakPoints,
    resolveWeakPoint,
    getCategoryColor,
    getPriorityColor,
    calculateImprovement
  };
}

export default useQuizAnalytics;
