import { useState, useEffect, useCallback } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

// Types
export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: 'gold' | 'silver' | 'bronze' | 'platinum' | 'emerald' | 'ruby' | 'blue';
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  category: 'achievement' | 'streak' | 'quiz' | 'participation' | 'special';
  criteria_type: string;
  criteria_value: number;
  points_reward: number;
  is_active: boolean;
}

export interface StudentBadge {
  student_badge_id: string;
  student_id: string;
  earned_at: string;
  notified: boolean;
  badge_id: string;
  name: string;
  description: string;
  icon: string;
  color: Badge['color'];
  rarity: Badge['rarity'];
  category: Badge['category'];
  points_reward: number;
}

export interface LeaderboardEntry {
  student_id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  score: number;
  rank: number;
  badges_count: number;
  current_streak: number;
  updated_at: string;
}

export interface StudentRankInfo {
  weekly_rank: number | null;
  monthly_rank: number | null;
  all_time_rank: number | null;
  weekly_score: number;
  monthly_score: number;
  all_time_score: number;
  top_percentage: number | null;
}

export interface GamificationActivity {
  id: string;
  activity_type: string;
  description: string;
  points_change: number;
  created_at: string;
}

export function useGamification() {
  const { session } = useAuth();
  const [badges, setBadges] = useState<Badge[]>([]);
  const [studentBadges, setStudentBadges] = useState<StudentBadge[]>([]);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [monthlyLeaderboard, setMonthlyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [allTimeLeaderboard, setAllTimeLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [studentRank, setStudentRank] = useState<StudentRankInfo | null>(null);
  const [activities, setActivities] = useState<GamificationActivity[]>([]);
  const [newBadges, setNewBadges] = useState<StudentBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch all available badges
  const fetchBadges = useCallback(async () => {
    try {
      const { data, error: fetchError } = await supabase
        .from('badges')
        .select('*')
        .eq('is_active', true)
        .order('points_reward', { ascending: false });

      if (fetchError) throw fetchError;
      setBadges(data || []);
    } catch (err) {
      console.error('Error fetching badges:', err);
    }
  }, []);

  // Fetch student's earned badges
  const fetchStudentBadges = useCallback(async () => {
    try {
      if (!session?.user) return;

      const { data, error: fetchError } = await supabase
        .from('student_badges_detail')
        .select('*')
        .eq('student_id', session.user.id)
        .order('earned_at', { ascending: false });

      if (fetchError) throw fetchError;
      setStudentBadges(data || []);

      // Check for unnotified badges (newly earned)
      const unnotified = (data || []).filter(badge => !badge.notified);
      if (unnotified.length > 0) {
        setNewBadges(unnotified);
      }
    } catch (err) {
      console.error('Error fetching student badges:', err);
    }
  }, [session]);

  // Fetch leaderboards
  const fetchLeaderboards = useCallback(async () => {
    try {
      // Fetch weekly
      const { data: weekly, error: weeklyError } = await supabase
        .from('weekly_leaderboard')
        .select('*')
        .limit(100);

      if (weeklyError) throw weeklyError;
      setWeeklyLeaderboard(weekly || []);

      // Fetch monthly
      const { data: monthly, error: monthlyError } = await supabase
        .from('monthly_leaderboard')
        .select('*')
        .limit(100);

      if (monthlyError) throw monthlyError;
      setMonthlyLeaderboard(monthly || []);

      // Fetch all-time
      const { data: allTime, error: allTimeError } = await supabase
        .from('all_time_leaderboard')
        .select('*')
        .limit(100);

      if (allTimeError) throw allTimeError;
      setAllTimeLeaderboard(allTime || []);
    } catch (err) {
      console.error('Error fetching leaderboards:', err);
    }
  }, []);

  // Fetch student's rank info
  const fetchStudentRank = useCallback(async () => {
    try {
      if (!session?.user) return;

      const { data, error: fetchError } = await supabase
        .rpc('get_student_rank_info', { p_student_id: session.user.id });

      if (fetchError) throw fetchError;
      if (data && data.length > 0) {
        setStudentRank(data[0]);
      }
    } catch (err) {
      console.error('Error fetching student rank:', err);
    }
  }, [session]);

  // Fetch gamification activities
  const fetchActivities = useCallback(async () => {
    try {
      if (!session?.user) return;

      const { data, error: fetchError } = await supabase
        .from('gamification_activity')
        .select('*')
        .eq('student_id', session.user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (fetchError) throw fetchError;
      setActivities(data || []);
    } catch (err) {
      console.error('Error fetching activities:', err);
    }
  }, [session]);

  // Check and award badges automatically
  const checkAndAwardBadges = useCallback(async () => {
    try {
      if (!session?.user) return;

      const { data, error: checkError } = await supabase
        .rpc('check_and_award_badges', { p_student_id: session.user.id });

      if (checkError) throw checkError;

      if (data && data.length > 0) {
        // Refresh student badges to get newly earned ones
        await fetchStudentBadges();
        return data as { badge_id: string; badge_name: string; is_new: boolean }[];
      }
      return [];
    } catch (err) {
      console.error('Error checking badges:', err);
      return [];
    }
  }, [session, fetchStudentBadges]);

  // Mark badges as notified
  const markBadgesNotified = useCallback(async (badgeIds: string[]) => {
    try {
      if (!session?.user) return;

      const { error: updateError } = await supabase
        .from('student_badges')
        .update({ notified: true })
        .eq('student_id', session.user.id)
        .in('badge_id', badgeIds);

      if (updateError) throw updateError;

      // Clear new badges
      setNewBadges([]);
    } catch (err) {
      console.error('Error marking badges notified:', err);
    }
  }, [session]);

  // Refresh all data
  const refresh = useCallback(async () => {
    setLoading(true);
    await Promise.all([
      fetchBadges(),
      fetchStudentBadges(),
      fetchLeaderboards(),
      fetchStudentRank(),
      fetchActivities()
    ]);
    setLoading(false);
  }, [fetchBadges, fetchStudentBadges, fetchLeaderboards, fetchStudentRank, fetchActivities]);

  // Initial fetch - only when session is established
  useEffect(() => {
    if (session !== null) {
      refresh();
    }
  }, [session, refresh]);

  // Subscribe to real-time updates with fallback to polling
  useEffect(() => {
    let pollingInterval: NodeJS.Timeout | null = null;
    let leaderboardSubscription: RealtimeChannel | null = null;

    try {
      // Unique topic per mount: supabase.channel() reuses an existing channel
      // with the same topic, which throws when .on() is called after subscribe().
      leaderboardSubscription = supabase
      .channel(`leaderboard_updates_${crypto.randomUUID()}`)
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'leaderboard_cache' },
        () => {
          fetchLeaderboards();
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Leaderboard realtime connected successfully');
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn('Leaderboard realtime connection failed, falling back to polling');
          // Fallback to polling every 30 seconds
          pollingInterval = setInterval(() => {
            fetchLeaderboards();
          }, 30000);
        }
      });
    } catch (error) {
      console.error('Failed to set up leaderboard realtime subscription:', error);
    }

    return () => {
      if (leaderboardSubscription) {
        supabase.removeChannel(leaderboardSubscription);
      }
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [fetchLeaderboards]);

  return {
    badges,
    studentBadges,
    weeklyLeaderboard,
    monthlyLeaderboard,
    allTimeLeaderboard,
    studentRank,
    activities,
    newBadges,
    loading,
    error,
    refresh,
    checkAndAwardBadges,
    markBadgesNotified
  };
}

// Hook specifically for leaderboard with filtering
export function useLeaderboard(period: 'weekly' | 'monthly' | 'all_time' = 'weekly', limit: number = 100) {
  const { session } = useAuth();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const viewName = period === 'weekly' ? 'weekly_leaderboard' :
                       period === 'monthly' ? 'monthly_leaderboard' : 'all_time_leaderboard';

      const { data, error } = await supabase
        .from(viewName)
        .select('*')
        .limit(limit);

      if (error) throw error;
      setLeaderboard(data || []);
    } catch (err) {
      console.error('Error fetching leaderboard:', err);
    } finally {
      setLoading(false);
    }
  }, [period, limit]);

  useEffect(() => {
    // Only fetch when session is established (not null)
    if (session !== null) {
      fetchLeaderboard();
    }
  }, [session, fetchLeaderboard]);

  return { leaderboard, loading, refresh: fetchLeaderboard };
}
