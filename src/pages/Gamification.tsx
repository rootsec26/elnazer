import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGamification } from '../hooks/useGamification';
import { Leaderboard } from '../components/Leaderboard';
import { DigitalBadges, BadgeNotification } from '../components/DigitalBadges';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Tabs, TabsContent, TabsList, TabsTrigger, Badge, Progress, Avatar, AvatarFallback, AvatarImage } from '../components/ui';
import { 
  Trophy, Medal, Target, Zap, Flame, Crown, Star, TrendingUp, 
  Award, Sparkles, Gem, BarChart3, Users, ChevronRight, 
  Lock, Unlock, ChevronLeft, Gamepad2, Layers
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getDateLocale } from '../lib/formatDate';

// Rank Progress Card Component
const RankProgressCard: React.FC<{ studentRank: any }> = ({ studentRank }) => {
  const { language, t, dir } = useLanguage();
  const nextRankScore = studentRank ? Math.ceil(studentRank.weekly_score / 100) * 100 : 100;
  const progress = studentRank ? (studentRank.weekly_score / nextRankScore) * 100 : 0;
  
  return (
    <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden relative group">
      <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-transparent to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <CardHeader className="relative z-10">
        <CardTitle className="text-xl font-bold text-white flex items-center gap-2">
          <Target className="w-5 h-5 text-amber-400 dark:text-amber-300" />
          {language === "ar" ? "تقدم ترتيبك" : "Your Rank Progress"}
        </CardTitle>
        <CardDescription className="text-gray-400 dark:text-muted-foreground">
          {language === "ar" ? "تتبع مركزك وتنافس على الصدارة" : "Track your position and compete for top ranks"}
        </CardDescription>
      </CardHeader>

      <CardContent className="relative z-10 space-y-6">
        {/* Weekly Rank */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400 dark:text-yellow-300" />
              <span className="text-sm text-gray-300 dark:text-slate-200">{language === "ar" ? "الترتيب الأسبوعي" : "Weekly Rank"}</span>
            </div>
            <span className="text-2xl font-bold text-yellow-400 dark:text-yellow-300">
              {studentRank?.weekly_rank ? `#${studentRank.weekly_rank}` : language === "ar" ? "غير مصنف" : 'Unranked'}
            </span>
          </div>
          {studentRank?.weekly_rank && (
            <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-muted-foreground">
              <span>{language === "ar" ? `ضمن أعلى ${studentRank.top_percentage}% من الطلاب` : `Top ${studentRank.top_percentage}% of students`}</span>
              <TrendingUp className="w-3 h-3 text-emerald-400 dark:text-emerald-300" />
            </div>
          )}
          <Progress value={progress} className="h-2" />
          <div className="flex justify-between text-xs text-gray-500 dark:text-muted-foreground">
            <span>{studentRank?.weekly_score || 0} {language === "ar" ? "نقطة" : "pts"}</span>
            <span>{nextRankScore} {language === "ar" ? "نقطة للترتيب التالي" : "pts for next rank"}</span>
          </div>
        </div>

        {/* Monthly Rank */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400 dark:text-blue-300" />
              <span className="text-sm text-gray-300 dark:text-slate-200">{language === "ar" ? "الترتيب الشهري" : "Monthly Rank"}</span>
            </div>
            <span className="text-xl font-bold text-blue-400 dark:text-blue-300">
              {studentRank?.monthly_rank ? `#${studentRank.monthly_rank}` : language === "ar" ? "غير مصنف" : 'Unranked'}
            </span>
          </div>
          <Progress value={studentRank ? (studentRank.monthly_score / (Math.ceil(studentRank.monthly_score / 500) * 500 || 500)) * 100 : 0} className="h-2" />
          <div className="flex justify-between text-xs text-gray-500 dark:text-muted-foreground">
            <span>{studentRank?.monthly_score || 0} {language === "ar" ? "نقطة" : "pts"}</span>
          </div>
        </div>

        {/* All Time Rank */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-purple-400 dark:text-purple-300" />
              <span className="text-sm text-gray-300 dark:text-slate-200">{language === "ar" ? "الترتيب الكلي" : "All-Time Rank"}</span>
            </div>
            <span className="text-xl font-bold text-purple-400 dark:text-purple-300">
              {studentRank?.all_time_rank ? `#${studentRank.all_time_rank}` : language === "ar" ? "غير مصنف" : 'Unranked'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-muted-foreground">
            <span>{studentRank?.all_time_score?.toLocaleString() || 0} {language === "ar" ? "نقطة إجمالية" : "total points"}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Stats Overview Card
const StatsOverviewCard: React.FC<{ 
  studentBadges: any[]; 
  activities: any[];
  weeklyLeaderboard: any[];
}> = ({ studentBadges, activities, weeklyLeaderboard }) => {
  const { language, t, dir } = useLanguage();
  const legendaryBadges = studentBadges.filter(b => b.rarity === 'legendary').length;
  const epicBadges = studentBadges.filter(b => b.rarity === 'epic').length;
  const totalPoints = activities.reduce((sum, a) => sum + (a.points_change || 0), 0);

  const stats = [
    { 
      label: language === "ar" ? 'إجمالي الشارات' : 'Total Badges', 
      value: studentBadges.length, 
      icon: Award,
      color: 'text-amber-400 dark:text-amber-300',
      bg: 'bg-amber-500/20'
    },
    { 
      label: language === "ar" ? 'أسطورية' : 'Legendary', 
      value: legendaryBadges, 
      icon: Crown,
      color: 'text-purple-400 dark:text-purple-300',
      bg: 'bg-purple-500/20'
    },
    { 
      label: language === "ar" ? 'شارات ملحمية' : 'Epic Badges', 
      value: epicBadges, 
      icon: Star,
      color: 'text-blue-400 dark:text-blue-300',
      bg: 'bg-blue-500/20'
    },
    { 
      label: language === "ar" ? 'النقاط المكتسبة' : 'Points Earned', 
      value: totalPoints.toLocaleString(), 
      icon: Gem,
      color: 'text-emerald-400 dark:text-emerald-300',
      bg: 'bg-emerald-500/20'
    }
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((stat, index) => (
        <motion.div
          key={stat.label}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
        >
          <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden group hover:border-gray-600 transition-colors">
            <CardContent className="p-4">
              <div className={`w-10 h-10 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <p className="text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-sm text-gray-400 dark:text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
};

// Recent Activity Component
const RecentActivity: React.FC<{ activities: any[] }> = ({ activities }) => {
  const { language, t, dir } = useLanguage();
  const recentActivities = activities.slice(0, 5);

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'badge_earned': return Award;
      case 'rank_changed': return TrendingUp;
      case 'points_earned': return Gem;
      case 'streak_milestone': return Flame;
      default: return Star;
    }
  };

  return (
    <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-400 dark:text-blue-300" />
          {language === "ar" ? "النشاط الأخير" : "Recent Activity"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {recentActivities.length > 0 ? (
          <div className="space-y-3">
            {recentActivities.map((activity, index) => {
              const Icon = getActivityIcon(activity.activity_type);
              return (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/30 border border-gray-700/30"
                >
                  <div className="w-10 h-10 rounded-lg bg-gray-700/50 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-gray-400 dark:text-muted-foreground" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-white">{activity.description}</p>
                    <p className="text-xs text-gray-500 dark:text-muted-foreground">
                      {new Date(activity.created_at).toLocaleDateString(getDateLocale(language), { 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                  {activity.points_change > 0 && (
                    <Badge className="bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 border-0">
                      +{activity.points_change}
                    </Badge>
                  )}
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500 dark:text-muted-foreground">
            <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{language === "ar" ? "لا يوجد نشاط حديث" : "No recent activity"}</p>
            <p className="text-sm mt-1">{language === "ar" ? "أكمل الاختبارات لكسب النقاط والشارات" : "Complete quizzes to earn points and badges"}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// Hero Section Component
const GamificationHero: React.FC = () => {
  const { language, t, dir } = useLanguage();
  return (
    <motion.div 
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 border border-gray-700/50 p-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {/* Animated Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div 
          className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl"
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3]
          }}
          transition={{ duration: 4, repeat: Infinity }}
        />
        <motion.div 
          className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl"
          animate={{ 
            scale: [1.2, 1, 1.2],
            opacity: [0.3, 0.5, 0.3]
          }}
          transition={{ duration: 4, repeat: Infinity, delay: 2 }}
        />
      </div>

      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="text-center md:text-left">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex items-center gap-2 mb-3 justify-center md:justify-start"
          >
            <Badge className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold">
              <Gamepad2 className="w-3 h-3 mr-1" />
              {language === "ar" ? "مركز الألعاب التعليمية" : "Gamification Hub"}
            </Badge>
          </motion.div>
          <motion.h1 
            className="text-4xl md:text-5xl font-bold text-white mb-4"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            {language === "ar" ? (
              <>
                نافس، اربح، و{' '}
                <span className="bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                  حقّق
                </span>
              </>
            ) : (
              <>
                Compete, Earn, &{' '}
                <span className="bg-gradient-to-r from-amber-400 to-yellow-500 bg-clip-text text-transparent">
                  Achieve
                </span>
              </>
            )}
          </motion.h1>
          <motion.p 
            className="text-lg text-gray-400 dark:text-muted-foreground max-w-xl"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            {language === "ar" ? "تسلق لوحة الصدارة، واجمع الشارات الأسطورية، وأثبت إتقانك. كل اختبار يقرّبك أكثر من التميّز." : "Climb the leaderboard, collect legendary badges, and prove your mastery. Every quiz brings you closer to greatness."}
          </motion.p>
        </div>

        <motion.div 
          className="flex items-center gap-4"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5 }}
        >
          <div className="relative">
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-xl shadow-amber-500/30">
              <Trophy className="w-12 h-12 text-black" />
            </div>
            <motion.div 
              className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Sparkles className="w-4 h-4 text-white" />
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Floating Stats */}
      <div className="relative z-10 mt-8 flex flex-wrap gap-4 justify-center md:justify-start">
        {[
          { icon: Users, label: language === "ar" ? 'المتنافسون النشطون' : 'Active Competitors', value: '--' },
          { icon: Medal, label: language === "ar" ? 'الشارات المتاحة' : 'Badges to Earn', value: '--' },
          { icon: Zap, label: language === "ar" ? 'المكافآت الأسبوعية' : 'Weekly Rewards', value: language === "ar" ? 'بلا حدود' : 'Unlimited' }
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-gray-800/50 backdrop-blur-sm border border-gray-700/50"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.6 + index * 0.1 }}
          >
            <stat.icon className="w-4 h-4 text-amber-400 dark:text-amber-300" />
            <span className="text-sm text-gray-300 dark:text-slate-200">{stat.label}:</span>
            <span className="text-sm font-semibold text-white">{stat.value}</span>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

// Main Gamification Page Component
const Gamification: React.FC = () => {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const { 
    badges, 
    studentBadges, 
    weeklyLeaderboard, 
    studentRank, 
    activities,
    newBadges,
    loading,
    markBadgesNotified
  } = useGamification();
  
  const [activeTab, setActiveTab] = useState('overview');

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
        >
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-amber-500/20 border-t-amber-500 animate-spin mx-auto" />
            <div className="absolute inset-0 w-20 h-20 rounded-full bg-amber-500/10 blur-xl animate-pulse mx-auto" />
          </div>
          <p className="text-gray-400 dark:text-muted-foreground mt-6">{language === "ar" ? "بنحمّل مركز الألعاب..." : "Loading gamification center..."}</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-12 relative overflow-hidden">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-[128px] animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-[128px] animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      {/* Badge Notifications */}
      {newBadges.length > 0 && (
        <BadgeNotification 
          badges={newBadges} 
          onDismiss={() => markBadgesNotified(newBadges.map(b => b.badge_id))}
        />
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {/* Hero Section */}
        <GamificationHero />

        {/* Stats Overview */}
        <div className="mt-8">
          <StatsOverviewCard 
            studentBadges={studentBadges} 
            activities={activities}
            weeklyLeaderboard={weeklyLeaderboard}
          />
        </div>

        {/* Main Content Tabs */}
        <div className="mt-8">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-gray-900/50 border border-gray-800/50 p-1 rounded-xl backdrop-blur-xl">
              <TabsTrigger
                value="overview"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <Layers className="w-4 h-4 mr-2" />
                {language === "ar" ? "نظرة عامة" : "Overview"}
              </TabsTrigger>
              <TabsTrigger
                value="leaderboard"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <Trophy className="w-4 h-4 mr-2" />
                {language === "ar" ? "لوحة الصدارة" : "Leaderboard"}
              </TabsTrigger>
              <TabsTrigger
                value="badges"
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
              >
                <Award className="w-4 h-4 mr-2" />
                {language === "ar" ? "الشارات" : "Badges"}
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="mt-6 space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Rank Progress */}
                <div className="lg:col-span-1">
                  <RankProgressCard studentRank={studentRank} />
                </div>

                {/* Recent Activity */}
                <div className="lg:col-span-2">
                  <RecentActivity activities={activities} />
                </div>
              </div>

              {/* Quick Leaderboard Preview */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-amber-400 dark:text-amber-300" />
                        {language === "ar" ? "لوحة الصدارة الأسبوعية" : "Weekly Leaderboard"}
                      </CardTitle>
                      <CardDescription className="text-gray-400 dark:text-muted-foreground">
                        {language === "ar" ? "أفضل 5 طلاب ده الأسبوع" : "Top 5 performers this week"}
                      </CardDescription>
                    </div>
                    <button 
                      onClick={() => setActiveTab('leaderboard')}
                      className="flex items-center gap-1 text-sm text-amber-400 dark:text-amber-300 hover:text-amber-300 dark:hover:text-amber-300 transition-colors"
                    >
                      {language === "ar" ? "عرض الكل" : "View All"}
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {weeklyLeaderboard.slice(0, 5).map((entry, index) => (
                        <motion.div
                          key={entry.student_id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          className={`flex items-center gap-3 p-3 rounded-lg ${
                            entry.student_id === user?.id
                              ? 'bg-amber-500/10 border border-amber-500/30'
                              : 'bg-gray-800/30'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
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
                          <span className={`flex-1 text-sm ${
                            entry.student_id === user?.id ? 'text-amber-400 dark:text-amber-300' : 'text-white'
                          }`}>
                            {entry.display_name}
                          </span>
                          <span className="text-sm font-semibold text-white">
                            {entry.score.toLocaleString()}
                          </span>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            {/* Leaderboard Tab */}
            <TabsContent value="leaderboard" className="mt-6">
              <Leaderboard studentId={user?.id} />
            </TabsContent>

            {/* Badges Tab */}
            <TabsContent value="badges" className="mt-6">
              <DigitalBadges studentId={user?.id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
};

export default Gamification;
