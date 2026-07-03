import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { Crown, Medal, Trophy, Target, Sparkles, Star, TrendingUp, Award, Zap, BookOpen } from 'lucide-react';
import { ACADEMIC_LEVELS } from '../constants/academic';

interface LeaderboardEntry {
  student_id: string;
  display_name: string;
  avatar_url: string | null;
  average_score: number;
  quizzes_completed: number;
  rank: number;
}

const stageLabels: Record<string, string> = {
  '1st Secondary': '1st Sec',
  '2nd Secondary': '2nd Sec',
  '3rd Secondary': '3rd Sec',
};

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1 },
};

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <motion.div
        className="relative"
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-yellow-300 via-yellow-500 to-amber-600 flex items-center justify-center shadow-[0_0_20px_rgba(234,179,8,0.6)]">
          <Crown className="w-6 h-6 text-black" />
        </div>
        <div className="absolute -inset-1.5 rounded-full bg-yellow-500/30 animate-ping" style={{ animationDuration: '2s' }} />
      </motion.div>
    );
  }
  if (rank === 2) {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-300 via-gray-400 to-gray-500 flex items-center justify-center shadow-[0_0_16px_rgba(156,163,175,0.4)]">
        <Medal className="w-6 h-6 text-gray-900" />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-300 via-orange-400 to-orange-600 flex items-center justify-center shadow-[0_0_16px_rgba(234,88,12,0.4)]">
        <Medal className="w-6 h-6 text-orange-900" />
      </div>
    );
  }
  return (
    <div className="w-12 h-12 rounded-full bg-gray-800/80 border border-gray-700/60 flex items-center justify-center">
      <span className="text-sm font-bold text-gray-400">#{rank}</span>
    </div>
  );
}

