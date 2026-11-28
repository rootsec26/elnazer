import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGamification } from '../hooks/useGamification';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, Badge, Progress } from './ui';
import { Award, Lock, Unlock, Sparkles, Star, Target, Zap, Flame, BookOpen, Trophy, Crown, Medal, Gem, ChevronRight, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { TranslationKey } from '../contexts/LanguageContext';

// Badge Color Schemes
const badgeColors = {
  gold: {
    bg: 'from-yellow-500/20 via-amber-500/10 to-yellow-500/20',
    border: 'border-yellow-500/50',
    text: 'text-yellow-400 dark:text-yellow-300',
    glow: 'shadow-yellow-500/30',
    icon: 'text-yellow-300 dark:text-yellow-300',
    shine: 'from-yellow-400/0 via-yellow-400/30 to-yellow-400/0'
  },
  silver: {
    bg: 'from-gray-400/20 via-gray-500/10 to-gray-400/20',
    border: 'border-gray-400/50 dark:border-white/50',
    text: 'text-gray-300 dark:text-slate-200',
    glow: 'shadow-gray-400/30',
    icon: 'text-gray-300 dark:text-slate-200',
    shine: 'from-gray-300/0 via-gray-300/30 to-gray-300/0'
  },
  bronze: {
    bg: 'from-orange-600/20 via-orange-700/10 to-orange-600/20',
    border: 'border-orange-500/50',
    text: 'text-orange-400 dark:text-orange-300',
    glow: 'shadow-orange-500/30',
    icon: 'text-orange-400 dark:text-orange-300',
    shine: 'from-orange-400/0 via-orange-400/30 to-orange-400/0'
  },
  platinum: {
    bg: 'from-cyan-400/20 via-blue-400/10 to-cyan-400/20',
    border: 'border-cyan-400/50',
    text: 'text-cyan-300 dark:text-cyan-300',
    glow: 'shadow-cyan-400/30',
    icon: 'text-cyan-300 dark:text-cyan-300',
    shine: 'from-cyan-300/0 via-cyan-300/30 to-cyan-300/0'
  },
  emerald: {
    bg: 'from-emerald-500/20 via-green-500/10 to-emerald-500/20',
    border: 'border-emerald-500/50',
    text: 'text-emerald-400 dark:text-emerald-300',
    glow: 'shadow-emerald-500/30',
    icon: 'text-emerald-400 dark:text-emerald-300',
    shine: 'from-emerald-400/0 via-emerald-400/30 to-emerald-400/0'
  },
  ruby: {
    bg: 'from-rose-500/20 via-red-500/10 to-rose-500/20',
    border: 'border-rose-500/50',
    text: 'text-rose-400 dark:text-rose-300',
    glow: 'shadow-rose-500/30',
    icon: 'text-rose-400 dark:text-rose-300',
    shine: 'from-rose-400/0 via-rose-400/30 to-rose-400/0'
  },
  blue: {
    bg: 'from-blue-500/20 via-indigo-500/10 to-blue-500/20',
    border: 'border-blue-500/50',
    text: 'text-blue-400 dark:text-blue-300',
    glow: 'shadow-blue-500/30',
    icon: 'text-blue-400 dark:text-blue-300',
    shine: 'from-blue-400/0 via-blue-400/30 to-blue-400/0'
  }
};

const rarityConfig = {
  common: { label: 'Common', color: 'text-gray-400 dark:text-muted-foreground', bg: 'bg-gray-500/20' },
  uncommon: { label: 'Uncommon', color: 'text-green-400 dark:text-green-300', bg: 'bg-green-500/20' },
  rare: { label: 'Rare', color: 'text-blue-400 dark:text-blue-300', bg: 'bg-blue-500/20' },
  epic: { label: 'Epic', color: 'text-blue-400 dark:text-blue-300', bg: 'bg-blue-500/20' },
  legendary: { label: 'Legendary', color: 'text-amber-400 dark:text-amber-300', bg: 'bg-amber-500/20' }
};

// Individual Badge Card Component
const BadgeCard: React.FC<{ 
  badge: any; 
  isEarned: boolean; 
  earnedAt?: string;
  index: number;
  progress?: number;
}> = ({ badge, isEarned, earnedAt, index, progress = 0 }) => {
  const colors = badgeColors[badge.color as keyof typeof badgeColors] || badgeColors.bronze;
  const rarity = rarityConfig[badge.rarity as keyof typeof rarityConfig] || rarityConfig.common;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.05, type: "spring", stiffness: 300 }}
      whileHover={isEarned ? { scale: 1.05, y: -4 } : { scale: 1.02 }}
      className={`relative group cursor-pointer ${isEarned ? '' : 'opacity-60'}`}
    >
      <div className={`
        relative overflow-hidden rounded-xl p-4 
        bg-gradient-to-br ${colors.bg} 
        border ${colors.border} 
        backdrop-blur-sm
        ${isEarned ? `shadow-lg ${colors.glow}` : 'border-gray-700'}
        transition-all duration-300
      `}>
        {/* Animated Shine Effect */}
        {isEarned && (
          <motion.div
            className={`absolute inset-0 bg-gradient-to-r ${colors.shine} opacity-0 group-hover:opacity-100`}
            initial={{ x: '-100%' }}
            whileHover={{ x: '100%' }}
            transition={{ duration: 0.6 }}
          />
        )}

        {/* Floating Particles for Legendary */}
        {isEarned && badge.rarity === 'legendary' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-1 h-1 bg-amber-400/60 rounded-full"
                style={{ left: `${20 + i * 30}%`, top: '30%' }}
                animate={{ y: [-10, -30, -10], opacity: [0, 1, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.3 }}
              />
            ))}
          </div>
        )}

        {/* Badge Content */}
        <div className="relative z-10">
          {/* Icon */}
          <motion.div 
            className={`w-14 h-14 rounded-xl flex items-center justify-center text-2xl mb-3 ${
              isEarned 
                ? `bg-gradient-to-br ${colors.bg} ${colors.icon}` 
                : 'bg-gray-800 text-gray-600 dark:text-muted-foreground'
            }`}
            whileHover={isEarned ? { rotate: [0, -10, 10, 0] } : {}}
            transition={{ duration: 0.5 }}
          >
            {badge.icon}
          </motion.div>

          {/* Name & Rarity */}
          <h3 className={`font-bold text-sm mb-1 ${isEarned ? colors.text : 'text-gray-500 dark:text-muted-foreground'}`}>
            {badge.name}
          </h3>
          <Badge className={`text-xs ${rarity.bg} ${rarity.color} border-0`}>
            {rarity.label}
          </Badge>

          {/* Description */}
          <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2 line-clamp-2">
            {badge.description}
          </p>

          {/* Earned Status */}
          {isEarned ? (
            <motion.div 
              className="mt-3 flex items-center gap-1 text-xs text-emerald-400 dark:text-emerald-300"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              <Unlock className="w-3 h-3" />
              <span>Earned {earnedAt && new Date(earnedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            </motion.div>
          ) : (
            <div className="mt-3 space-y-1">
              <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-muted-foreground">
                <Lock className="w-3 h-3" />
                <span>Locked</span>
              </div>
              {progress > 0 && (
                <div className="space-y-1">
                  <Progress value={progress} className="h-1" />
                  <span className="text-xs text-gray-600 dark:text-muted-foreground">{Math.round(progress)}% progress</span>
                </div>
              )}
            </div>
          )}

          {/* Points Reward */}
          <div className="mt-2 flex items-center gap-1 text-xs text-amber-400/80 dark:text-amber-300/80">
            <Sparkles className="w-3 h-3" />
            <span>+{badge.points_reward} pts</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// New Badge Notification Component
export const BadgeNotification: React.FC<{
  badges: any[];
  onDismiss: () => void;
}> = ({ badges, onDismiss }) => {
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (badges.length === 0) return;
    
    const timer = setInterval(() => {
      setCurrentIndex(prev => {
        if (prev >= badges.length - 1) {
          onDismiss();
          return 0;
        }
        return prev + 1;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [badges.length, onDismiss]);

  if (badges.length === 0) return null;

  const currentBadge = badges[currentIndex];
  const colors = badgeColors[currentBadge.color as keyof typeof badgeColors] || badgeColors.gold;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -50, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -50, scale: 0.9 }}
        className="fixed top-4 right-4 z-50"
      >
        <Card className={`
          bg-gradient-to-br ${colors.bg} 
          ${colors.border} 
          backdrop-blur-xl border-2 
          shadow-2xl ${colors.glow}
          max-w-sm
        `}>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <motion.div 
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${colors.bg} flex items-center justify-center text-3xl ${colors.icon} shadow-lg`}
                animate={{ 
                  rotate: [0, -5, 5, 0],
                  scale: [1, 1.1, 1]
                }}
                transition={{ duration: 0.5 }}
              >
                {currentBadge.icon}
              </motion.div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Badge className="bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 border-0">
                    <Sparkles className="w-3 h-3 mr-1" />
                    New Badge!
                  </Badge>
                </div>
                <h3 className={`font-bold text-lg ${colors.text}`}>
                  {currentBadge.name}
                </h3>
                <p className="text-sm text-gray-400 dark:text-muted-foreground mt-1">
                  {currentBadge.description}
                </p>
                <div className="mt-2 flex items-center gap-2 text-sm text-amber-400 dark:text-amber-300">
                  <Trophy className="w-4 h-4" />
                  <span>+{currentBadge.points_reward} points earned</span>
                </div>
              </div>
              <button 
                onClick={onDismiss}
                className="text-gray-400 dark:text-muted-foreground hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            {/* Progress dots for multiple badges */}
            {badges.length > 1 && (
              <div className="flex justify-center gap-1 mt-4">
                {badges.map((_, idx) => (
                  <div 
                    key={idx}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      idx === currentIndex ? 'bg-amber-400' : 'bg-gray-600'
                    }`}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
};

// Main DigitalBadges Component
export const DigitalBadges: React.FC<{ 
  studentId?: string;
  showTitle?: boolean;
}> = ({ studentId, showTitle = true }) => {
  const { badges, studentBadges, newBadges, markBadgesNotified, loading } = useGamification();
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showNotifications, setShowNotifications] = useState(true);

  const categories: { id: string; labelKey: TranslationKey; icon: typeof Award }[] = [
    { id: 'all', labelKey: 'badges.category.all', icon: Award },
    { id: 'achievement', labelKey: 'badges.category.achievements', icon: Trophy },
    { id: 'streak', labelKey: 'badges.category.streaks', icon: Flame },
    { id: 'quiz', labelKey: 'badges.category.quizMaster', icon: Target },
    { id: 'special', labelKey: 'badges.category.special', icon: Crown }
  ];

  const filteredBadges = selectedCategory === 'all' 
    ? badges 
    : badges.filter(b => b.category === selectedCategory);

  const earnedBadgeIds = new Set(studentBadges.map(sb => sb.badge_id));

  const handleDismissNotifications = () => {
    if (newBadges.length > 0) {
      markBadgesNotified(newBadges.map(b => b.badge_id));
    }
    setShowNotifications(false);
  };

  // Calculate progress for locked badges
  const getBadgeProgress = (badge: any) => {
    // TODO: Implement actual progress calculation based on user's current stats
    // For now, return 0 to show no progress until implemented
    return 0;
  };

  if (loading) {
    return (
      <Card className="bg-gray-900/50 border-gray-700">
        <CardContent className="p-8 text-center">
          <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin mx-auto" />
          <p className="text-gray-400 dark:text-muted-foreground mt-3">{t("badges.loading")}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* New Badge Notifications */}
      {showNotifications && newBadges.length > 0 && (
        <BadgeNotification 
          badges={newBadges} 
          onDismiss={handleDismissNotifications}
        />
      )}

      {/* Stats Header */}
      {showTitle && (
        <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-transparent to-blue-500/5" />
          <CardHeader className="relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-600 shadow-lg dark:shadow-none shadow-amber-500/30">
                  <Medal className="w-6 h-6 text-black" />
                </div>
                <div>
                  <CardTitle className="text-2xl font-bold text-white">{t("badges.title")}</CardTitle>
                  <CardDescription className="text-gray-400 dark:text-muted-foreground">
                    {t("badges.subtitle")}
                  </CardDescription>
                </div>
              </div>
              <div className="text-end">
                <p className="text-3xl font-bold text-amber-400 dark:text-amber-300">{studentBadges.length}/{badges.length}</p>
                <p className="text-sm text-gray-500 dark:text-muted-foreground">{t("badges.collected")}</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="relative z-10">
            {/* Category Progress */}
            <div className="grid grid-cols-5 gap-2">
              {categories.filter(c => c.id !== 'all').map(cat => {
                const catBadges = badges.filter(b => b.category === cat.id);
                const earnedInCat = studentBadges.filter(sb => 
                  catBadges.some(b => b.id === sb.badge_id)
                ).length;
                const Icon = cat.icon;
                
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`p-3 rounded-xl text-center transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-amber-500/20 border border-amber-500/50'
                        : 'bg-gray-800/50 border border-gray-700/50 hover:bg-gray-700/50'
                    }`}
                  >
                    <Icon className={`w-5 h-5 mx-auto mb-1 ${
                      selectedCategory === cat.id ? 'text-amber-400 dark:text-amber-300' : 'text-gray-400 dark:text-muted-foreground'
                    }`} />
                    <p className="text-xs text-gray-400 dark:text-muted-foreground">{t(cat.labelKey)}</p>
                    <p className={`text-sm font-bold ${
                      selectedCategory === cat.id ? 'text-amber-400 dark:text-amber-300' : 'text-white'
                    }`}>
                      {earnedInCat}/{catBadges.length}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {categories.map(cat => {
          const Icon = cat.icon;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                selectedCategory === cat.id
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-600 text-black'
                  : 'bg-gray-800/50 text-gray-400 dark:text-muted-foreground hover:bg-gray-700/50 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t(cat.labelKey)}
            </button>
          );
        })}
      </div>

      {/* Badges Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        <AnimatePresence mode="popLayout">
          {filteredBadges.map((badge, index) => (
            <BadgeCard
              key={badge.id}
              badge={badge}
              isEarned={earnedBadgeIds.has(badge.id)}
              earnedAt={studentBadges.find(sb => sb.badge_id === badge.id)?.earned_at}
              index={index}
              progress={earnedBadgeIds.has(badge.id) ? 100 : getBadgeProgress(badge)}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Featured Badges Section */}
      {studentBadges.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Gem className="w-5 h-5 text-amber-400 dark:text-amber-300" />
            {t("badges.recentlyEarned")}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {studentBadges.slice(0, 4).map((badge, index) => (
              <BadgeCard
                key={badge.student_badge_id}
                badge={badge}
                isEarned={true}
                earnedAt={badge.earned_at}
                index={index}
                progress={100}
              />
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};

// Compact Badges Widget for Dashboard
export const BadgesWidget: React.FC = () => {
  const { t } = useLanguage();
  const { studentBadges, badges, loading } = useGamification();

  const recentBadges = studentBadges.slice(0, 4);

  return (
    <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <CardHeader className="relative z-10">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400 dark:text-amber-300" />
            {t("badges.yourBadges")}
          </CardTitle>
          <Badge variant="outline" className="text-xs border-amber-500/30 text-amber-400 dark:text-amber-300">
            {studentBadges.length}/{badges.length}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="relative z-10">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-6 h-6 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
          </div>
        ) : recentBadges.length > 0 ? (
          <div className="grid grid-cols-4 gap-2">
            {recentBadges.map((badge, index) => (
              <motion.div
                key={badge.student_badge_id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className="aspect-square rounded-xl bg-gradient-to-br from-gray-800/50 to-gray-700/30 border border-gray-600/30 flex flex-col items-center justify-center p-2 hover:border-amber-500/30 transition-colors"
              >
                <span className="text-2xl mb-1">{badge.icon}</span>
                <span className="text-[10px] text-gray-400 dark:text-muted-foreground text-center line-clamp-1">{badge.name}</span>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-6">
            <div className="w-12 h-12 rounded-full bg-gray-800 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-6 h-6 text-gray-600 dark:text-muted-foreground" />
            </div>
            <p className="text-sm text-gray-500 dark:text-muted-foreground">{t("badges.noBadges")}</p>
            <p className="text-xs text-gray-600 dark:text-muted-foreground mt-1">{t("badges.noBadgesHint")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DigitalBadges;
