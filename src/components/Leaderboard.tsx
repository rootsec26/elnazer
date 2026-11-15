import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLeaderboard } from '../hooks/useGamification';
import { useLanguage } from '../contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Tabs, TabsContent, TabsList, TabsTrigger, Badge, Avatar, AvatarFallback, AvatarImage } from './ui';
import { Crown, Medal, Trophy, Flame, Target, TrendingUp, Award, ChevronRight, Sparkles, Zap, Star } from 'lucide-react';

interface LeaderboardProps {
  studentId?: string;
  onClose?: () => void;
}

// Rank Badge Component
const RankBadge: React.FC<{ rank: number }> = ({ rank }) => {
  if (rank === 1) {
    return (
      <motion.div 
        className="relative"
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-300 via-yellow-500 to-yellow-600 flex items-center justify-center shadow-lg dark:shadow-none shadow-yellow-500/50">
          <Crown className="w-5 h-5 text-black" />
        </div>
        <div className="absolute -inset-1 rounded-full bg-yellow-500/30 animate-ping" style={{ animationDuration: '2s' }} />
      </motion.div>
    );
  }
  
  if (rank === 2) {
    return (
      <motion.div 
        className="relative"
        whileHover={{ scale: 1.1 }}
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-300 via-gray-400 to-gray-500 flex items-center justify-center shadow-lg dark:shadow-none shadow-gray-400/30">
          <Medal className="w-5 h-5 text-gray-900 dark:text-foreground" />
        </div>
      </motion.div>
    );
  }
  
  if (rank === 3) {
    return (
      <motion.div 
        className="relative"
        whileHover={{ scale: 1.1 }}
      >
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-300 via-orange-400 to-orange-500 flex items-center justify-center shadow-lg dark:shadow-none shadow-orange-400/30">
          <Medal className="w-5 h-5 text-orange-900 dark:text-orange-300" />
        </div>
      </motion.div>
    );
  }
  
  return (
    <div className="w-10 h-10 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center">
      <span className="text-sm font-bold text-gray-400 dark:text-muted-foreground">#{rank}</span>
    </div>
  );
};

// Top 3 Podium Component
const TopThreePodium: React.FC<{ entries: any[] }> = ({ entries }) => {
  const { language, t, dir } = useLanguage();
  const top3 = entries.slice(0, 3);
  const [first, second, third] = [
    top3.find(e => e.rank === 1),
    top3.find(e => e.rank === 2),
    top3.find(e => e.rank === 3)
  ];

  return (
    <div className="flex items-end justify-center gap-4 mb-8 px-4">
      {/* 2nd Place */}
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <div className="relative mb-2">
          <Avatar className="w-16 h-16 border-4 border-gray-400 dark:border-white/15 shadow-lg dark:shadow-none shadow-gray-400/20">
            <AvatarImage src={second?.avatar_url} />
            <AvatarFallback className="bg-gradient-to-br from-gray-600 to-gray-700 text-white">
              {second?.display_name?.charAt(0) || '?'}
            </AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-gray-400 flex items-center justify-center text-xs font-bold text-black">
            2
          </div>
        </div>
        <div className="w-24 h-24 bg-gradient-to-t from-gray-700/80 to-gray-600/50 rounded-t-lg backdrop-blur-sm border-t-2 border-gray-500 flex flex-col items-center justify-center">
          <span className="text-xs text-gray-300 dark:text-slate-200 mb-1">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-lg font-bold text-gray-200 dark:text-slate-200">{second?.score?.toLocaleString() || '-'}</span>
        </div>
        <p className="mt-2 text-sm text-gray-300 dark:text-slate-200 truncate max-w-[80px]">{second?.display_name || (language === "ar" ? "مش محدد" : 'TBD')}</p>
      </motion.div>

      {/* 1st Place */}
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <motion.div 
          className="mb-2 relative"
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="absolute -top-4 left-1/2 -translate-x-1/2">
            <Sparkles className="w-6 h-6 text-yellow-400 dark:text-yellow-300" />
          </div>
          <Avatar className="w-20 h-20 border-4 border-yellow-400 shadow-xl dark:shadow-none shadow-yellow-500/40">
            <AvatarImage src={first?.avatar_url} />
            <AvatarFallback className="bg-gradient-to-br from-yellow-500 to-amber-600 text-black">
              {first?.display_name?.charAt(0) || '?'}
            </AvatarFallback>
          </Avatar>
          <motion.div 
            className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-gradient-to-br from-yellow-400 to-yellow-600 flex items-center justify-center text-sm font-bold text-black shadow-lg dark:shadow-none"
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
          >
            <Crown className="w-4 h-4" />
          </motion.div>
        </motion.div>
        <div className="w-28 h-32 bg-gradient-to-t from-amber-600/80 via-amber-500/50 to-yellow-400/30 rounded-t-lg backdrop-blur-sm border-t-2 border-yellow-400 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-yellow-500/20 to-transparent animate-pulse" />
          <span className="text-xs text-yellow-200 dark:text-yellow-300 mb-1 relative z-10">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-2xl font-bold text-white relative z-10">{first?.score?.toLocaleString() || '-'}</span>
        </div>
        <p className="mt-2 text-sm text-yellow-400 dark:text-yellow-300 font-semibold truncate max-w-[100px]">{first?.display_name || (language === "ar" ? "مش محدد" : 'TBD')}</p>
      </motion.div>

      {/* 3rd Place */}
      <motion.div
        className="flex flex-col items-center"
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <div className="relative mb-2">
          <Avatar className="w-16 h-16 border-4 border-orange-400 shadow-lg dark:shadow-none shadow-orange-400/20">
            <AvatarImage src={third?.avatar_url} />
            <AvatarFallback className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
              {third?.display_name?.charAt(0) || '?'}
            </AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-orange-400 flex items-center justify-center text-xs font-bold text-black">
            3
          </div>
        </div>
        <div className="w-24 h-20 bg-gradient-to-t from-orange-700/80 to-orange-600/50 rounded-t-lg backdrop-blur-sm border-t-2 border-orange-500 flex flex-col items-center justify-center">
          <span className="text-xs text-orange-200 dark:text-orange-300 mb-1">{language === "ar" ? "الدرجة" : "Score"}</span>
          <span className="text-lg font-bold text-orange-100 dark:text-orange-300">{third?.score?.toLocaleString() || '-'}</span>
        </div>
        <p className="mt-2 text-sm text-orange-300 dark:text-orange-300 truncate max-w-[80px]">{third?.display_name || (language === "ar" ? "مش محدد" : 'TBD')}</p>
      </motion.div>
    </div>
  );
};

