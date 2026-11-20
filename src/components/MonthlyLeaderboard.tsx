import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../lib/supabase';
import { Crown, Medal, Trophy, Target, Sparkles, Star, TrendingUp, Award, Zap, BookOpen } from 'lucide-react';
import { useAcademicSystems } from '../hooks/useAcademicSystems';
import { useLanguage } from '../contexts/LanguageContext';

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

const stageLabelsAr: Record<string, string> = {
  '1st Secondary': 'أولى ثانوي',
  '2nd Secondary': 'ثانية ثانوي',
  '3rd Secondary': 'ثالثة ثانوي',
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
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-400 via-amber-500 to-amber-400 flex items-center justify-center shadow-lg dark:shadow-none shadow-amber-200">
          <Crown className="w-6 h-6 text-white" />
        </div>
        <div className="absolute -inset-1.5 rounded-full bg-amber-400/30 animate-ping" style={{ animationDuration: '2s' }} />
      </motion.div>
    );
  }
  if (rank === 2) {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-slate-300 via-slate-200 to-slate-300 flex items-center justify-center shadow-md dark:shadow-none shadow-slate-200">
        <Medal className="w-6 h-6 text-slate-700 dark:text-muted-foreground" />
      </div>
    );
  }
  if (rank === 3) {
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-amber-600 via-amber-500 to-amber-600 flex items-center justify-center shadow-md dark:shadow-none shadow-amber-200">
        <Medal className="w-6 h-6 text-white" />
      </div>
    );
  }
  return (
    <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 flex items-center justify-center">
      <span className="text-sm font-bold text-blue-600 dark:text-blue-400">#{rank}</span>
    </div>
  );
}

