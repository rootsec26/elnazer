// ============================================================
// 🎓 Teacher Dashboard Hooks
// ============================================================

import { useEffect, useState, useCallback, useMemo } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import type { 
  StudentProgress, 
  TeacherAlert, 
  VideoRecommendation,
  TeacherDashboardStats,
  AlertFilter,
  StudentFilter,
  StudentSortField,
  RealtimeAlertEvent,
  CreateAlertPayload,
  UpdateAnalyticsPayload,
  CreateRecommendationPayload,
  RecommendationFeedback
} from '../types/teacherDashboard';

// ============================================================
// 🎯 Hook: Main dashboard statistics
// ============================================================
export function useTeacherDashboardStats() {
  const { user } = useAuth();
  const [stats, setStats] = useState<TeacherDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      
      // Fetch summary statistics from view
      const { data: summary, error: summaryError } = await supabase
        .from('teacher_alerts_summary')
        .select('*')
        .eq('teacher_id', user.id)
        .single();

      if (summaryError) throw summaryError;

      // Fetch student statistics
      const { data: students, error: studentsError } = await supabase
        .from('student_analytics')
        .select('risk_level, is_monitored')
        .eq('teacher_id', user.id);

      if (studentsError) throw studentsError;

      // Calculate statistics
      const totalStudents = students?.length || 0;
      const atRiskStudents = students?.filter(s => 
        s.risk_level === 'medium' || s.risk_level === 'high'
      ).length || 0;
      const criticalStudents = students?.filter(s => 
        s.risk_level === 'high'
      ).length || 0;
      const monitoredStudents = students?.filter(s => 
        s.is_monitored
      ).length || 0;

      setStats({
        totalStudents,
        activeStudents: monitoredStudents, // TODO: improve later
        atRiskStudents,
        criticalStudents,
        totalAlerts: summary?.total_alerts || 0,
        unreadAlerts: summary?.unread_count || 0,
        criticalAlerts: summary?.critical_unread || 0,
        warningAlerts: summary?.warning_unread || 0,
        totalRecommendations: 0, // TODO
        pendingRecommendations: 0,
        viewedRecommendations: 0,
        viewRate: 0,
        classAverage: 0, // TODO: calculate from grades
        classTrend: 'stable',
        improvementRate: 0
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stats');
      console.error('Error loading dashboard stats:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, loading, error, refetch: fetchStats };
}

// ============================================================
// 👥 Hook: Student list with filtering and sorting
// ============================================================
export function useTeacherStudents(
  filters?: StudentFilter,
  sortBy: StudentSortField = 'riskScore',
  sortOrder: 'asc' | 'desc' = 'desc'
) {
  const { user } = useAuth();
  const [students, setStudents] = useState<StudentProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStudents = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      let query = supabase
        .from('student_analytics')
        .select('*')
        .eq('teacher_id', user.id);

      // Apply filters
      if (filters?.riskLevel?.length) {
        query = query.in('risk_level', filters.riskLevel);
      }

      if (filters?.trend?.length) {
        query = query.in('trend_direction', filters.trend);
      }

      if (filters?.isMonitored !== undefined) {
        query = query.eq('is_monitored', filters.isMonitored);
      }

      if (filters?.minGrade !== undefined) {
        query = query.gte('overall_grade', filters.minGrade);
      }

      if (filters?.maxGrade !== undefined) {
        query = query.lte('overall_grade', filters.maxGrade);
      }

      // Sorting (server-side for analytics columns; name is sorted client-side
      // after merging profiles since it no longer lives on student_analytics)
      const sortColumn = {
        overallGrade: 'overall_grade',
        riskScore: 'risk_score',
        lastActive: 'last_active_at',
        trend: 'trend_percentage'
      }[sortBy];

      if (sortColumn) {
        query = query.order(sortColumn, { ascending: sortOrder === 'asc' });
      }

      const { data, error: queryError } = await query;

      if (queryError) throw queryError;

      // Resolve student names/emails/avatars from profiles (never query auth.users directly)
      const studentIds = Array.from(new Set((data || []).map((r: any) => r.student_id).filter(Boolean)));
      const profileMap = new Map<string, any>();
      if (studentIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, email, full_name, avatar_url')
          .in('id', studentIds);
        if (!profilesError && profiles) {
          profiles.forEach((p: any) => profileMap.set(p.id, p));
        }
      }

      // Format data
      const formattedStudents: StudentProgress[] = (data || []).map((item: any) => {
        const profile = item.student_id ? profileMap.get(item.student_id) : undefined;
        return {
          studentId: item.student_id,
          name: profile?.full_name || 'Unknown',
          email: profile?.email,
          avatar: profile?.avatar_url,
          overallGrade: item.overall_grade || 0,
        previousGrade: item.previous_grade,
        trend: item.trend_direction || 'stable',
        trendPercentage: item.trend_percentage || 0,
        riskScore: item.risk_score || 0,
        riskLevel: item.risk_level || 'low',
        lastActiveAt: item.last_active_at,
        daysSinceActive: item.days_since_active || 0,
        weakTopics: item.weak_topics || [],
        strongTopics: item.strong_topics || [],
        totalQuizzesTaken: item.total_quizzes_taken || 0,
        totalAssignmentsCompleted: item.total_assignments_completed || 0,
        completionRate: 0, // TODO: calculate from data
        predictedFinalGrade: item.predicted_final_grade,
        predictionConfidence: item.prediction_confidence,
        isMonitored: item.is_monitored ?? true,
        teacherNotes: item.notes,
      };
      });

      // Apply client-side name sorting (server couldn't order by name)
      if (sortBy === 'name') {
        formattedStudents.sort((a, b) => {
          const cmp = a.name.localeCompare(b.name);
          return sortOrder === 'desc' ? -cmp : cmp;
        });
      }

      // Text search filtering
      let filteredStudents = formattedStudents;
      if (filters?.searchQuery) {
        const query = filters.searchQuery.toLowerCase();
        filteredStudents = formattedStudents.filter(s => 
          s.name.toLowerCase().includes(query) ||
          s.email?.toLowerCase().includes(query)
        );
      }

      setStudents(filteredStudents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load students');
      console.error('Error loading students:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, filters, sortBy, sortOrder]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Realtime subscription for updates with fallback to polling
  useEffect(() => {
    if (!user?.id) return;

    let pollingInterval: NodeJS.Timeout | null = null;
    let subscription: RealtimeChannel | null = null;

    try {
      // Unique topic per mount: supabase.channel() reuses an existing channel
      // with the same topic, which throws when .on() is called after subscribe().
      subscription = supabase
      .channel(`teacher_students_${user.id}_${crypto.randomUUID()}`)
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'student_analytics',
          filter: `teacher_id=eq.${user.id}`
        },
        () => {
          // Reload data on any change
          fetchStudents();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Realtime student analytics connected successfully');
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn('Realtime student analytics connection failed, falling back to polling');
          // Fallback to polling every 30 seconds
          pollingInterval = setInterval(() => {
            fetchStudents();
          }, 30000);
        }
      });
    } catch (error) {
      console.error('Failed to set up teacher students realtime subscription:', error);
    }

    return () => {
      if (subscription) {
        supabase.removeChannel(subscription);
      }
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [user?.id, fetchStudents]);

  return { students, loading, error, refetch: fetchStudents };
}

// ============================================================
// 🚨 Hook: Teacher alerts
// ============================================================
export function useTeacherAlerts(filters?: AlertFilter) {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<TeacherAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      let query = supabase
        .from('teacher_alerts')
        .select('*')
        .eq('teacher_id', user.id)
        .eq('is_dismissed', false)
        .order('created_at', { ascending: false });

      // Apply filters
      if (filters?.severity?.length) {
        query = query.in('severity', filters.severity);
      }

      if (filters?.type?.length) {
        query = query.in('type', filters.type);
      }

      if (filters?.isRead !== undefined) {
        query = query.eq('is_read', filters.isRead);
      }

      if (filters?.dateFrom) {
        query = query.gte('created_at', filters.dateFrom);
      }

      if (filters?.dateTo) {
        query = query.lte('created_at', filters.dateTo);
      }

      const { data, error: queryError } = await query;

      if (queryError) throw queryError;

      // Resolve student names/avatars from profiles (never query auth.users directly)
      const studentIds = Array.from(new Set((data || []).map((a: any) => a.student_id).filter(Boolean)));
      const profileMap = new Map<string, any>();
      if (studentIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('id, email, full_name, avatar_url')
          .in('id', studentIds);
        if (!profilesError && profiles) {
          profiles.forEach((p: any) => profileMap.set(p.id, p));
        }
      }

      const formattedAlerts: TeacherAlert[] = (data || []).map((item: any) => {
        const profile = item.student_id ? profileMap.get(item.student_id) : undefined;
        return {
          id: item.id,
          teacherId: item.teacher_id,
          studentId: item.student_id,
          studentName: profile?.full_name,
          studentAvatar: profile?.avatar_url,
        type: item.type,
        message: item.message,
        severity: item.severity,
        suggestedAction: item.suggested_action,
        relatedQuizId: item.related_quiz_id,
        relatedSubjectId: item.related_subject_id,
        isRead: item.is_read,
        isDismissed: item.is_dismissed,
        readAt: item.read_at,
        metadata: item.metadata || {},
        createdAt: item.created_at,
      };
      });

      setAlerts(formattedAlerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
      console.error('Error loading alerts:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, filters]);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  // Realtime subscription for new alerts with fallback to polling
  useEffect(() => {
    if (!user?.id) return;

    let pollingInterval: NodeJS.Timeout | null = null;
    let subscription: RealtimeChannel | null = null;

    try {
      subscription = supabase
      .channel(`teacher_alerts_${user.id}_${crypto.randomUUID()}`)
      .on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'teacher_alerts',
          filter: `teacher_id=eq.${user.id}`
        },
        (payload) => {
          const newAlert = payload.new as TeacherAlert;
          
          // Show toast for critical alerts
          if (newAlert.severity === 'critical') {
            toast.error(newAlert.message, {
              duration: 8000
            });
          } else if (newAlert.severity === 'warning') {
            toast(newAlert.message, {
              icon: '⚠️',
              duration: 5000
            });
          }
          
          // Add to list
          setAlerts(prev => [newAlert, ...prev]);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Realtime teacher alerts connected successfully');
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn('Realtime teacher alerts connection failed, falling back to polling');
          // Fallback to polling every 30 seconds
          pollingInterval = setInterval(() => {
            fetchAlerts();
          }, 30000);
        }
      });
    } catch (error) {
      console.error('Failed to set up teacher alerts realtime subscription:', error);
    }

    return () => {
      if (subscription) {
        supabase.removeChannel(subscription);
      }
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [user?.id, fetchAlerts]);

  // Update alert status
  const markAsRead = useCallback(async (alertId: string) => {
    try {
      const { error } = await supabase
        .from('teacher_alerts')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', alertId)
        .eq('teacher_id', user?.id);

      if (error) throw error;

      setAlerts(prev => prev.map(a => 
        a.id === alertId ? { ...a, isRead: true, readAt: new Date().toISOString() } : a
      ));
    } catch (err) {
      console.error('Error marking alert as read:', err);
      toast.error('Failed to update alert');
    }
  }, [user?.id]);

  // Dismiss alert
  const dismissAlert = useCallback(async (alertId: string) => {
    try {
      const { error } = await supabase
        .from('teacher_alerts')
        .update({ is_dismissed: true })
        .eq('id', alertId)
        .eq('teacher_id', user?.id);

      if (error) throw error;

      setAlerts(prev => prev.filter(a => a.id !== alertId));
      toast.success('Alert dismissed');
    } catch (err) {
      console.error('Error dismissing alert:', err);
      toast.error('Failed to dismiss alert');
    }
  }, [user?.id]);

  // Mark all as read
  const markAllAsRead = useCallback(async () => {
    try {
      const { error } = await supabase
        .from('teacher_alerts')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('teacher_id', user?.id)
        .eq('is_read', false);

      if (error) throw error;

      setAlerts(prev => prev.map(a => ({ ...a, isRead: true })));
      toast.success('All alerts updated');
    } catch (err) {
      console.error('Error marking all as read:', err);
      toast.error('Failed to update alerts');
    }
  }, [user?.id]);

  return { 
    alerts, 
    loading, 
    error, 
    refetch: fetchAlerts,
    markAsRead,
    dismissAlert,
    markAllAsRead,
    unreadCount: alerts.filter(a => !a.isRead).length,
    criticalCount: alerts.filter(a => a.severity === 'critical' && !a.isRead).length
  };
}

// ============================================================
// 🎬 Hook: Video recommendations
// ============================================================
export function useVideoRecommendations(studentId?: string) {
  const { user } = useAuth();
  const [recommendations, setRecommendations] = useState<VideoRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecommendations = useCallback(async () => {
    if (!user?.id) return;

    try {
      setLoading(true);

      let query = supabase
        .from('student_recommendations_enriched')
        .select('*')
        .eq('is_viewed', false)
        .gt('expires_at', new Date().toISOString())
        .order('priority', { ascending: false })
        .order('match_score', { ascending: false });

      if (studentId) {
        query = query.eq('student_id', studentId);
      } else {
        // Fetch recommendations for all teacher's students
        query = query.eq('teacher_id', user.id);
      }

      const { data, error: queryError } = await query;

      if (queryError) throw queryError;

      const formattedRecommendations: VideoRecommendation[] = (data || []).map((item: any) => ({
        id: item.id,
        studentId: item.student_id,
        videoId: item.video_id,
        teacherId: item.teacher_id,
        videoTitle: item.video_title,
        videoThumbnail: item.thumbnail_url,
        videoDuration: item.duration,
        courseName: item.course_name,
        difficultyLevel: item.difficulty_level,
        reason: item.reason,
        matchScore: item.match_score,
        targetWeakness: item.target_weakness,
        matchingTopics: item.matching_topics || [],
        recommendedBy: item.recommended_by,
        priority: item.priority,
        isViewed: item.is_viewed,
        viewedAt: item.viewed_at,
        isHelpful: item.is_helpful,
        helpfulFeedback: item.helpful_feedback,
        teacherNotes: item.teacher_notes,
        expiresAt: item.expires_at,
        createdAt: item.created_at,
      }));

      setRecommendations(formattedRecommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load recommendations');
      console.error('Error loading recommendations:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, studentId]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  // Generate new recommendations (calls Edge Function)
  const generateRecommendations = useCallback(async (targetStudentId: string) => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase.rpc('save_video_recommendations', {
        p_student_id: targetStudentId,
        p_teacher_id: user?.id,
        p_recommended_by: 'teacher'
      });

      if (error) throw error;

      toast.success(`${data} new recommendations created`);
      await fetchRecommendations();
    } catch (err) {
      console.error('Error generating recommendations:', err);
      toast.error('Failed to create recommendations');
    } finally {
      setLoading(false);
    }
  }, [user?.id, fetchRecommendations]);

  // Mark as viewed (for students)
  const markAsViewed = useCallback(async (recommendationId: string) => {
    try {
      const { error } = await supabase
        .from('student_recommendations')
        .update({ 
          is_viewed: true, 
          viewed_at: new Date().toISOString() 
        })
        .eq('id', recommendationId)
        .eq('student_id', user?.id);

      if (error) throw error;

      setRecommendations(prev => prev.map(r => 
        r.id === recommendationId ? { ...r, isViewed: true } : r
      ));
    } catch (err) {
      console.error('Error marking as viewed:', err);
    }
  }, [user?.id]);

  // Rate recommendation (for students)
  const rateRecommendation = useCallback(async (
    recommendationId: string, 
    feedback: RecommendationFeedback
  ) => {
    try {
      const { error } = await supabase
        .from('student_recommendations')
        .update({ 
          is_helpful: feedback.isHelpful,
          helpful_feedback: feedback.feedback
        })
        .eq('id', recommendationId)
        .eq('student_id', user?.id);

      if (error) throw error;

      setRecommendations(prev => prev.map(r => 
        r.id === recommendationId ? { 
          ...r, 
          isHelpful: feedback.isHelpful,
          helpfulFeedback: feedback.feedback 
        } : r
      ));

      toast.success('Your rating has been saved, thank you!');
    } catch (err) {
      console.error('Error rating recommendation:', err);
      toast.error('Failed to save rating');
    }
  }, [user?.id]);

  return {
    recommendations,
    loading,
    error,
    refetch: fetchRecommendations,
    generateRecommendations,
    markAsViewed,
    rateRecommendation
  };
}

// ============================================================
// 📊 Hook: Detailed analytics for a specific student
// ============================================================
export function useStudentAnalytics(studentId: string | undefined) {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<StudentProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    if (!studentId || !user?.id) return;

    try {
      setLoading(true);

      // Fetch core analytics
      const { data: analyticsData, error: analyticsError } = await supabase
        .from('student_analytics')
        .select('*')
        .eq('student_id', studentId)
        .eq('teacher_id', user.id)
        .single();

      if (analyticsError) throw analyticsError;

      // Resolve student name/email/avatar from profiles (never query auth.users directly)
      let studentProfile: any = null;
      if (studentId) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, email, full_name, avatar_url')
          .eq('id', studentId)
          .single();
        studentProfile = profile || null;
      }

      // Fetch grade history — real quiz_attempts columns (user_id, not
      // student_id; total_marks/total_questions instead of max_score).
      const { data: gradeHistory, error: historyError } = await supabase
        .from('quiz_attempts')
        .select('score, total_marks, total_questions, percentage_score, finished_at, created_at, quiz:quizzes(title)')
        .eq('user_id', studentId)
        .not('finished_at', 'is', null)
        .order('created_at', { ascending: true })
        .limit(20);

      if (historyError) throw historyError;

      // Fetch quiz errors
      const { data: errorAnalysis, error: errorError } = await supabase
        .from('quiz_error_analysis')
        .select('*')
        .eq('student_id', studentId)
        .eq('is_correct', false)
        .order('created_at', { ascending: false })
        .limit(50);

      if (errorError) throw errorError;

      // Compile data
      const formattedAnalytics: StudentProgress = {
        studentId: analyticsData.student_id,
        name: studentProfile?.full_name || 'Unknown',
        email: studentProfile?.email,
        avatar: studentProfile?.avatar_url,
        overallGrade: analyticsData.overall_grade || 0,
        previousGrade: analyticsData.previous_grade,
        trend: analyticsData.trend_direction || 'stable',
        trendPercentage: analyticsData.trend_percentage || 0,
        riskScore: analyticsData.risk_score || 0,
        riskLevel: analyticsData.risk_level || 'low',
        lastActiveAt: analyticsData.last_active_at,
        daysSinceActive: analyticsData.days_since_active || 0,
        weakTopics: analyticsData.weak_topics || [],
        strongTopics: analyticsData.strong_topics || [],
        totalQuizzesTaken: analyticsData.total_quizzes_taken || 0,
        totalAssignmentsCompleted: analyticsData.total_assignments_completed || 0,
        completionRate: 0,
        predictedFinalGrade: analyticsData.predicted_final_grade,
        predictionConfidence: analyticsData.prediction_confidence,
        isMonitored: analyticsData.is_monitored ?? true,
        teacherNotes: analyticsData.notes,
        analytics: {
          gradeHistory: gradeHistory?.map((g: any) => ({
            date: g.finished_at ?? g.created_at,
            score: g.percentage_score ?? g.score,
            maxScore: g.total_marks ?? g.total_questions,
            quizName: g.quiz?.title
          })) || [],
          subjectPerformance: [], // TODO
          studyTimeStats: {
            totalHours: 0,
            avgDailyHours: 0,
            mostActiveDay: '',
            mostActiveHour: 0
          },
          skillBreakdown: errorAnalysis?.reduce((acc: any[], error: any) => {
            const existing = acc.find(a => a.skill === error.topic);
            if (existing) {
              existing.errorCount++;
            } else {
              acc.push({
                skill: error.topic || 'Unknown',
                level: 'weak',
                score: 0,
                errorCount: 1
              });
            }
            return acc;
          }, []) || []
        }
      };

      setAnalytics(formattedAnalytics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
      console.error('Error loading student analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [studentId, user?.id]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Update teacher notes
  const updateNotes = useCallback(async (notes: string) => {
    try {
      const { error } = await supabase
        .from('student_analytics')
        .update({ notes })
        .eq('student_id', studentId)
        .eq('teacher_id', user?.id);

      if (error) throw error;

      setAnalytics(prev => prev ? { ...prev, teacherNotes: notes } : null);
      toast.success('Notes saved');
    } catch (err) {
      console.error('Error updating notes:', err);
      toast.error('Failed to save notes');
    }
  }, [studentId, user?.id]);

  // Toggle monitoring status
  const toggleMonitoring = useCallback(async () => {
    if (!analytics) return;

    try {
      const newValue = !analytics.isMonitored;
      
      const { error } = await supabase
        .from('student_analytics')
        .update({ is_monitored: newValue })
        .eq('student_id', studentId)
        .eq('teacher_id', user?.id);

      if (error) throw error;

      setAnalytics(prev => prev ? { ...prev, isMonitored: newValue } : null);
      toast.success(newValue ? 'Monitoring enabled' : 'Monitoring disabled');
    } catch (err) {
      console.error('Error toggling monitoring:', err);
      toast.error('Failed to update settings');
    }
  }, [analytics, studentId, user?.id]);

  return {
    analytics,
    loading,
    error,
    refetch: fetchAnalytics,
    updateNotes,
    toggleMonitoring
  };
}

// ============================================================
// 🔄 Hook: Teacher actions
// ============================================================
export function useTeacherActions() {
  const { user } = useAuth();

  // Create manual alert
  const createAlert = useCallback(async (payload: CreateAlertPayload) => {
    try {
      const { data, error } = await supabase.rpc('create_teacher_alert', {
        p_teacher_id: user?.id,
        p_student_id: payload.studentId,
        p_type: payload.type,
        p_message: payload.message,
        p_severity: payload.severity,
        p_suggested_action: payload.suggestedAction,
        p_metadata: payload.metadata || {}
      });

      if (error) throw error;

      toast.success('Alert created successfully');
      return data;
    } catch (err) {
      console.error('Error creating alert:', err);
      toast.error('Failed to create alert');
      throw err;
    }
  }, [user?.id]);

  // Check for grade drop and create alert
  const checkGradeDrop = useCallback(async (studentId: string, quizId?: string) => {
    try {
      const { data, error } = await supabase.rpc('create_grade_drop_alert', {
        p_student_id: studentId,
        p_teacher_id: user?.id,
        p_quiz_id: quizId
      });

      if (error) throw error;

      if (data) {
        toast.success('Drop detected and alert created');
      }

      return data;
    } catch (err) {
      console.error('Error checking grade drop:', err);
      return null;
    }
  }, [user?.id]);

  // Generate recommendations for all students
  const generateAllRecommendations = useCallback(async () => {
    try {
      toast.loading('Generating recommendations...', { id: 'gen-recs' });

      const { data, error } = await supabase.rpc('generate_recommendations_for_teacher_students', {
        p_teacher_id: user?.id
      });

      if (error) throw error;

      const totalRecs = data?.reduce((sum: number, item: any) => sum + item.recommendations_count, 0) || 0;
      
      toast.success(`Created ${totalRecs} recommendations for ${data?.length || 0} students`, { id: 'gen-recs' });
      return data;
    } catch (err) {
      console.error('Error generating recommendations:', err);
      toast.error('Failed to generate recommendations', { id: 'gen-recs' });
      throw err;
    }
  }, [user?.id]);

  return {
    createAlert,
    checkGradeDrop,
    generateAllRecommendations
  };
}