// Leaderboard Entry Row
const LeaderboardRow: React.FC<{ entry: any; index: number; isCurrentUser?: boolean }> = ({ entry, index, isCurrentUser }) => {
  const { language, t, dir } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ scale: 1.02, backgroundColor: 'rgba(245, 158, 11, 0.05)' }}
      className={`flex items-center gap-4 p-4 rounded-xl transition-all duration-300 ${
        isCurrentUser 
          ? 'bg-gradient-to-r from-amber-500/10 to-transparent border border-amber-500/30' 
          : 'bg-gray-800/30 border border-gray-700/30 hover:border-gray-600'
      }`}
    >
      <RankBadge rank={entry.rank} />
      
      <Avatar className="w-12 h-12 border-2 border-gray-700">
        <AvatarImage src={entry.avatar_url} />
        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
          {entry.display_name?.charAt(0) || '?'}
        </AvatarFallback>
      </Avatar>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className={`font-semibold truncate ${isCurrentUser ? 'text-amber-400 dark:text-amber-300' : 'text-white'}`}>
            {entry.display_name || (language === "ar" ? 'مجهول' : 'Anonymous')}
          </p>
          {entry.level && (
            <Badge variant="outline" className="text-xs border-gray-600 text-gray-400 dark:text-muted-foreground">
              {language === "ar" ? `مستوى ${entry.level}` : `Lvl ${entry.level}`}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1">
          {entry.current_streak > 0 && (
            <span className="flex items-center gap-1 text-xs text-orange-400 dark:text-orange-300">
              <Flame className="w-3 h-3" />
              {entry.current_streak} {language === "ar" ? "يوم متتالي" : "day streak"}
            </span>
          )}
          <span className="flex items-center gap-1 text-xs text-gray-500 dark:text-muted-foreground">
            <Award className="w-3 h-3" />
            {entry.badges_count || 0} {language === "ar" ? "شارة" : "badges"}
          </span>
        </div>
      </div>
      
      <div className="text-right">
        <p className="text-lg font-bold text-white">{entry.score.toLocaleString()}</p>
        <p className="text-xs text-gray-500 dark:text-muted-foreground">{language === "ar" ? "نقطة" : "points"}</p>
      </div>
    </motion.div>
  );
};

