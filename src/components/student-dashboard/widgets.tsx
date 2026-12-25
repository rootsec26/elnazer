import React, { useState } from "react";
import { motion } from "@/lib/motion";
import { Card, CardContent, Badge, Button } from "../ui";
import { useLanguage } from "../../contexts/LanguageContext";
import { getDateLocale } from "../../lib/formatDate";
import { AlertCircle, Bell, Calendar, ChevronRight, Clock3, FileText, PlayCircle, Trophy, X, TrendingUp, TrendingDown, Crown, Flame, CheckCircle2, Sparkles } from "lucide-react";

export interface PendingItem {
  id: string;
  type: 'lesson' | 'exam' | 'quiz';
  title: string;
  courseName: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
}

// Circular Progress Component with Glassmorphism
export interface CircularProgressProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  sublabel?: string;
  variant?: 'gold' | 'blue' | 'emerald';
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  percentage,
  size = 180,
  strokeWidth = 14,
  label,
  sublabel,
  variant = 'gold'
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const variantColors = {
    gold: { primary: '#F59E0B', secondary: '#FBBF24', glow: 'rgba(245, 158, 11, 0.5)' },
    blue: { primary: '#3B82F6', secondary: '#60A5FA', glow: 'rgba(59, 130, 246, 0.5)' },
    emerald: { primary: '#10B981', secondary: '#34D399', glow: 'rgba(16, 185, 129, 0.5)' }
  };

  const colors = variantColors[variant];

  return (
    <motion.div 
      className="relative flex flex-col items-center"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <div className="relative" style={{ width: size, height: size }}>
        {/* Glow effect */}
        <div 
          className="absolute inset-0 rounded-full blur-xl opacity-30"
          style={{ background: colors.glow }}
        />
        {/* Background circle */}
        <svg className="transform -rotate-90 relative z-10" width={size} height={size}>
          <defs>
            <linearGradient id={`gradient-${variant}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colors.primary} />
              <stop offset="100%" stopColor={colors.secondary} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth={strokeWidth}
          />
          {/* Progress circle */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#gradient-${variant})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut", delay: 0.3 }}
          />
        </svg>
        {/* Center content with glass effect */}
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20">
          <div className="w-[calc(100%-28px)] h-[calc(100%-28px)] rounded-full bg-white/5 dark:bg-white/[0.06] backdrop-blur-sm flex flex-col items-center justify-center border border-white/10">
            <motion.span 
              className="text-4xl font-bold text-white"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
            >
              {Math.round(percentage)}%
            </motion.span>
          </div>
        </div>
      </div>
      <motion.p 
        className="mt-4 text-lg font-semibold text-white"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
      >
        {label}
      </motion.p>
      {sublabel && (
        <motion.p 
          className="text-sm text-gray-400 dark:text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.1 }}
        >
          {sublabel}
        </motion.p>
      )}
    </motion.div>
  );
};

// Linear Progress Bar Component with Glassmorphism
export interface ProgressBarProps {
  percentage: number;
  label: string;
  value: string;
  variant?: 'gold' | 'blue' | 'emerald' | 'purple';
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ percentage, label, value, variant = 'gold' }) => {
  const variantStyles = {
    gold: 'from-amber-500 to-yellow-400 shadow-amber-500/30',
    blue: 'from-blue-500 to-cyan-400 shadow-blue-500/30',
    emerald: 'from-emerald-500 to-green-400 shadow-emerald-500/30',
    purple: 'from-blue-500 to-violet-400 shadow-blue-500/30'
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <span className="text-sm text-gray-300 dark:text-slate-200 font-medium">{label}</span>
        <span className="text-sm font-bold text-white bg-white/10 dark:bg-white/[0.06] px-2 py-0.5 rounded">{value}</span>
      </div>
      <div className="h-3 bg-gray-800/50 rounded-full overflow-hidden backdrop-blur-sm border border-white/5">
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${variantStyles[variant]} shadow-lg`}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
          transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
        />
      </div>
    </div>
  );
};

// Stat Card Component with Premium Glassmorphism
export interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subvalue?: string;
  color: "gold" | "blue" | "emerald" | "purple" | "rose";
  delay?: number;
  trend?: 'up' | 'down' | 'neutral';
}

