import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStudentAnalytics } from "../hooks/useStudentAnalytics";
import { useStudentSecurity } from "../hooks/useStudentSecurity";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { formatDate, getDateLocale } from "../lib/formatDate";
import { StudentTermsModal } from "../components/StudentTermsModal";
import { StudentBanBanner, ViolationWarnings } from "../components/StudentBanBanner";
import { LeaderboardWidget } from "../components/Leaderboard";
import { BadgesWidget, BadgeNotification } from "../components/DigitalBadges";
import { supabase } from "../lib/supabase";
import { useGamification } from "../hooks/useGamification";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Badge,
  Button
} from "../components/ui";
import {
  BookOpen,
  Clock,
  Trophy,
  Target,
  TrendingUp,
  Award,
  Flame,
  Star,
  GraduationCap,
  BarChart3,
  RefreshCw,
  Crown,
  AlertTriangle,
  PlayCircle,
  FileText,
  CheckCircle2,
  AlertCircle,
  Bell,
  X,
  ChevronRight,
  Sparkles,
  Zap,
  TrendingDown,
  Calendar,
  Clock3,
  Download,
  ScrollText
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from "recharts";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

// Types for Smart Alerts
interface PendingItem {
  id: string;
  type: 'lesson' | 'exam' | 'quiz';
  title: string;
  courseName: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
}

// Circular Progress Component with Glassmorphism
interface CircularProgressProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  sublabel?: string;
  variant?: 'gold' | 'blue' | 'emerald';
}