export const Leaderboard: React.FC<LeaderboardProps> = ({ studentId, onClose }) => {
  const { language, t, dir } = useLanguage();
  const [activeTab, setActiveTab] = useState<'weekly' | 'monthly' | 'all_time'>('weekly');
  const { leaderboard, loading } = useLeaderboard(activeTab, 100);

  // Filter out top 3 for the list
  const listEntries = leaderboard.filter(entry => entry.rank > 3);
  const top3 = leaderboard.slice(0, 3);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="w-full max-w-4xl mx-auto"
    >
      <Card className="bg-gradient-to-br from-gray-900/95 to-gray-800/90 border-gray-700/50 backdrop-blur-xl overflow-hidden">
        {/* Header */}
        <CardHeader className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/10 via-transparent to-blue-500/10 opacity-50" />
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 shadow-lg dark:shadow-none shadow-amber-500/30">
                  <Trophy className="w-6 h-6 text-black" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold text-white">{language === "ar" ? "لوحة الصدارة" : "Leaderboard"}</CardTitle>
                  <CardDescription className="text-gray-400 dark:text-muted-foreground">
                    {language === "ar" ? "نافس أفضل المتعلمين واحجز مكانك" : "Compete with top learners and earn your place"}
                  </CardDescription>
                </div>
              </div>
              {onClose && (
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg bg-gray-800/50 hover:bg-gray-700/50 text-gray-400 dark:text-muted-foreground hover:text-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Period Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="bg-gray-800/50 border border-gray-700/50 p-1 rounded-xl">
              <TabsTrigger
                value="weekly"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <Zap className="w-4 h-4 mr-2" />
                {language === "ar" ? "الأسبوعي" : "Weekly"}
              </TabsTrigger>
              <TabsTrigger
                value="monthly"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <TrendingUp className="w-4 h-4 mr-2" />
                {language === "ar" ? "الشهري" : "Monthly"}
              </TabsTrigger>
              <TabsTrigger
                value="all_time"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <Star className="w-4 h-4 mr-2" />
                {language === "ar" ? "الكلي" : "All Time"}
              </TabsTrigger>
            </TabsList>

            <TabsContent value={activeTab} className="mt-6">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                </div>
              ) : (
                <>
                  {/* Top 3 Podium */}
                  {top3.length > 0 && <TopThreePodium entries={top3} />}

                  {/* Rest of Leaderboard */}
                  <div className="space-y-2 max-h-[400px] overflow-y-auto custom-scrollbar">
                    <AnimatePresence>
                      {listEntries.map((entry, index) => (
                        <LeaderboardRow
                          key={entry.student_id}
                          entry={entry}
                          index={index}
                          isCurrentUser={entry.student_id === studentId}
                        />
                      ))}
                    </AnimatePresence>

                    {listEntries.length === 0 && top3.length === 0 && (
                      <div className="text-center py-12 text-gray-500 dark:text-muted-foreground">
                        <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>{language === "ar" ? "مفيش ترتيبات بعد" : "No rankings available yet"}</p>
                        <p className="text-sm mt-1">{language === "ar" ? "أكمل الاختبارات لتظهر في لوحة الصدارة" : "Complete quizzes to appear on the leaderboard"}</p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Compact Leaderboard Widget for Dashboard
export const LeaderboardWidget: React.FC = () => {
  const { language, t, dir } = useLanguage();
  const { leaderboard } = useLeaderboard('weekly', 5);

  return (
    <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <CardHeader className="relative z-10">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400 dark:text-amber-300" />
            {language === "ar" ? "أفضل المتعلمين" : "Top Performers"}
          </CardTitle>
          <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-400 dark:text-amber-300">
            {language === "ar" ? "أسبوعي" : "Weekly"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="relative z-10">
        <div className="space-y-3">
          {leaderboard.slice(0, 5).map((entry, index) => (
            <motion.div
              key={entry.student_id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className="flex items-center gap-3 p-2 rounded-lg bg-gray-800/30 hover:bg-gray-700/30 transition-colors"
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                index === 0 ? 'bg-yellow-500 text-black' :
                index === 1 ? 'bg-gray-400 text-gray-900 dark:text-foreground' :
                index === 2 ? 'bg-orange-400 text-orange-900 dark:text-orange-300' :
                'bg-gray-700 text-gray-400 dark:text-muted-foreground'
              }`}>
                {entry.rank}
              </div>
              <Avatar className="w-8 h-8">
                <AvatarImage src={entry.avatar_url} />
                <AvatarFallback className="bg-blue-500 text-white text-xs">
                  {entry.display_name?.charAt(0) || '?'}
                </AvatarFallback>
              </Avatar>
              <span className="flex-1 text-sm text-white truncate">{entry.display_name}</span>
              <span className="text-sm font-semibold text-amber-400 dark:text-amber-300">{entry.score.toLocaleString()}</span>
            </motion.div>
          ))}
          
          {leaderboard.length === 0 && (
            <div className="text-center py-6 text-gray-500 dark:text-muted-foreground text-sm">
              {language === "ar" ? "مفيش بيانات" : "No data available"}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default Leaderboard;