export const StatCard: React.FC<StatCardProps> = ({ icon, label, value, subvalue, color, delay = 0, trend = 'neutral' }) => {
  const colorClasses = {
    gold: "from-amber-500/20 via-yellow-600/10 to-amber-500/20 border-amber-500/30 shadow-amber-500/20",
    blue: "from-blue-500/20 via-cyan-600/10 to-blue-500/20 border-blue-500/30 shadow-blue-500/20",
    emerald: "from-emerald-500/20 via-green-600/10 to-emerald-500/20 border-emerald-500/30 shadow-emerald-500/20",
    purple: "from-blue-500/20 via-violet-600/10 to-blue-500/20 border-blue-500/30 shadow-blue-500/20",
    rose: "from-rose-500/20 via-pink-600/10 to-rose-500/20 border-rose-500/30 shadow-rose-500/20"
  };

  const iconColors = {
    gold: "text-amber-400 dark:text-amber-300 bg-amber-500/10",
    blue: "text-blue-400 dark:text-blue-300 bg-blue-500/10",
    emerald: "text-emerald-400 dark:text-emerald-300 bg-emerald-500/10",
    purple: "text-blue-400 dark:text-blue-300 bg-blue-500/10",
    rose: "text-rose-400 dark:text-rose-300 bg-rose-500/10"
  };

  const trendIcons = {
    up: <TrendingUp className="w-4 h-4 text-emerald-400 dark:text-emerald-300" />,
    down: <TrendingDown className="w-4 h-4 text-rose-400 dark:text-rose-300" />,
    neutral: null
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: delay * 0.1 }}
      whileHover={{ scale: 1.02, y: -4 }}
    >
      <Card
        className={`bg-gradient-to-br ${colorClasses[color]} backdrop-blur border hover:shadow-xl transition-all duration-500 group overflow-hidden relative`}
      >
        {/* Animated background shine */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
        
        <CardContent className="p-6 relative z-10">
          <div className="flex items-start justify-between">
            <motion.div 
              className={`p-3 rounded-xl ${iconColors[color]} backdrop-blur-sm border border-white/10`}
              whileHover={{ rotate: 5, scale: 1.1 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              {icon}
            </motion.div>
            {trendIcons[trend] && (
              <div className="flex items-center gap-1 bg-white/5 dark:bg-white/[0.06] px-2 py-1 rounded-full">
                {trendIcons[trend]}
              </div>
            )}
          </div>
          <div className="mt-4">
            <motion.p 
              className="text-3xl font-bold text-white"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: delay * 0.1 + 0.2 }}
            >
              {value}
            </motion.p>
            <p className="text-sm text-gray-400 dark:text-muted-foreground mt-1">{label}</p>
            {subvalue && (
              <p className={`text-xs mt-2 ${iconColors[color].split(' ')[0]}`}>{subvalue}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Gamification Level Card with Premium Glassmorphism
export const LevelCard: React.FC<{ level: number; points: number; streakDays: number }> = ({
  level,
  points,
  streakDays
}) => {
  const { language, t, dir } = useLanguage();
  const nextLevelPoints = Math.pow((level) * 10, 2);
  const progress = Math.min(100, (points / nextLevelPoints) * 100);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <Card className="relative overflow-hidden bg-gradient-to-br from-amber-500/10 via-yellow-600/5 to-amber-500/10 border-amber-500/30 backdrop-blur">
        {/* Animated aurora background */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -inset-[100%] bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-amber-500/10 animate-pulse blur-3xl" />
        </div>
        
        {/* Floating particles effect */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {[...Array(5)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 bg-amber-400/30 rounded-full"
              style={{
                left: `${20 + i * 15}%`,
                top: `${30 + (i % 2) * 40}%`,
              }}
              animate={{
                y: [0, -20, 0],
                opacity: [0.3, 0.8, 0.3],
              }}
              transition={{
                duration: 3 + i * 0.5,
                repeat: Infinity,
                delay: i * 0.3,
              }}
            />
          ))}
        </div>
        
        <CardContent className="relative p-6 z-10">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <motion.div 
                className="relative"
                whileHover={{ scale: 1.1, rotate: 5 }}
                transition={{ type: "spring", stiffness: 300 }}
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-600 flex items-center justify-center shadow-xl dark:shadow-none shadow-amber-500/40">
                  <Crown className="w-10 h-10 text-black" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-black border-2 border-amber-400 flex items-center justify-center shadow-lg dark:shadow-none">
                  <span className="text-xs font-bold text-amber-400 dark:text-amber-300">{level}</span>
                </div>
                {/* Glow ring */}
                <div className="absolute inset-0 rounded-full border-2 border-amber-400/30 animate-ping" style={{ animationDuration: '2s' }} />
              </motion.div>
              <div>
                <p className="text-xl font-bold text-white">{language === "ar" ? `المستوى ${level}` : `Level ${level}`}</p>
                <p className="text-sm text-amber-400 dark:text-amber-300 font-medium">{points.toLocaleString()} {language === "ar" ? "نقطة" : "Points"}</p>
              </div>
            </div>
            
            {streakDays > 0 && (
              <motion.div 
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-orange-500/20 to-red-500/20 border border-orange-500/30 backdrop-blur-sm"
                initial={{ x: 20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.3 }}
                whileHover={{ scale: 1.05 }}
              >
                <Flame className="w-5 h-5 text-orange-500 dark:text-orange-400 animate-pulse" />
                <span className="font-bold text-orange-400 dark:text-orange-300">{streakDays} {language === "ar" ? "يوم على بعض" : "Day Streak"}</span>
              </motion.div>
            )}
          </div>
          
          {/* Progress to next level */}
          <div className="mt-6">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-400 dark:text-muted-foreground">{language === "ar" ? `التقدم لمستوى ${level + 1}` : `Progress to Level ${level + 1}`}</span>
              <span className="text-amber-400 dark:text-amber-300 font-semibold">{Math.round(progress)}%</span>
            </div>
            <div className="h-3 bg-gray-800/50 rounded-full overflow-hidden backdrop-blur-sm border border-white/5">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 shadow-lg dark:shadow-none shadow-amber-500/30"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
              />
            </div>
            <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2">
              {(nextLevelPoints - points).toLocaleString()} {language === "ar" ? "نقطة عشان مستوى" : "points needed for Level"} {level + 1}
            </p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

// Achievement Badge with Enhanced Glassmorphism
export const AchievementBadge: React.FC<{ achievement: any; earned: boolean; index: number }> = ({ achievement, earned, index }) => {
  const { language, t, dir } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={earned ? { scale: 1.05, y: -4 } : {}}
      className={`relative p-4 rounded-xl border transition-all duration-300 backdrop-blur-sm ${
        earned
          ? "bg-gradient-to-br from-amber-500/20 via-yellow-600/10 to-amber-500/20 border-amber-500/50 shadow-lg shadow-amber-500/20 cursor-pointer"
          : "bg-gray-800/30 border-gray-700/50 opacity-50 grayscale"
      }`}
    >
      {earned && (
        <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg dark:shadow-none">
          <CheckCircle2 className="w-3 h-3 text-white" />
        </div>
      )}
      <motion.div 
        className="text-3xl mb-2"
        animate={earned ? { rotate: [0, -10, 10, 0] } : {}}
        transition={{ duration: 0.5, delay: index * 0.1 + 0.5 }}
      >
        {achievement.icon || "🏆"}
      </motion.div>
      <p className={`font-bold text-sm ${earned ? "text-white" : "text-gray-500 dark:text-muted-foreground"}`}>
        {achievement.name}
      </p>
      <p className="text-xs text-gray-400 dark:text-muted-foreground mt-1 line-clamp-2">{achievement.description}</p>
      {earned && achievement.earned_at && (
        <p className="text-xs text-amber-400 dark:text-amber-300 mt-2 flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          {language === "ar" ? `اتجمعت ${new Date(achievement.earned_at).toLocaleDateString(getDateLocale(language), { month: "short", day: "numeric" })}` : `Earned ${new Date(achievement.earned_at).toLocaleDateString(getDateLocale(language), { month: "short", day: "numeric" })}`}
        </p>
      )}
      {!earned && (
        <p className="text-xs text-gray-500 dark:text-muted-foreground mt-2 flex items-center gap-1">
          <Sparkles className="w-3 h-3" />
          {achievement.points_reward} {language === "ar" ? "نقطة" : "points"}
        </p>
      )}
    </motion.div>
  );
};

// Smart Alerts System Component
export interface SmartAlertsProps {
  pendingItems: PendingItem[];
  onDismiss: (id: string) => void;
  onAction: (item: PendingItem) => void;
}

export const SmartAlerts: React.FC<SmartAlertsProps> = ({ pendingItems, onDismiss, onAction }) => {
  const { language, t, dir } = useLanguage();
  const [currentAlertIndex, setCurrentAlertIndex] = useState(0);

  if (pendingItems.length === 0) return null;

  const currentAlert = pendingItems[currentAlertIndex];
  const priorityColors = {
    high: 'from-rose-500/20 to-red-600/20 border-rose-500/50 text-rose-400 dark:text-rose-300',
    medium: 'from-amber-500/20 to-yellow-600/20 border-amber-500/50 text-amber-400 dark:text-amber-300',
    low: 'from-blue-500/20 to-cyan-600/20 border-blue-500/50 text-blue-400 dark:text-blue-300'
  };

  const priorityIcons = {
    high: <AlertCircle className="w-5 h-5" />,
    medium: <Bell className="w-5 h-5" />,
    low: <Clock3 className="w-5 h-5" />
  };

  const typeIcons = {
    lesson: <PlayCircle className="w-5 h-5" />,
    exam: <FileText className="w-5 h-5" />,
    quiz: <Trophy className="w-5 h-5" />
  };

  const typeLabels = {
    lesson: language === "ar" ? 'درس' : 'Lesson',
    exam: language === "ar" ? 'اختبار' : 'Exam',
    quiz: language === "ar" ? 'اختبار' : 'Quiz'
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="mb-6"
    >
      <Card className={`relative overflow-hidden bg-gradient-to-br ${priorityColors[currentAlert.priority]} backdrop-blur`}>
        {/* Animated background */}
        <div className="absolute inset-0 overflow-hidden">
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"
            animate={{ x: ['-100%', '100%'] }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          />
        </div>

        <CardContent className="relative p-5 z-10">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4 flex-1">
              <motion.div 
                className="p-3 rounded-xl bg-white/10 dark:bg-white/[0.06] backdrop-blur-sm"
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                {priorityIcons[currentAlert.priority]}
              </motion.div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="bg-white/10 dark:bg-white/[0.06] text-xs border-white/20">
                    {typeIcons[currentAlert.type]}
                    <span className="ml-1">{typeLabels[currentAlert.type]}</span>
                  </Badge>
                  {currentAlert.deadline && (
                    <span className="text-xs text-gray-400 dark:text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {language === "ar" ? `المعاد ${new Date(currentAlert.deadline).toLocaleDateString(getDateLocale(language), { month: 'short', day: 'numeric' })}` : `Due ${new Date(currentAlert.deadline).toLocaleDateString(getDateLocale(language), { month: 'short', day: 'numeric' })}`}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-white mb-1">
                  {currentAlert.type === 'lesson' ? (language === "ar" ? 'كمّل تعلّمك' : 'Continue Your Learning') :
                   currentAlert.type === 'exam' ? (language === "ar" ? 'كمّل اختبارك' : 'Complete Your Exam') : (language === "ar" ? 'خلّص اختبارك' : 'Take Your Quiz')}
                </h3>
                <p className="text-sm text-gray-300 dark:text-slate-200">
                  <span className="font-semibold text-white">{currentAlert.title}</span>
                  {' '}{language === "ar" ? 'في' : 'in'}{' '}
                  <span className="text-amber-400 dark:text-amber-300">{currentAlert.courseName}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={() => onAction(currentAlert)}
                className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold hover:shadow-lg dark:hover:shadow-none hover:shadow-amber-500/30 transition-all"
              >
                {currentAlert.type === 'lesson' ? (language === "ar" ? 'اتفرج دلوقتي' : 'Watch Now') : (language === "ar" ? 'ابدأ دلوقتي' : 'Start Now')}
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onDismiss(currentAlert.id)}
                className="text-gray-400 dark:text-muted-foreground hover:text-white hover:bg-white/10 dark:hover:bg-white/[0.06]"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Progress indicator for multiple alerts */}
          {pendingItems.length > 1 && (
            <div className="flex items-center gap-2 mt-4">
              <span className="text-xs text-gray-500 dark:text-muted-foreground">
                {language === "ar" ? `${currentAlertIndex + 1} من ${pendingItems.length}` : `${currentAlertIndex + 1} of ${pendingItems.length}`}
              </span>
              <div className="flex-1 flex gap-1">
                {pendingItems.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setCurrentAlertIndex(idx)}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      idx === currentAlertIndex ? 'w-8 bg-amber-400' : 'w-4 bg-white/20 hover:bg-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