const CircularProgress: React.FC<CircularProgressProps> = ({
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
interface ProgressBarProps {
  percentage: number;
  label: string;
  value: string;
  variant?: 'gold' | 'blue' | 'emerald' | 'purple';
}

const ProgressBar: React.FC<ProgressBarProps> = ({ percentage, label, value, variant = 'gold' }) => {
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
interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  subvalue?: string;
  color: "gold" | "blue" | "emerald" | "purple" | "rose";
  delay?: number;
  trend?: 'up' | 'down' | 'neutral';
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, subvalue, color, delay = 0, trend = 'neutral' }) => {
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
        className={`bg-gradient-to-br ${colorClasses[color]} backdrop-blur-xl border hover:shadow-xl transition-all duration-500 group overflow-hidden relative`}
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
const LevelCard: React.FC<{ level: number; points: number; streakDays: number }> = ({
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
      <Card className="relative overflow-hidden bg-gradient-to-br from-amber-500/10 via-yellow-600/5 to-amber-500/10 border-amber-500/30 backdrop-blur-xl">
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
const AchievementBadge: React.FC<{ achievement: any; earned: boolean; index: number }> = ({ achievement, earned, index }) => {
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
interface SmartAlertsProps {
  pendingItems: PendingItem[];
  onDismiss: (id: string) => void;
  onAction: (item: PendingItem) => void;
}

const SmartAlerts: React.FC<SmartAlertsProps> = ({ pendingItems, onDismiss, onAction }) => {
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
      <Card className={`relative overflow-hidden bg-gradient-to-br ${priorityColors[currentAlert.priority]} backdrop-blur-xl`}>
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

// Enhanced Charts Components
const CurriculumCompletionChart: React.FC<{ courseProgress: any[] }> = ({ courseProgress }) => {
  const { language, t, dir } = useLanguage();
  const data = courseProgress.map(course => ({
    name: course.course_title.length > 15 ? course.course_title.substring(0, 15) + '...' : course.course_title,
    completed: course.completed_content,
    total: course.total_content,
    percentage: course.progress_percentage
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} stroke="#6B7280" tick={{ fill: '#6B7280' }} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="name" stroke="#6B7280" tick={{ fill: '#6B7280', fontSize: 11 }} width={100} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number, name: string) => [`${value}%`, language === "ar" ? 'التقدم' : 'Progress']}
            labelStyle={{ color: '#F59E0B' }}
          />
          <Bar dataKey="percentage" radius={[0, 4, 4, 0]}>
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.percentage >= 80 ? '#10B981' : entry.percentage >= 50 ? '#F59E0B' : '#3B82F6'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

const ExamPerformanceRadar: React.FC<{ scores: number[] }> = ({ scores }) => {
  const { language, t, dir } = useLanguage();
  // Generate mock subject data if no scores available
  const subjects = language === "ar" ? ['الرياضيات', 'الفيزياء', 'الكيمياء', 'الأحياء', 'التاريخ'] : ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History'];
  const data = subjects.map((subject, idx) => ({
    subject,
    score: scores[idx] || Math.floor(Math.random() * 40) + 60,
    fullMark: 100
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke="rgba(255,255,255,0.1)" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            name={language === "ar" ? "مستواك" : "Your Performance"}
            dataKey="score"
            stroke="#F59E0B"
            strokeWidth={2}
            fill="#F59E0B"
            fillOpacity={0.3}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number) => [`${value}%`, language === "ar" ? 'الدرجة' : 'Score']}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

const StudyTimeDistribution: React.FC<{ studyMinutes: number }> = ({ studyMinutes }) => {
  const { language, t, dir } = useLanguage();
  // Mock distribution data
  const data = [
    { name: language === "ar" ? 'فيديوهات' : 'Videos', value: Math.floor(studyMinutes * 0.6), color: '#F59E0B' },
    { name: language === "ar" ? 'قراءة' : 'Reading', value: Math.floor(studyMinutes * 0.25), color: '#3B82F6' },
    { name: language === "ar" ? 'اختبارات' : 'Quizzes', value: Math.floor(studyMinutes * 0.15), color: '#10B981' },
  ];

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={70}
            paddingAngle={5}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number) => [`${value} min`, language === "ar" ? 'الوقت' : 'Time']}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex justify-center gap-4 mt-2">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="text-xs text-gray-400 dark:text-muted-foreground">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Main Dashboard Component
export default function StudentDashboard() {
  const { language, t, dir } = useLanguage();
  const { analytics, courseProgress, achievements, loading, error, refresh } = useStudentAnalytics();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [refreshing, setRefreshing] = useState(false);
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [showCertModal, setShowCertModal] = useState(false);
  const [selectedCert, setSelectedCert] = useState<any>(null);

  // Gamification Data
  const { 
    studentBadges, 
    studentRank, 
    newBadges, 
    checkAndAwardBadges,
    markBadgesNotified 
  } = useGamification();

  // Check for new badges on mount
  useEffect(() => {
    checkAndAwardBadges();
  }, [checkAndAwardBadges]);

  // Fetch certificates from issued_certificates + profiles fallback + localStorage
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      try {
        const all: any[] = [];

        // Try issued_certificates table
        const { data: issued } = await supabase
          .from("issued_certificates")
          .select("*")
          .eq("student_id", user.id)
          .order("issued_at", { ascending: false });
        if (issued) all.push(...issued);

        // profiles.certificates does not exist in the live schema — the
        // normalized issued_certificates table + localStorage are the only
        // certificate sources now.

        // localStorage fallback
        try {
          const local = JSON.parse(localStorage.getItem("honor_certificates_" + user.id) || "[]");
          all.push(...local);
        } catch { /* noop */ }

        setCertificates(all);
      } catch { /* noop */ }
    })();
  }, [user?.id]);

  // Security & Terms
  const {
    banStatus,
    termsAccepted,
    checking: checkingSecurity,
    logoutCount,
    deviceSwitches,
    wrongCodeAttempts,
    refreshTermsStatus,
  } = useStudentSecurity(user?.id);

  const [showTermsModal, setShowTermsModal] = useState(false);

  // Show terms modal if not accepted
  useEffect(() => {
    if (termsAccepted === false) {
      setShowTermsModal(true);
    }
  }, [termsAccepted]);

  // Generate pending items from course progress
  useEffect(() => {
    if (courseProgress.length > 0) {
      const items: PendingItem[] = [];
      courseProgress.forEach(course => {
        // Add incomplete lessons
        if (course.completed_videos < course.total_videos) {
          items.push({
            id: `lesson-${course.course_id}`,
            type: 'lesson',
            title: language === "ar" ? `الدرس الجاي في ${course.course_title}` : `Next Lesson in ${course.course_title}`,
            courseName: course.course_title,
            priority: course.progress_percentage < 30 ? 'high' : course.progress_percentage < 70 ? 'medium' : 'low'
          });
        }
      });
      setPendingItems(items.slice(0, 3));
    }
  }, [courseProgress]);

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
    toast.success(language === "ar" ? "اتحدّثت لوحة المعلومات بنجاح" : "Dashboard updated successfully");
  };

  // Handle alert actions
  const handleAlertAction = (item: PendingItem) => {
    if (item.type === 'lesson') {
      navigate(`/courses/${item.id.replace('lesson-', '')}`);
    } else {
      navigate('/quizzes');
    }
  };

  const handleDismissAlert = (id: string) => {
    setPendingItems(prev => prev.filter(item => item.id !== id));
  };

  // Format quiz scores for chart
  const quizChartData = analytics?.recent_quiz_scores
    ? [...analytics.recent_quiz_scores]
        .reverse()
        .slice(0, 10)
        .map((score, index) => ({
          name: `Quiz ${index + 1}`,
          score: Math.round(score.score),
          date: new Date(score.taken_at).toLocaleDateString(getDateLocale(language), { month: "short", day: "numeric" })
        }))
    : [];

  // Calculate overall progress
  const overallProgress = courseProgress.length > 0
    ? courseProgress.reduce((sum, c) => sum + c.progress_percentage, 0) / courseProgress.length
    : 0;

  // Total study hours
  const studyHours = Math.floor((analytics?.total_study_minutes || 0) / 60);
  const studyMinutes = (analytics?.total_study_minutes || 0) % 60;

  if (loading || checkingSecurity) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <motion.div 
          className="text-center"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          <div className="relative">
            <div className="w-20 h-20 rounded-full border-4 border-amber-500/20 border-t-amber-500 animate-spin mx-auto" />
            <div className="absolute inset-0 w-20 h-20 rounded-full bg-amber-500/10 blur-xl animate-pulse mx-auto" />
          </div>
          <p className="text-gray-400 dark:text-muted-foreground mt-6">
            {checkingSecurity ? (language === "ar" ? "بنتأكد من الأمان والشروط..." : "Verifying security and terms...") : (language === "ar" ? "بنحمّل لوحة المعلومات..." : "Loading your dashboard...")}
          </p>
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <motion.div 
          className="text-center glass-card p-8 rounded-2xl"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="w-16 h-16 rounded-full bg-rose-500/20 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8 text-rose-400 dark:text-rose-300" />
          </div>
          <p className="text-rose-400 dark:text-rose-300 text-xl mb-4">{error}</p>
          <Button onClick={handleRefresh} className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold">
            <RefreshCw className="w-4 h-4 mr-2" />
            {language === "ar" ? "جرّب تاني" : "Try Again"}
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-12 relative overflow-hidden">
      {/* Badge Notifications */}
      {newBadges.length > 0 && (
        <BadgeNotification 
          badges={newBadges} 
          onDismiss={() => markBadgesNotified(newBadges.map(b => b.badge_id))}
        />
      )}

      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/5 rounded-full blur-[128px] animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-[128px] animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      {/* Header with Glassmorphism */}
      <motion.div 
        className="relative bg-gradient-to-b from-gray-900/90 to-[#050505] border-b border-gray-800/50 backdrop-blur-xl"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <motion.h1 
                className="text-3xl font-bold text-white mb-2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.2 }}
              >
                Student Dashboard
              </motion.h1>
              <motion.p 
                className="text-gray-400 dark:text-muted-foreground"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                {language === "ar" ? `أهلاً برجوعك، ${analytics?.full_name || "طالب"}! شوف تقدمك وإنجازاتك` : `Welcome back, ${analytics?.full_name || "Student"}! Track your progress and achievements`}
              </motion.p>
            </div>
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Button
                onClick={handleRefresh}
                disabled={refreshing}
                className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold hover:shadow-lg dark:hover:shadow-none hover:shadow-amber-500/30 transition-all"
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? "animate-spin" : ""}`} />
                {language === "ar" ? "تحديث" : "Refresh"}
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {/* Smart Alerts */}
        <AnimatePresence>
          {!banStatus?.isBanned && (
            <SmartAlerts 
              pendingItems={pendingItems} 
              onDismiss={handleDismissAlert}
              onAction={handleAlertAction}
            />
          )}
        </AnimatePresence>

        {/* BAN BANNER - Show if student is banned */}
        {banStatus?.isBanned && (
          <StudentBanBanner
            banType={banStatus.banType || 'manual'}
            banReason={banStatus.banReason || 'Account banned'}
            banExpiresAt={banStatus.banExpiresAt}
            daysRemaining={banStatus.daysRemaining}
            requiresAdminIntervention={banStatus.requiresAdminIntervention}
          />
        )}

        {/* VIOLATION WARNINGS - Show warnings for pending violations */}
        {(logoutCount > 0 || deviceSwitches > 0 || wrongCodeAttempts > 0) && !banStatus?.isBanned && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <Card className="mb-6 border-yellow-500/50 bg-gradient-to-br from-yellow-500/10 to-orange-500/10 backdrop-blur-xl">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-yellow-500 dark:text-yellow-400" />
                  <h3 className="font-semibold text-yellow-200 dark:text-yellow-300">{language === "ar" ? "تحذيرات أمنية" : "Security Warnings"}</h3>
                </div>
                <ViolationWarnings
                  logoutCount={logoutCount}
                  deviceSwitches={deviceSwitches}
                  wrongCodeAttempts={wrongCodeAttempts}
                />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Gamification Level Card */}
        {analytics && !banStatus?.isBanned && (
          <LevelCard
            level={analytics.level}
            points={analytics.points}
            streakDays={analytics.streak_days}
          />
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
          <StatCard
            icon={<BookOpen className="w-6 h-6" />}
            label={language === "ar" ? "الدروس اللي اتخلّصت" : "Completed Lectures"}
            value={analytics?.completed_lectures || 0}
            subvalue={`${courseProgress.reduce((sum, c) => sum + c.completed_content, 0)} ${language === "ar" ? "محتوى بالإجمالي" : "total content"}`}
            color="blue"
            delay={0}
            trend="up"
          />
          <StatCard
            icon={<Clock className="w-6 h-6" />}
            label={language === "ar" ? "ساعات المذاكرة" : "Study Hours"}
            value={`${studyHours}:${studyMinutes.toString().padStart(2, "0")}`}
            subvalue={`${analytics?.total_study_minutes || 0} ${language === "ar" ? "دقيقة بالمجموع" : "minutes total"}`}
            color="emerald"
            delay={1}
            trend="up"
          />
          <StatCard
            icon={<Trophy className="w-6 h-6" />}
            label={language === "ar" ? "متوسط الاختبارات" : "Quiz Average"}
            value={`${Math.round(analytics?.average_quiz_score || 0)}%`}
            subvalue={`${language === "ar" ? "أحسن نتيجة:" : "Best:"} ${Math.round(analytics?.best_quiz_score || 0)}%`}
            color="gold"
            delay={2}
          />
          <StatCard
            icon={<Target className="w-6 h-6" />}
            label={language === "ar" ? "الكورسات المسجلة" : "Active Courses"}
            value={analytics?.active_courses || 0}
            subvalue={`${courseProgress.length > 0 ? courseProgress.length : language === "ar" ? "مفيش" : "No"} ${language === "ar" ? "كورسات مسجل فيها" : "courses enrolled"}`}
            color="purple"
            delay={3}
          />
        </div>

        {/* Gamification Widgets */}
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <LeaderboardWidget />
          <BadgesWidget />
        </motion.div>

        {/* Gamification CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-4"
        >
          <Card className="bg-gradient-to-r from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden group cursor-pointer"
            onClick={() => navigate('/gamification')}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-amber-500/20">
                  <Trophy className="w-5 h-5 text-amber-400 dark:text-amber-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{language === "ar" ? "شوف مركز الألعاب كله" : "View Full Gamification Center"}</p>
                  <p className="text-xs text-gray-500 dark:text-muted-foreground">
                    {studentRank?.weekly_rank 
                      ? language === "ar" ? `ترتيبك الأسبوعي: #${studentRank.weekly_rank}` : `Your weekly rank: #${studentRank.weekly_rank}`
                      : language === "ar" ? 'نافس على لوحة الصدارة واجمع الشارات' : 'Compete on the leaderboard and earn badges'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400 dark:text-muted-foreground group-hover:text-amber-400 dark:group-hover:text-amber-300 group-hover:translate-x-1 transition-all" />
            </CardContent>
          </Card>
        </motion.div>

        {/* Weak Points CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mt-4"
        >
          <Card className="bg-gradient-to-r from-red-900/30 to-orange-900/20 border-red-700/30 backdrop-blur-xl overflow-hidden group cursor-pointer"
            onClick={() => navigate('/weak-points')}
          >
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-500/20">
                  <AlertTriangle className="w-5 h-5 text-red-400 dark:text-red-300" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{language === "ar" ? "تحليل نقاط الضعف" : "Weak Points Analysis"}</p>
                  <p className="text-xs text-gray-400 dark:text-muted-foreground">
                    {language === "ar" ? "شوف نقاط ضعفك وحسّنها بتوصيات ليك" : "Identify and improve your weak areas with personalized recommendations"}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-400 dark:text-muted-foreground group-hover:text-red-400 dark:group-hover:text-red-300 group-hover:translate-x-1 transition-all" />
            </CardContent>
          </Card>
        </motion.div>

        {/* Tabs with Glassmorphism (controlled component) */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-8">
          <TabsList className="bg-gray-900/50 border border-gray-800/50 p-1 rounded-xl backdrop-blur-xl">
            <TabsTrigger
              value="overview"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
            >
              <BarChart3 className="w-4 h-4 mr-2" />
              {language === "ar" ? "نظرة عامة" : "Overview"}
            </TabsTrigger>
            <TabsTrigger
              value="courses"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
            >
              <GraduationCap className="w-4 h-4 mr-2" />
              {language === "ar" ? "كورساتي" : "My Courses"}
            </TabsTrigger>
            <TabsTrigger
              value="achievements"
              className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-yellow-600 data-[state=active]:text-black rounded-lg"
            >
              <Award className="w-4 h-4 mr-2" />
              {language === "ar" ? "الإنجازات" : "Achievements"}
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab with Enhanced Charts */}
          <TabsContent value="overview" className="mt-6 space-y-6">
            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Overall Progress Circular */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <CardHeader className="relative z-10">
                    <CardTitle className="text-white flex items-center gap-2">
                      <Target className="w-5 h-5 text-amber-400 dark:text-amber-300" />
                      {language === "ar" ? "إنهاء المنهج" : "Curriculum Completion"}
                    </CardTitle>
                    <CardDescription className="text-gray-400 dark:text-muted-foreground">
                      {language === "ar" ? "التقدم الكلي في كل الكورسات اللي مسجل فيها" : "Overall progress across all enrolled courses"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex justify-center py-8 relative z-10">
                    <CircularProgress
                      percentage={overallProgress}
                      label={language === "ar" ? "نسبة الإكمال" : "Completion Rate"}
                      sublabel={`${Math.round(overallProgress)}% ${language === "ar" ? "من المحتوى خلص" : "of content completed"}`}
                      variant="gold"
                    />
                  </CardContent>
                </Card>
              </motion.div>

              {/* Quiz Performance Chart */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden relative group">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <CardHeader className="relative z-10">
                    <CardTitle className="text-white flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-emerald-400 dark:text-emerald-300" />
                      {language === "ar" ? "رسم بياني لأدائك في الاختبارات" : "Exam Performance Trend"}
                    </CardTitle>
                    <CardDescription className="text-gray-400 dark:text-muted-foreground">
                      {language === "ar" ? "درجات آخر اختبارات بتوضّح تقدمك" : "Recent quiz scores showing your progress"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    {quizChartData.length > 0 ? (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={quizChartData}>
                            <defs>
                              <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                            <XAxis dataKey="name" stroke="#6b7280" tick={{ fill: "#6b7280", fontSize: 11 }} />
                            <YAxis domain={[0, 100]} stroke="#6b7280" tick={{ fill: "#6b7280" }} />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: "rgba(17, 17, 17, 0.95)",
                                border: "1px solid rgba(245, 158, 11, 0.3)",
                                borderRadius: "12px",
                                backdropFilter: "blur(10px)",
                                color: "#fff"
                              }}
                              formatter={(value: number) => [`${value}%`, "Score"]}
                              labelStyle={{ color: '#F59E0B' }}
                            />
                            <Area
                              type="monotone"
                              dataKey="score"
                              stroke="#10b981"
                              fillOpacity={1}
                              fill="url(#scoreGradient)"
                              strokeWidth={3}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="h-64 flex items-center justify-center">
                        <motion.div 
                          className="text-center glass-card p-6 rounded-2xl"
                          initial={{ scale: 0.9 }}
                          animate={{ scale: 1 }}
                        >
                          <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                            <TrendingUp className="w-8 h-8 text-emerald-400 dark:text-emerald-300" />
                          </div>
                          <p className="text-gray-400 dark:text-muted-foreground font-medium">{language === "ar" ? "لسه ماخدتش أي اختبار" : "No quizzes taken yet"}</p>
                          <p className="text-sm text-gray-500 dark:text-muted-foreground mt-1">{language === "ar" ? "نتايج الاختبارات هتظهر هنا بعد أول محاولة" : "Quiz data will appear here after your first attempt"}</p>
                          <Button 
                            className="mt-4 bg-gradient-to-r from-emerald-500 to-green-600 text-white"
                            onClick={() => navigate('/quizzes')}
                          >
                            <Zap className="w-4 h-4 mr-2" />
                            {language === "ar" ? "ابدأ اختبار" : "Take a Quiz"}
                          </Button>
                        </motion.div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Additional Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Curriculum Progress by Course */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="md:col-span-2"
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl h-full">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-blue-400 dark:text-blue-300" />
                      {language === "ar" ? "التقدم حسب الكورس" : "Progress by Course"}
                    </CardTitle>
                    <CardDescription className="text-gray-400 dark:text-muted-foreground">
                      {language === "ar" ? "نسبة الإكمال لكل كورس مسجل فيها" : "Completion percentage for each enrolled course"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {courseProgress.length > 0 ? (
                      <CurriculumCompletionChart courseProgress={courseProgress} />
                    ) : (
                      <div className="h-48 flex items-center justify-center text-gray-500 dark:text-muted-foreground">
                        <p>{language === "ar" ? "سجّل في كورس عشان تشوف تقدمك" : "Enroll in courses to see progress"}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Study Time Distribution */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl h-full">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Clock className="w-5 h-5 text-blue-400 dark:text-blue-300" />
                      {language === "ar" ? "توزيع المذاكرة" : "Study Distribution"}
                    </CardTitle>
                    <CardDescription className="text-gray-400 dark:text-muted-foreground">
                      {language === "ar" ? "الوقت اللي بتقضيه على الأنشطة" : "Time spent on different activities"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StudyTimeDistribution studyMinutes={analytics?.total_study_minutes || 0} />
                  </CardContent>
                </Card>
              </motion.div>
            </div>

            {/* Quick Stats Summary with Glassmorphism */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <Card className="bg-gradient-to-r from-gray-900/80 via-gray-800/50 to-gray-900/80 border-gray-700/50 backdrop-blur-xl overflow-hidden relative">
                <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-blue-500/5 to-blue-500/5 opacity-50" />
                <CardContent className="p-6 relative z-10">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                    <motion.div 
                      className="space-y-2"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center mx-auto">
                        <Award className="w-6 h-6 text-amber-400 dark:text-amber-300" />
                      </div>
                      <p className="text-3xl font-bold text-white">{analytics?.achievements_count || 0}</p>
                      <p className="text-sm text-gray-400 dark:text-muted-foreground">{language === "ar" ? "الإنجازات" : "Achievements"}</p>
                    </motion.div>
                    <motion.div 
                      className="space-y-2"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto">
                        <FileText className="w-6 h-6 text-blue-400 dark:text-blue-300" />
                      </div>
                      <p className="text-3xl font-bold text-white">{analytics?.total_quizzes_taken || 0}</p>
                      <p className="text-sm text-gray-400 dark:text-muted-foreground">{language === "ar" ? "الاختبارات اللي خلصتها" : "Quizzes Taken"}</p>
                    </motion.div>
                    <motion.div 
                      className="space-y-2"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto">
                        <Clock3 className="w-6 h-6 text-emerald-400 dark:text-emerald-300" />
                      </div>
                      <p className="text-3xl font-bold text-white">
                        {courseProgress.reduce((sum, c) => sum + c.total_study_seconds, 0) > 0
                          ? Math.floor(courseProgress.reduce((sum, c) => sum + c.total_study_seconds, 0) / 3600)
                          : 0}
                      </p>
                      <p className="text-sm text-gray-400 dark:text-muted-foreground">{language === "ar" ? "ساعات المذاكرة" : "Learning Hours"}</p>
                    </motion.div>
                    <motion.div 
                      className="space-y-2"
                      whileHover={{ scale: 1.05 }}
                    >
                      <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto">
                        <Sparkles className="w-6 h-6 text-blue-400 dark:text-blue-300" />
                      </div>
                      <p className="text-3xl font-bold text-white">{analytics?.points?.toLocaleString() || 0}</p>
                      <p className="text-sm text-gray-400 dark:text-muted-foreground">{language === "ar" ? "كل النقاط" : "Total Points"}</p>
                    </motion.div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Courses Tab with Enhanced Design */}
          <TabsContent value="courses" className="mt-6">
            <div className="grid gap-6">
              {courseProgress.length > 0 ? (
                courseProgress.map((course, index) => (
                  <motion.div
                    key={course.enrollment_id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl overflow-hidden group hover:border-amber-500/30 transition-all duration-300">
                      <CardContent className="p-6">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                          <div>
                            <h3 className="text-xl font-bold text-white group-hover:text-amber-400 dark:group-hover:text-amber-300 transition-colors">{course.course_title}</h3>
                            <p className="text-sm text-gray-400 dark:text-muted-foreground mt-1">
                              {language === "ar" ? `مع ${course.instructor_name || "المدرس"} • ${course.total_content} درس` : `with ${course.instructor_name || "Instructor"} • ${course.total_content} lectures`}
                            </p>
                          </div>
                          <Badge 
                            className={course.progress_percentage >= 100 
                              ? "bg-emerald-500/20 text-emerald-400 dark:text-emerald-300 border-emerald-500/30" 
                              : course.progress_percentage >= 80 
                                ? "bg-amber-500/20 text-amber-400 dark:text-amber-300 border-amber-500/30"
                                : "bg-gray-700/50 text-gray-400 dark:text-muted-foreground border-gray-600"
                            }
                          >
                            {course.progress_percentage >= 100
                              ? <><CheckCircle2 className="w-3 h-3 mr-1" /> {language === "ar" ? "مكتمل" : "Completed"}</>
                              : `${Math.round(course.progress_percentage)}% ${language === "ar" ? "مكتمل" : "Complete"}`}
                          </Badge>
                        </div>

                        <ProgressBar
                          percentage={course.progress_percentage}
                          label={language === "ar" ? "تقدم المحتوى" : "Content Progress"}
                          value={`${course.completed_content}/${course.total_content}`}
                          variant={course.progress_percentage >= 80 ? 'emerald' : 'gold'}
                        />

                        <div className="grid grid-cols-3 gap-4 mt-4 text-center">
                          <motion.div 
                            className="p-3 rounded-xl bg-blue-500/10 backdrop-blur-sm border border-blue-500/20"
                            whileHover={{ scale: 1.02 }}
                          >
                            <p className="text-lg font-bold text-blue-400 dark:text-blue-300">{course.completed_videos}</p>
                            <p className="text-xs text-gray-500 dark:text-muted-foreground">{language === "ar" ? "فيديوهات اتفرجت عليها" : "Videos Watched"}</p>
                          </motion.div>
                          <motion.div 
                            className="p-3 rounded-xl bg-emerald-500/10 backdrop-blur-sm border border-emerald-500/20"
                            whileHover={{ scale: 1.02 }}
                          >
                            <p className="text-lg font-bold text-emerald-400 dark:text-emerald-300">{course.completed_summaries}</p>
                            <p className="text-xs text-gray-500 dark:text-muted-foreground">{language === "ar" ? "ملخصات اتقريت" : "Summaries Read"}</p>
                          </motion.div>
                          <motion.div 
                            className="p-3 rounded-xl bg-amber-500/10 backdrop-blur-sm border border-amber-500/20"
                            whileHover={{ scale: 1.02 }}
                          >
                            <p className="text-lg font-bold text-amber-400 dark:text-amber-300">
                              {Math.floor(course.total_study_seconds / 60)}{language === "ar" ? "د" : "m"}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-muted-foreground">{language === "ar" ? "وقت المذاكرة" : "Study Time"}</p>
                          </motion.div>
                        </div>

                        {course.progress_percentage < 100 && (
                          <div className="mt-4 pt-4 border-t border-gray-700/50">
                            <Button 
                              variant="ghost" 
                              className="text-amber-400 dark:text-amber-300 hover:text-amber-300 dark:hover:text-amber-300 hover:bg-amber-500/10 w-full"
                              onClick={() => navigate(`/courses/${course.course_id}`)}
                            >
                              <PlayCircle className="w-4 h-4 mr-2" />
                              {language === "ar" ? "كمّل تعلّمك" : "Continue Learning"}
                              <ChevronRight className="w-4 h-4 ml-2" />
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl">
                    <CardContent className="p-12 text-center">
                      <div className="w-20 h-20 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
                        <GraduationCap className="w-10 h-10 text-amber-400 dark:text-amber-300" />
                      </div>
                      <h3 className="text-xl font-bold text-white mb-2">{language === "ar" ? "لسه مسجلش في أي كورس" : "No Courses Enrolled Yet"}</h3>
                      <p className="text-gray-400 dark:text-muted-foreground max-w-md mx-auto mb-6">
                        {language === "ar" ? "ابدأ رحلة التعلّم بتاعتك وسجّل في الكورسات المتاحة وشوف تقدمك هنا" : "Start your learning journey by enrolling in available courses and track your progress here"}
                      </p>
                      <Button 
                        className="bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold"
                        onClick={() => navigate('/courses')}
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        {language === "ar" ? "شوف الكورسات" : "Explore Courses"}
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </TabsContent>

          {/* Achievements Tab */}
          <TabsContent value="achievements" className="mt-6">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {achievements.map((achievement, index) => (
                <AchievementBadge
                  key={achievement.id}
                  achievement={achievement}
                  earned={!!achievement.earned_at}
                  index={index}
                />
              ))}
            </div>

            {/* Certificates Section */}
            {certificates.length > 0 && (
              <div className="mt-8">
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-gold" />
                  {language === "ar" ? "جوائزي وشهاداتي" : "My Awards &amp; Certificates"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {certificates.map((cert, idx) => {
                    const certKey = cert.id || cert.hash_signature || idx;
                    const quizTitle = cert.quiz_title || (language === "ar" ? "اختبار" : "Quiz");
                    const score = cert.score || cert.percentage || 0;
                    return (
                      <motion.button
                        key={certKey}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.1 }}
                        onClick={() => {
                          setSelectedCert(cert);
                          setShowCertModal(true);
                        }}
                        className="relative group text-right"
                      >
                        <div className="absolute inset-0 bg-gradient-to-br from-gold/10 to-transparent rounded-xl blur-sm group-hover:blur transition-all duration-300" />
                        <div className="relative glass-premium rounded-xl p-4 border-gold/20 hover:border-gold/40 transition-all duration-300 cursor-pointer">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full bg-gold/10 border border-gold/30 flex items-center justify-center shrink-0">
                              <Award className="w-6 h-6 text-gold" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">{quizTitle}</p>
                              <p className="text-xs text-gold/70">
                                {score}% — {formatDate(cert.issued_at || Date.now(), language)}
                              </p>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-xs text-gray-500 dark:text-muted-foreground">{language === "ar" ? "دوس للعرض" : "Click to view"}</span>
                            <Download className="w-3.5 h-3.5 text-gold/50" />
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
            
            {achievements.filter(a => a.earned_at).length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card className="bg-gradient-to-br from-gray-900/80 to-gray-800/50 border-gray-700/50 backdrop-blur-xl mt-6">
                  <CardContent className="p-8 text-center">
                    <div className="w-20 h-20 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
                      <Star className="w-10 h-10 text-amber-400 dark:text-amber-300" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{language === "ar" ? "يلا نبدأ رحلة إنجازاتك!" : "Start Your Achievement Journey!"}</h3>
                    <p className="text-gray-400 dark:text-muted-foreground text-sm max-w-md mx-auto">
                      {language === "ar" ? "خلّص الدروس، واعمل الاختبارات، وداوم على التعلّم كل يوم عشان تجمع الإنجازات والنقاط" : "Complete lectures, take quizzes, and maintain your daily learning streak to earn achievements and points"}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Certificate Modal */}
      {showCertModal && selectedCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 backdrop-blur-sm p-4" onClick={() => setShowCertModal(false)}>
          <div className="relative w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            {/* Floating particles */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {[...Array(10)].map((_, i) => (
                <div
                  key={i}
                  className="absolute w-1 h-1 rounded-full bg-gold/30 animate-pulse"
                  style={{
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                    animationDelay: `${i * 0.5}s`,
                    animationDuration: `${2 + Math.random() * 3}s`,
                  }}
                />
              ))}
            </div>
            <div className="relative glass-premium rounded-2xl border-gold/30 p-0.5 shadow-[0_0_50px_rgba(212,168,71,0.12)]">
              <div className="bg-gradient-to-br from-[#0f0a1a] to-[#1a0f2e] rounded-xl p-6 border border-gold/20 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gold/10 border-2 border-gold/30 flex items-center justify-center">
                  <Award className="w-8 h-8 text-gold" />
                </div>
                <p className="text-xs text-gold/60 tracking-widest uppercase mb-1">{language === "ar" ? "منصة الناظر" : "Al-Nazir Platform"}</p>
                <h3 className="text-xl font-bold text-white mb-3">{language === "ar" ? "شهادة تميّز" : "Certificate of Excellence"}</h3>
                <p className="text-gray-400 dark:text-muted-foreground text-sm mb-1">{language === "ar" ? "اتمنحت لـ" : "Awarded to"}</p>
                <p className="text-2xl font-bold text-gold mb-3">{user?.email?.split("@")[0] || (language === "ar" ? "طالب" : "Student")}</p>
                <p className="text-gray-400 dark:text-muted-foreground text-sm mb-1">{language === "ar" ? "عن الاختبار:" : "For the quiz:"}</p>
                <p className="text-base font-semibold text-white mb-3">{selectedCert.quiz_title || (language === "ar" ? "اختبار" : "Quiz")}</p>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-emerald-400 dark:text-emerald-300 text-sm font-bold mb-4">
                  <Trophy className="w-3.5 h-3.5" />
                  {language === "ar" ? "الدرجة:" : "Score:"} {selectedCert.score || selectedCert.percentage || 0}%
                </div>
                <div className="flex justify-center gap-3 mt-4">
                  <button
                    onClick={() => {
                      const a = document.createElement("a");
                      a.href = "#";
                      a.download = `certificate-${Date.now()}.png`;
                      a.click();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-gold/20 border border-gold/40 rounded-lg hover:bg-gold/30 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    {language === "ar" ? "تحميل" : "Download"}
                  </button>
                  <button
                    onClick={() => setShowCertModal(false)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-400 dark:text-muted-foreground bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-lg hover:bg-white/10 dark:hover:bg-white/[0.06] transition-colors"
                  >
                    {language === "ar" ? "إغلاق" : "Close"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TERMS & CONDITIONS MODAL */}
      <StudentTermsModal
        isOpen={showTermsModal}
        onAccept={() => {
          setShowTermsModal(false);
          refreshTermsStatus();
          toast.success(language === "ar" ? "اتقبلت الشروط والأحكام بنجاح" : "Terms and conditions accepted successfully");
        }}
        onDecline={() => {
          toast.error(language === "ar" ? "لازم توافق على الشروط عشان تستخدم المنصة" : "You must accept the terms to use the platform");
          setTimeout(() => window.location.reload(), 2000);
        }}
      />
    </div>
  );
}