function TopThreePodium({ entries }: { entries: LeaderboardEntry[] }) {
  const { language, t, dir } = useLanguage();
  const first = entries.find(e => e.rank === 1);
  const second = entries.find(e => e.rank === 2);
  const third = entries.find(e => e.rank === 3);

  return (
    <div className="flex items-end justify-center gap-6 mb-10 px-4">
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 120 }}
      >
        <div className="relative mb-3">
          <div className="w-16 h-16 rounded-full border-[3px] border-border bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center shadow-md dark:shadow-none relative overflow-hidden">
            <span className="text-2xl font-bold text-slate-700 dark:text-muted-foreground">
              {second?.display_name?.charAt(0) || '?'}
            </span>
          </div>
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-slate-300 to-slate-200 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-muted-foreground shadow-md dark:shadow-none border border-slate-300 dark:border-white/15">
            2
          </div>
        </div>
        <div className="w-28 h-24 bg-gradient-to-t from-slate-100 via-slate-50 dark:via-white/[0.04] to-white dark:to-white/[0.05] rounded-t-xl border-t-2 border-border flex flex-col items-center justify-center relative overflow-hidden">
          <span className="text-[10px] text-muted-foreground mb-1 font-medium uppercase tracking-wider">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-lg font-bold text-slate-800 dark:text-foreground">{second ? `${second.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-slate-600 dark:text-muted-foreground font-semibold truncate max-w-[90px] text-center">{second?.display_name || (language === "ar" ? 'مش محدد' : 'TBD')}</p>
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
            <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-400" />
          </motion.div>
          <motion.div
            className="w-20 h-20 rounded-full border-[3px] border-amber-300 dark:border-amber-500/40 bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center shadow-lg dark:shadow-none shadow-amber-200 relative overflow-hidden"
            whileHover={{ scale: 1.12 }}
          >
            <motion.div
              className="absolute inset-0 bg-gradient-to-br from-amber-300/30 to-transparent"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ duration: 2, repeat: Infinity }}
            />
            <span className="text-3xl font-bold text-white relative z-10">
              {first?.display_name?.charAt(0) || '?'}
            </span>
          </motion.div>
          <motion.div
            className="absolute -bottom-2 -right-1 w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center text-sm font-bold text-white shadow-lg dark:shadow-none border border-amber-300 dark:border-amber-500/40"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
          >
            <Crown className="w-4 h-4" />
          </motion.div>
        </motion.div>
        <div className="w-32 h-32 bg-gradient-to-t from-amber-100 via-amber-50 to-white dark:to-white/[0.05] rounded-t-xl border-t-2 border-amber-200 dark:border-amber-500/30 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-amber-100/30 to-transparent animate-pulse" />
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-100/50 to-transparent"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span className="text-[10px] text-amber-600 dark:text-amber-400 mb-1 relative z-10 font-medium uppercase tracking-wider">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-2xl font-bold text-slate-800 dark:text-foreground relative z-10">{first ? `${first.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-amber-600 dark:text-amber-400 font-bold truncate max-w-[110px] text-center">
          {first?.display_name || (language === "ar" ? 'مش محدد' : 'TBD')}
        </p>
      </motion.div>

      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, type: 'spring', stiffness: 120 }}
      >
        <div className="relative mb-3">
          <div className="w-16 h-16 rounded-full border-[3px] border-amber-200 dark:border-amber-500/30 bg-gradient-to-br from-amber-600 to-amber-500 flex items-center justify-center shadow-md dark:shadow-none relative overflow-hidden">
            <span className="text-2xl font-bold text-white">
              {third?.display_name?.charAt(0) || '?'}
            </span>
          </div>
          <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-xs font-bold text-white shadow-md dark:shadow-none border border-amber-400">
            3
          </div>
        </div>
        <div className="w-28 h-24 bg-gradient-to-t from-amber-50 via-white dark:via-white/[0.05] to-white dark:to-white/[0.05] rounded-t-xl border-t-2 border-amber-100 flex flex-col items-center justify-center relative overflow-hidden">
          <span className="text-[10px] text-amber-600 dark:text-amber-400 mb-1 font-medium uppercase tracking-wider">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-lg font-bold text-slate-800 dark:text-foreground">{third ? `${third.average_score}%` : '-'}</span>
        </div>
        <p className="mt-2.5 text-sm text-amber-700 dark:text-amber-400 font-semibold truncate max-w-[90px] text-center">{third?.display_name || (language === "ar" ? 'مش محدد' : 'TBD')}</p>
      </motion.div>
    </div>
  );
}

function LeaderboardRow({ entry, index, isCurrentUser }: { entry: LeaderboardEntry; index: number; isCurrentUser?: boolean }) {
  const { language, t, dir } = useLanguage();
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ scale: 1.015, y: -1 }}
      className={`flex items-center gap-4 p-4 rounded-xl transition-all duration-200 cursor-pointer ${
        isCurrentUser
          ? 'bg-gradient-to-r from-blue-50 to-transparent border border-blue-200 dark:border-blue-500/30 shadow-sm'
          : 'bg-card border border-slate-100 dark:border-border hover:border-blue-200 dark:hover:border-blue-500/30 hover:shadow-sm'
      }`}
    >
      <RankBadge rank={entry.rank} />

      <div className="w-12 h-12 rounded-full border-2 border-blue-200 dark:border-blue-500/30 bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center shrink-0">
        <span className="text-lg font-bold text-white">
          {entry.display_name?.charAt(0)?.toUpperCase() || '?'}
        </span>
      </div>

      <div className="flex-1 min-w-0">
        <p className={`font-semibold truncate ${isCurrentUser ? 'text-blue-600 dark:text-blue-400' : 'text-slate-800 dark:text-foreground'}`}>
          {entry.display_name || (language === "ar" ? 'مجهول' : 'Anonymous')}
          {isCurrentUser && (
            <span className="ml-2 text-[10px] text-blue-400 dark:text-blue-300 font-medium">{language === "ar" ? "(إنت)" : "(You)"}</span>
          )}
        </p>
        <div className="flex items-center gap-3 mt-1">
          <span className="flex items-center gap-1 text-xs text-slate-400 dark:text-muted-foreground">
            <BookOpen className="w-3 h-3" />
            {entry.quizzes_completed} {entry.quizzes_completed === 1 ? (language === "ar" ? 'اختبار محلول' : 'Quiz Solved') : (language === "ar" ? 'اختبارات محلولة' : 'Quizzes Solved')}
          </span>
        </div>
      </div>

      <div className="text-right">
        <p className={`text-lg font-bold ${isCurrentUser ? 'text-blue-600 dark:text-blue-400' : 'text-slate-800 dark:text-foreground'}`}>
          {entry.average_score}%
        </p>
        <p className="text-xs text-slate-400 dark:text-muted-foreground">{language === "ar" ? "المتوسط الشهري" : "Monthly Average"}</p>
      </div>
    </motion.div>
  );
}

export function MonthlyLeaderboard() {
  const { language, t, dir } = useLanguage();
  const { levelOptions } = useAcademicSystems();
  const [selectedStage, setSelectedStage] = useState<string>(levelOptions[0]?.value ?? "1st Secondary");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDataEmpty, setIsDataEmpty] = useState(false);

  const fetchLeaderboard = useCallback(async (stage: string) => {
    setLoading(true);
    setIsDataEmpty(false);
    try {
      const { data, error: rpcError } = await supabase.rpc('get_monthly_leaderboard', {
        p_academic_stage: stage,
      });
      if (rpcError) {
        console.error('RPC Error details:', {
          message: rpcError.message,
          code: rpcError.code,
          details: rpcError.details,
          hint: rpcError.hint,
        });
        setLeaderboard([]);
        setIsDataEmpty(true);
        return;
      }
      setLeaderboard(data || []);
      setIsDataEmpty(!data || data.length === 0);
    } catch (err: any) {
      console.error('Error fetching monthly leaderboard:', err);
      setLeaderboard([]);
      setIsDataEmpty(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLeaderboard(selectedStage);
  }, [selectedStage]);

  const top3 = leaderboard.filter(e => e.rank <= 3);
  const rest = leaderboard.filter(e => e.rank > 3);

  const currentMonth = new Date().toLocaleString(language === "ar" ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-4xl mx-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-2xl border border-slate-100 dark:border-border shadow-sm dark:shadow-none overflow-hidden"
      >
        <div className="p-6 sm:p-8 border-b border-slate-100 dark:border-border bg-gradient-to-r from-blue-50/50 to-indigo-50/50">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-500/15 shrink-0">
              <Trophy className="w-7 h-7 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-foreground tracking-tight">
                {language === "ar" ? "لوحة الشرف الشهرية" : "Monthly Honor Roll"}
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {currentMonth}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap gap-3 bg-slate-50 dark:bg-muted border border-slate-100 dark:border-border p-2 rounded-xl w-fit mb-8">
            {levelOptions.map((stage) => (
              <button
                key={stage.value}
                onClick={() => setSelectedStage(stage.value)}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${(selectedStage === stage.value
                    ? 'bg-gradient-to-r from-indigo-500 to-blue-600 text-white shadow-md shadow-blue-100 border border-blue-200 dark:border-blue-500/30'
                    : 'text-muted-foreground hover:text-slate-800 dark:hover:text-foreground hover:bg-card hover:border-border border border-transparent'
                  )}`}
              >
                {language === "ar" ? (stageLabelsAr[stage.value] || stage.ar) : (stageLabels[stage.value] || stage.en)}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="relative">
                <div className="w-12 h-12 border-[3px] border-blue-200 dark:border-blue-500/30 border-t-blue-600 rounded-full animate-spin" />
              </div>
              <p className="text-muted-foreground text-sm">{language === "ar" ? "بنحمّل لوحة الصدارة..." : "Loading leaderboard..."}</p>
            </div>
          ) : isDataEmpty || leaderboard.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-16"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Trophy className="w-16 h-16 mx-auto mb-4 text-blue-300 dark:text-blue-300" />
              </motion.div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-foreground mb-2">{language === "ar" ? "مفيش ترتيبات بعد" : "No Rankings Yet"}</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                {language === "ar" ? (
                  <>لسه ما إجراء اختبارات ده الشهر لمرحلة{' '}
                  <span className="text-blue-600 dark:text-blue-400 font-medium">{selectedStage}</span>.
                  أكمل اختباراً لتحجز المركز الأول!</>
                ) : (
                  <>No quizzes have been completed this month for{' '}
                  <span className="text-blue-600 dark:text-blue-400 font-medium">{selectedStage}</span>.
                  Complete a quiz to claim the top spot!</>
                )}
              </p>
              <div className="flex items-center justify-center gap-2 mt-4 text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 rounded-full px-4 py-2 inline-flex">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{language === "ar" ? "تُعاد لوحة الصدارة في بداية كل شهر" : "Leaderboard resets at the start of each month"}</span>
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
              <div className="mt-6 pt-4 border-t border-slate-100 dark:border-border flex items-center justify-center gap-6 text-xs text-slate-400 dark:text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-400 dark:text-blue-300" />
                  {language === "ar" ? "مرتبة حسب متوسط نسبة الدرجات" : "Ranked by average score percentage"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-blue-400 dark:text-blue-300" />
                  {language === "ar" ? "عرض أفضل 10 طلاب" : "Top 10 students displayed"}
                </span>
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-blue-400 dark:text-blue-300" />
                  {language === "ar" ? "تُعاد شهرياً" : "Resets monthly"}
                </span>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export default MonthlyLeaderboard;
