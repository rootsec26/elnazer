import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, Target, Clock, TrendingUp, AlertTriangle, 
  CheckCircle, BookOpen, Zap, ChevronRight, Star,
  ArrowUp, ArrowDown, Brain, Lightbulb, Sparkles,
  ChevronDown, ChevronUp, RotateCcw, Share2
} from 'lucide-react';
import { Button, Badge } from './ui';
import { useLanguage } from '../contexts/LanguageContext';
import type { QuizPerformanceReport as QuizPerformanceReportData, CategoryBreakdown, WeakPoint, Strength } from '../hooks/useQuizAnalytics';

interface QuizPerformanceReportProps {
  report: QuizPerformanceReportData;
  onRetakeQuiz: () => void;
  onReviewWeakPoints: () => void;
  onShareResults: () => void;
}

// Animated Circular Progress Component
const CircularProgress: React.FC<{
  percentage: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  glowColor?: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  delay?: number;
}> = ({ 
  percentage, 
  size = 160, 
  strokeWidth = 12, 
  color = '#3B82F6',
  glowColor = 'rgba(59, 130, 246, 0.5)',
  label,
  sublabel,
  icon,
  delay = 0
}) => {
  const [progress, setProgress] = useState(0);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  useEffect(() => {
    const timer = setTimeout(() => {
      setProgress(percentage);
    }, delay + 300);
    return () => clearTimeout(timer);
  }, [percentage, delay]);

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay, duration: 0.5 }}
      className="relative flex flex-col items-center"
    >
      <div className="relative" style={{ width: size, height: size }}>
        {/* Glow effect */}
        <div 
          className="absolute inset-0 rounded-full blur-xl opacity-30"
          style={{ background: glowColor }}
        />
        
        {/* Background circle */}
        <svg
          width={size}
          height={size}
          className="transform -rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={strokeWidth}
          />
          
          {/* Progress circle with gradient */}
          <defs>
            <linearGradient id={`gradient-${label}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor={glowColor.replace('rgba(', '').replace(', 0.5)', '')} />
            </linearGradient>
            <filter id={`glow-${label}`}>
              <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
              <feMerge>
                <feMergeNode in="coloredBlur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>
          
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#gradient-${label})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut", delay }}
            style={{ filter: `drop-shadow(0 0 10px ${glowColor})` }}
          />
        </svg>

        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {icon && (
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: delay + 0.5, type: "spring" }}
              className="mb-1"
              style={{ color }}
            >
              {icon}
            </motion.div>
          )}
          <motion.span
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay + 0.7 }}
            className="text-3xl font-bold text-white"
          >
            {Math.round(progress)}%
          </motion.span>
        </div>
      </div>
      
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: delay + 1 }}
        className="mt-3 text-center"
      >
        <p className="text-white font-semibold">{label}</p>
        {sublabel && <p className="text-sm text-gray-500 dark:text-gray-400">{sublabel}</p>}
      </motion.div>
    </motion.div>
  );
};

// Category Card Component
const CategoryCard: React.FC<{
  category: CategoryBreakdown;
  index: number;
}> = ({ category, index }) => {
  const { language, t, dir } = useLanguage();
  const isGood = category.accuracy_percentage >= 70;
  const isWeak = category.accuracy_percentage < 50;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      whileHover={{ y: -4, scale: 1.02 }}
      className={`relative p-5 rounded-2xl backdrop-blur-xl border overflow-hidden ${
        isWeak 
          ? 'bg-gradient-to-br from-red-500/10 to-red-600/5 border-red-500/30' 
          : isGood
            ? 'bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/30'
            : 'bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/30'
      }`}
    >
      {/* Neon glow */}
      <div 
        className={`absolute -top-10 -right-10 w-32 h-32 rounded-full blur-3xl opacity-30`}
        style={{ background: category.category_color }}
      />

      <div className="relative">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div 
              className="p-3 rounded-xl"
              style={{ 
                background: `${category.category_color}20`,
                border: `1px solid ${category.category_color}40`
              }}
            >
              <span className="text-2xl">{category.category_icon}</span>
            </div>
            <div>
              <h3 className="font-semibold text-white">{category.category_name}</h3>
              <p className="text-sm text-gray-400 dark:text-gray-500">{category.total_questions} {language === "ar" ? "سؤالاً" : "questions"}</p>
            </div>
          </div>
          
          <div className={`px-3 py-1 rounded-full text-sm font-semibold ${
            isWeak ? 'bg-red-500/20 text-red-400' : 
            isGood ? 'bg-emerald-500/20 text-emerald-400' : 
            'bg-amber-500/20 text-amber-400'
          }`}>
            {Math.round(category.accuracy_percentage)}%
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-2 rounded-full bg-gray-800 overflow-hidden mb-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${category.accuracy_percentage}%` }}
            transition={{ duration: 1, delay: index * 0.1 + 0.3 }}
            className="h-full rounded-full"
            style={{ 
              background: `linear-gradient(90deg, ${category.category_color}, ${category.category_color}80)` 
            }}
          />
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-400 dark:text-gray-500">
            <span className="text-emerald-400 font-semibold">{category.correct_answers}</span> {language === "ar" ? "صح" : "correct"}
          </span>
          <span className="text-gray-400 dark:text-gray-500">
            <span className="text-red-400 font-semibold">{category.total_questions - category.correct_answers}</span> {language === "ar" ? "خاطئة" : "wrong"}
          </span>
        </div>

        {/* Sub-categories */}
        {category.sub_categories && category.sub_categories.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-800/50">
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">{language === "ar" ? "المواضيع المغطاة:" : "Topics covered:"}</p>
            <div className="flex flex-wrap gap-1">
              {category.sub_categories.slice(0, 3).map((sub, i) => (
                <span 
                  key={i}
                  className="px-2 py-0.5 rounded-md bg-gray-800/50 text-gray-400 dark:text-gray-500 text-xs"
                >
                  {sub}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Weak Point Alert Component
const WeakPointAlert: React.FC<{
  point: WeakPoint;
  index: number;
}> = ({ point, index }) => {
  const { language, t, dir } = useLanguage();
  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-red-500/20 border-red-500/50 text-red-400';
      case 'high': return 'bg-orange-500/20 border-orange-500/50 text-orange-400';
      case 'medium': return 'bg-yellow-500/20 border-yellow-500/50 text-yellow-400';
      default: return 'bg-blue-500/20 border-blue-500/50 text-blue-400';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className={`p-4 rounded-xl border ${getPriorityStyle(point.priority)} backdrop-blur-sm`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-semibold">{point.sub_category || point.category}</span>
            {point.unit_reference && (
              <Badge className="bg-white/10 dark:bg-white/[0.06] text-white/70 text-xs">
                {point.unit_reference}
              </Badge>
            )}
          </div>
          <p className="text-sm opacity-90">{point.suggestion}</p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs opacity-70">{language === "ar" ? "الدقة:" : "Accuracy:"}</span>
            <span className="text-xs font-semibold">{point.accuracy}%</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// Strength Badge Component
const StrengthBadge: React.FC<{
  strength: Strength;
  index: number;
}> = ({ strength, index }) => (
  <motion.div
    initial={{ opacity: 0, scale: 0.8 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay: index * 0.1 }}
    whileHover={{ scale: 1.05 }}
    className="flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-500/20 to-green-600/20 border border-emerald-500/30"
  >
    <Star className="w-4 h-4 text-emerald-400 fill-current" />
    <span className="text-emerald-400 font-medium">{strength.sub_category || strength.category}</span>
    <span className="text-emerald-400/70 text-sm">{strength.accuracy}%</span>
  </motion.div>
);

export const QuizPerformanceReport: React.FC<QuizPerformanceReportProps> = ({
  report,
  onRetakeQuiz,
  onReviewWeakPoints,
  onShareResults
}) => {
  const { language, t, dir } = useLanguage();
  const [expandedSection, setExpandedSection] = useState<string | null>('overview');

  const overall = report.overall;
  const isExcellent = overall.percentage >= 85;
  const isGood = overall.percentage >= 70;
  const isPassing = overall.percentage >= 60;

  const getScoreMessage = () => {
    if (isExcellent) return { title: language === "ar" ? 'ممتاز!' : 'Outstanding!', subtitle: language === "ar" ? 'لقد أتقنت الاختبار ده' : 'You mastered this quiz', color: '#10B981', icon: Trophy };
    if (isGood) return { title: language === "ar" ? 'عمل رائع!' : 'Great Job!', subtitle: language === "ar" ? 'إنت تؤدي بشكل جيد' : 'You\'re doing well', color: '#3B82F6', icon: Star };
    if (isPassing) return { title: language === "ar" ? 'جهد جيد' : 'Good Effort', subtitle: language === "ar" ? 'واصل الممارسة للتحسن' : 'Keep practicing to improve', color: '#F59E0B', icon: Target };
    return { title: language === "ar" ? 'واصل المحاولة' : 'Keep Trying', subtitle: language === "ar" ? 'راجع نقاط ضعفك' : 'Review your weak areas', color: '#EF4444', icon: BookOpen };
  };

  const scoreMessage = getScoreMessage();

  return (
    <div className="min-h-screen bg-[#050505] py-8 px-4">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3]
          }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[128px]" 
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.3, 1],
            opacity: [0.2, 0.4, 0.2]
          }}
          transition={{ duration: 5, repeat: Infinity, delay: 1 }}
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-[128px]" 
        />
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-6"
            style={{ 
              background: `linear-gradient(135deg, ${scoreMessage.color}40, ${scoreMessage.color}20)`,
              border: `2px solid ${scoreMessage.color}60`,
              boxShadow: `0 0 40px ${scoreMessage.color}40`
            }}
          >
            <scoreMessage.icon className="w-10 h-10" style={{ color: scoreMessage.color }} />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-4xl md:text-5xl font-bold text-white mb-2"
          >
            {scoreMessage.title}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-xl text-gray-400 dark:text-gray-500"
          >
            {scoreMessage.subtitle}
          </motion.p>
        </motion.div>

        {/* Main Score Circle */}
        <div className="flex justify-center mb-12">
          <CircularProgress
            percentage={overall.percentage}
            size={200}
            strokeWidth={16}
            color={scoreMessage.color}
            glowColor={`${scoreMessage.color}80`}
            label={language === "ar" ? "الدرجة الإجمالية" : "Overall Score"}
            sublabel={language === "ar" ? `${overall.score} / ${overall.total_questions} صح` : `${overall.score} / ${overall.total_questions} correct`}
            icon={<Trophy className="w-6 h-6" />}
            delay={0}
          />
        </div>

        {/* Time Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex justify-center gap-8 mb-12"
        >
          <div className="text-center">
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-sm">{language === "ar" ? "الوقت المستغرق" : "Time Taken"}</span>
            </div>
            <p className="text-2xl font-bold text-white">{Math.round(overall.time_taken_minutes)}m</p>
          </div>
          <div className="text-center">
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 mb-1">
              <Target className="w-4 h-4" />
              <span className="text-sm">{language === "ar" ? "الدقة" : "Accuracy"}</span>
            </div>
            <p className="text-2xl font-bold text-white">{Math.round(overall.percentage)}%</p>
          </div>
          <div className="text-center">
            <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 mb-1">
              <CheckCircle className="w-4 h-4" />
              <span className="text-sm">{language === "ar" ? "صح" : "Correct"}</span>
            </div>
            <p className="text-2xl font-bold text-emerald-400">{overall.score}</p>
          </div>
        </motion.div>

        {/* Expandable Sections */}
        <div className="space-y-4">
          {/* Category Breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="rounded-2xl bg-gray-900/50 border border-gray-800/50 backdrop-blur-xl overflow-hidden"
          >
            <button
              onClick={() => setExpandedSection(expandedSection === 'categories' ? null : 'categories')}
              className="w-full p-6 flex items-center justify-between text-left"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-white">{language === "ar" ? "تحليل الفئات" : "Category Breakdown"}</h2>
                  <p className="text-sm text-gray-400 dark:text-gray-500">{language === "ar" ? "الأداء حسب نوع السؤال" : "Performance by question type"}</p>
                </div>
              </div>
              {expandedSection === 'categories' ? (
                <ChevronUp className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400 dark:text-gray-500" />
              )}
            </button>

            <AnimatePresence>
              {expandedSection === 'categories' && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-6 pt-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {report.category_breakdown.map((category, index) => (
                        <CategoryCard key={category.category_name} category={category} index={index} />
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Weak Points Analysis */}
          {report.weak_points && report.weak_points.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="rounded-2xl bg-gray-900/50 border border-red-500/30 backdrop-blur-xl overflow-hidden"
            >
              <button
                onClick={() => setExpandedSection(expandedSection === 'weak' ? null : 'weak')}
                className="w-full p-6 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-red-500 to-orange-500">
                    <AlertTriangle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white">{language === "ar" ? "مجالات للتحسين" : "Areas for Improvement"}</h2>
                    <p className="text-sm text-gray-400 dark:text-gray-500">{language === "ar" ? `${report.weak_points.length} مواضيع تحتاج اهتماماً` : `${report.weak_points.length} topics need attention`}</p>
                  </div>
                </div>
                {expandedSection === 'weak' ? (
                  <ChevronUp className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                )}
              </button>

              <AnimatePresence>
                {expandedSection === 'weak' && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-6 pt-0 space-y-3">
                      {report.weak_points.map((point, index) => (
                        <WeakPointAlert key={index} point={point} index={index} />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* Strengths */}
          {report.strengths && report.strengths.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="rounded-2xl bg-gray-900/50 border border-emerald-500/30 backdrop-blur-xl overflow-hidden"
            >
              <button
                onClick={() => setExpandedSection(expandedSection === 'strengths' ? null : 'strengths')}
                className="w-full p-6 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-emerald-500 to-green-500">
                    <Zap className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white">{language === "ar" ? "نقاط قوتك" : "Your Strengths"}</h2>
                    <p className="text-sm text-gray-400 dark:text-gray-500">{language === "ar" ? "المواضيع اللي تتفوق فيها" : "Topics you excel in"}</p>
                  </div>
                </div>
                {expandedSection === 'strengths' ? (
                  <ChevronUp className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                )}
              </button>

              <AnimatePresence>
                {expandedSection === 'strengths' && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-6 pt-0 flex flex-wrap gap-3">
                      {report.strengths.map((strength, index) => (
                        <StrengthBadge key={index} strength={strength} index={index} />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* Improvement Tips */}
          {report.improvement_tips && report.improvement_tips.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
              className="rounded-2xl bg-gradient-to-br from-amber-500/10 to-yellow-600/10 border border-amber-500/30 backdrop-blur-xl p-6"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-500">
                  <Lightbulb className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-xl font-semibold text-white">{language === "ar" ? "نصايح ليك" : "Personalized Recommendations"}</h2>
              </div>
              <div className="space-y-3">
                {report.improvement_tips.map((tip, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 1 + index * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-xl bg-gray-900/50"
                  >
                    <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-gray-300">{tip}</p>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="flex flex-wrap justify-center gap-4 mt-12"
        >
          <Button
            onClick={onRetakeQuiz}
            className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold px-8 py-6 rounded-xl hover:shadow-lg dark:hover:shadow-none hover:shadow-blue-500/30 transition-all"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            {language === "ar" ? "إعادة الاختبار" : "Retake Quiz"}
          </Button>

          {report.weak_points && report.weak_points.length > 0 && (
            <Button
              onClick={onReviewWeakPoints}
              variant="outline"
              className="border-red-500/50 text-red-400 hover:bg-red-500/10 px-8 py-6 rounded-xl"
            >
              <BookOpen className="w-5 h-5 mr-2" />
              {language === "ar" ? "مراجعة المواضيع الضعيفة" : "Review Weak Areas"}
            </Button>
          )}

          <Button
            onClick={onShareResults}
            variant="outline"
            className="border-gray-700 text-gray-400 dark:text-gray-500 hover:text-white hover:bg-gray-800 px-8 py-6 rounded-xl"
          >
            <Share2 className="w-5 h-5 mr-2" />
            {language === "ar" ? "مشاركة النتائج" : "Share Results"}
          </Button>
        </motion.div>
      </div>
    </div>
  );
};

export default QuizPerformanceReport;