function TopThreePodium({ entries }: { entries: LeaderboardEntry[] }) {
  const first = entries.find(e => e.rank === 1);
  const second = entries.find(e => e.rank === 2);
  const third = entries.find(e => e.rank === 3);

  return (
    <div className="flex items-end justify-center gap-5 mb-10 px-2">
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 120 }}
      >
        <div className="relative mb-3">
          <motion.div
            className="w-16 h-16 rounded-full border-[3px] border-gray-400 bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center shadow-lg shadow-gray-400/30 relative overflow-hidden"
            whileHover={{ scale: 1.1 }}
          >
            <span className="text-2xl font-bold text-white">
              {second?.display_name?.charAt(0) || '?'}
            </span>
          </motion.div>
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-gray-400 to-gray-500 flex items-center justify-center text-xs font-bold text-black shadow-md border border-gray-300/30">
            2
          </div>
        </div>
        <div className="w-28 h-24 bg-gradient-to-t from-gray-700/90 to-gray-600/40 rounded-t-xl backdrop-blur-sm border-t-2 border-gray-500/60 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-gray-400/5 to-transparent" />
          <span className="text-[10px] text-gray-400 mb-1 relative z-10 font-medium uppercase tracking-wider">Score</span>
          <span className="text-lg font-bold text-gray-200 relative z-10">{second ? `${second.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-gray-300 font-medium truncate max-w-[90px] text-center">{second?.display_name || 'TBD'}</p>
      </motion.div>

      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, type: 'spring', stiffness: 120 }}
      >
        <motion.div
          className="relative mb-3"
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        >
          <motion.div
            className="absolute -top-5 left-1/2 -translate-x-1/2"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <Sparkles className="w-5 h-5 text-yellow-400" />
          </motion.div>
          <motion.div
            className="w-20 h-20 rounded-full border-[3px] border-yellow-400 bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center shadow-[0_0_30px_rgba(234,179,8,0.4)] relative overflow-hidden"
            whileHover={{ scale: 1.12 }}
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-br from-yellow-300/20 to-transparent"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-3xl font-bold text-black relative z-10">
              {first?.display_name?.charAt(0) || '?'}
            </span>
          </motion.div>
          <motion.div
            className="absolute -bottom-2 -right-1 w-9 h-9 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center text-sm font-bold text-black shadow-lg border border-yellow-300/40"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
          >
            <Crown className="w-4 h-4" />
          </motion.div>
        </motion.div>
        <div className="w-32 h-32 bg-gradient-to-t from-amber-600/90 via-amber-500/40 to-yellow-400/20 rounded-t-xl backdrop-blur-sm border-t-2 border-yellow-400/70 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-yellow-400/10 to-transparent animate-pulse" />
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-400/10 to-transparent"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className="text-[10px] text-yellow-200/80 mb-1 relative z-10 font-medium uppercase tracking-wider">Score</span>
          <span className="text-2xl font-bold text-white relative z-10 drop-shadow-lg">{first ? `${first.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-yellow-400 font-bold truncate max-w-[110px] text-center drop-shadow-[0_0_8px_rgba(234,179,8,0.3)]">
          {first?.display_name || 'TBD'}
        </p>
      </motion.div>

      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, type: 'spring', stiffness: 120 }}
      >
        <div className="relative mb-3">
          <motion.div
            className="w-16 h-16 rounded-full border-[3px] border-orange-400 bg-gradient-to-br from-orange-500 to-orange-700 flex items-center justify-center shadow-lg shadow-orange-400/30 relative overflow-hidden"
            whileHover={{ scale: 1.1 }}
          >
            <span className="text-2xl font-bold text-white">
              {third?.display_name?.charAt(0) || '?'}
            </span>
          </motion.div>
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-orange-400 to-orange-500 flex items-center justify-center text-xs font-bold text-black shadow-md border border-orange-300/30">
            3
          </div>
        </div>
        <div className="w-28 h-20 bg-gradient-to-t from-orange-700/90 to-orange-600/40 rounded-t-xl backdrop-blur-sm border-t-2 border-orange-500/60 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-orange-400/5 to-transparent" />
          <span className="text-[10px] text-orange-300/80 mb-1 relative z-10 font-medium uppercase tracking-wider">Score</span>
          <span className="text-lg font-bold text-orange-100 relative z-10">{third ? `${third.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-orange-300 font-medium truncate max-w-[90px] text-center">{third?.display_name || 'TBD'}</p>
      </motion.div>
    </div>
  );
}

function LeaderboardRow({ entry, index, isCurrentUser }: { entry: LeaderboardEntry; index: number; isCurrentUser?: boolean }) {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ scale: 1.015, y: -1 }}
      className={`flex items-center gap-4 p-4 rounded-xl transition-all duration-300 cursor-pointer ${
        isCurrentUser
          ? 'bg-gradient-to-r from-amber-500/15 to-transparent border border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.08)]'
          : 'bg-gray-800/40 border border-gray-700/40 hover:border-gray-600/60 hover:bg-gray-800/60'
      }`}
    >
      <RankBadge rank={entry.rank} />

      <div className="w-12 h-12 rounded-full border-2 border-gray-700/60 bg-gradient-to-br from-blue-500/80 to-purple-600/80 flex items-center justify-center shrink-0">
        <span className="text-lg font-bold text-white">
          {entry.display_name?.charAt(0)?.toUpperCase() || '?'}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <p className={`font-semibold truncate ${isCurrentUser ? 'text-amber-400' : 'text-white'}`}>
          {entry.display_name || 'Anonymous'}
          {isCurrentUser && (
            <span className="ml-2 text-[10px] text-amber-500/70 font-medium">(You)</span>
          )}
        </p>
        <div className="flex items-center gap-3 mt-1">
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <BookOpen className="w-3 h-3" />
            {entry.quizzes_completed} {entry.quizzes_completed === 1 ? 'Quiz' : 'Quizzes'} Solved
          </span>
        </div>
      </div>

      <div className="text-right">
        <p className={`text-lg font-bold ${isCurrentUser ? 'text-amber-400' : 'text-white'}`}>
          {entry.average_score}%
        </p>
        <p className="text-xs text-gray-500">Monthly Average</p>
      </div>
    </motion.div>
  );
}

export function MonthlyLeaderboard() {
  const [selectedStage, setSelectedStage] = useState(ACADEMIC_LEVELS[0]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = useCallback(async (stage: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_monthly_leaderboard', {
        p_academic_stage: stage,
      });
      if (rpcError) throw rpcError;
      setLeaderboard(data || []);
    } catch (err: any) {
      console.error('Error fetching monthly leaderboard:', err);
      setError(err.message || 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard(selectedStage);
  }, [selectedStage, fetchLeaderboard]);

  const top3 = leaderboard.filter(e => e.rank <= 3);
  const rest = leaderboard.filter(e => e.rank > 3);

  const currentMonth = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-4xl mx-auto"
    >
      <div className="bg-gradient-to-br from-[#0A0D14]/95 to-[#070A0F]/90 border border-gray-800/50 backdrop-blur-2xl rounded-2xl overflow-hidden shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
        {/* Header */}
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/8 via-transparent to-blue-500/8" />
          <div className="relative z-10 px-6 sm:px-8 pt-6 sm:pt-8 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 shadow-lg shadow-amber-500/30 shrink-0">
                  <Trophy className="w-7 h-7 text-black" />
                </div>
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Monthly Honor Roll
                  </h2>
                  <p className="text-sm text-gray-400 mt-0.5">
                    {currentMonth} &middot; Top 10 by average quiz performance
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stage Selector Tabs */}
        <div className="px-6 sm:px-8 pb-6">
          <div className="flex flex-wrap gap-2 bg-gray-900/60 border border-gray-800/50 p-1.5 rounded-xl backdrop-blur-sm w-fit">
            {ACADEMIC_LEVELS.map((stage) => (
              <button
                key={stage}
                onClick={() => setSelectedStage(stage)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300 ${
                  selectedStage === stage
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-black shadow-lg shadow-amber-500/25'
                    : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                }`}
              >
                {stageLabels[stage] || stage}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="px-6 sm:px-8 pb-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="relative">
                <div className="w-12 h-12 border-[3px] border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                <div className="absolute inset-0 w-12 h-12 rounded-full bg-amber-500/10 blur-xl animate-pulse" />
              </div>
              <p className="text-gray-400 text-sm">Loading leaderboard...</p>
            </div>
          ) : error ? (
            <div className="text-center py-16 text-gray-500">
              <Target className="w-14 h-14 mx-auto mb-3 opacity-40" />
              <p className="text-gray-400 font-medium">Could not load leaderboard</p>
              <p className="text-sm text-gray-600 mt-1">{error}</p>
              <button
                onClick={() => fetchLeaderboard(selectedStage)}
                className="mt-4 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-sm text-gray-300 transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : leaderboard.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-16"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Trophy className="w-16 h-16 mx-auto mb-4 text-amber-500/30" />
              </motion.div>
              <h3 className="text-xl font-bold text-gray-300 mb-2">No Rankings Yet</h3>
              <p className="text-gray-500 max-w-md mx-auto">
                No quizzes have been completed this month for{' '}
                <span className="text-amber-400/80 font-medium">{selectedStage}</span>.
                Complete a quiz to claim the top spot!
              </p>
              <div className="flex items-center justify-center gap-2 mt-4 text-xs text-gray-600">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Leaderboard resets at the start of each month</span>
              </div>
            </motion.div>
          ) : (
            <>
              {/* Top 3 Podium */}
              {top3.length > 0 && <TopThreePodium entries={top3} />}

              {/* Rest of Leaderboard */}
              <motion.div
                className="space-y-2"
                variants={container}
                initial="hidden"
                animate="show"
              >
                <AnimatePresence>
                  {rest.map((entry, index) => (
                    <LeaderboardRow
                      key={entry.student_id}
                      entry={entry}
                      index={index}
                    />
                  ))}
                </AnimatePresence>
              </motion.div>

              {/* Stats footer */}
              <div className="mt-6 pt-4 border-t border-gray-800/50 flex items-center justify-center gap-6 text-xs text-gray-600">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-500/60" />
                  Ranked by average score percentage
                </span>
                <span className="flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-500/60" />
                  Top 10 students displayed
                </span>
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-500/60" />
                  Resets monthly
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default MonthlyLeaderboard;
