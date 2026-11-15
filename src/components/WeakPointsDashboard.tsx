import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useQuizAnalytics, StudentWeakPoint } from '../hooks/useQuizAnalytics';
import {
  AlertTriangle, TrendingDown, BookOpen, Target, Zap,
  ChevronRight, CheckCircle, Clock, ArrowRight, Brain,
  Lightbulb, BarChart3, Award, PlayCircle, GraduationCap,
  X, Filter, ArrowUpRight
} from 'lucide-react';
import { Button, Badge, Progress, ScrollArea } from './ui';

interface WeakPointCardProps {
  weakPoint: StudentWeakPoint;
  onResolve: (id: string) => void;
  onReview: (point: StudentWeakPoint) => void;
  index: number;
}

const WeakPointCard: React.FC<WeakPointCardProps> = ({ weakPoint, onResolve, onReview, index }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const getPriorityConfig = (priority: string) => {
    switch (priority) {
      case 'critical':
        return {
          color: 'from-red-500 to-red-600',
          bgColor: 'from-red-500/20 to-red-600/10',
          borderColor: 'border-red-500/50',
          textColor: 'text-red-400',
          glowColor: 'shadow-red-500/30',
          icon: AlertTriangle,
          label: 'Critical'
        };
      case 'high':
        return {
          color: 'from-orange-500 to-orange-600',
          bgColor: 'from-orange-500/20 to-orange-600/10',
          borderColor: 'border-orange-500/50',
          textColor: 'text-orange-400',
          glowColor: 'shadow-orange-500/30',
          icon: TrendingDown,
          label: 'High Priority'
        };
      case 'medium':
        return {
          color: 'from-yellow-500 to-amber-600',
          bgColor: 'from-yellow-500/20 to-amber-600/10',
          borderColor: 'border-yellow-500/50',
          textColor: 'text-yellow-400',
          glowColor: 'shadow-yellow-500/30',
          icon: Target,
          label: 'Medium Priority'
        };
      default:
        return {
          color: 'from-blue-500 to-cyan-600',
          bgColor: 'from-blue-500/20 to-cyan-600/10',
          borderColor: 'border-blue-500/50',
          textColor: 'text-blue-400',
          glowColor: 'shadow-blue-500/30',
          icon: Brain,
          label: 'Low Priority'
        };
    }
  };

  const config = getPriorityConfig(weakPoint.priority_level);
  const Icon = config.icon;
  const accuracy = weakPoint.accuracy_percentage;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className={`relative rounded-2xl bg-gradient-to-br ${config.bgColor} border ${config.borderColor} backdrop-blur-xl overflow-hidden transition-all duration-300 hover:shadow-lg ${config.glowColor}`}
    >
      {/* Neon glow effect */}
      <motion.div
        className={`absolute -top-20 -right-20 w-40 h-40 rounded-full blur-3xl bg-gradient-to-br ${config.color} opacity-20`}
        animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.3, 0.2] }}
        transition={{ duration: 3, repeat: Infinity }}
      />

      <div className="relative p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <motion.div
              whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
              transition={{ duration: 0.5 }}
              className={`p-3 rounded-xl bg-gradient-to-br ${config.color}`}
            >
              <Icon className="w-5 h-5 text-white" />
            </motion.div>
            <div>
              <h3 className="font-semibold text-white text-lg">{weakPoint.sub_category || weakPoint.category_name}</h3>
              <div className="flex items-center gap-2 mt-1">
                <Badge className={`${config.bgColor} ${config.textColor} border-0 text-xs`}>
                  {config.label}
                </Badge>
                {weakPoint.unit_reference && (
                  <Badge className="bg-gray-800/50 text-gray-400 dark:text-gray-500 border-0 text-xs">
                    <BookOpen className="w-3 h-3 mr-1" />
                    {weakPoint.unit_reference}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Accuracy Circle */}
          <div className="relative">
            <svg width="60" height="60" className="transform -rotate-90">
              <circle
                cx="30"
                cy="30"
                r="26"
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="4"
              />
              <motion.circle
                cx="30"
                cy="30"
                r="26"
                fill="none"
                stroke={`url(#gradient-${weakPoint.id})`}
                strokeWidth="4"
                strokeLinecap="round"
                initial={{ strokeDasharray: '0 163' }}
                animate={{ strokeDasharray: `${(accuracy / 100) * 163} 163` }}
                transition={{ duration: 1, delay: index * 0.1 + 0.3 }}
              />
              <defs>
                <linearGradient id={`gradient-${weakPoint.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={config.textColor.replace('text-', '').replace('-400', '') === 'red' ? '#EF4444' : config.textColor.replace('text-', '').replace('-400', '') === 'orange' ? '#F97316' : config.textColor.replace('text-', '').replace('-400', '') === 'yellow' ? '#EAB308' : '#3B82F6'} />
                  <stop offset="100%" stopColor="#ffffff" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={`text-sm font-bold ${config.textColor}`}>{Math.round(accuracy)}%</span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex justify-between text-sm mb-1">
            <span className="text-gray-400 dark:text-gray-500">Accuracy</span>
            <span className={config.textColor}>
              {weakPoint.correct_answers} / {weakPoint.total_attempts} correct
            </span>
          </div>
          <div className="h-2 rounded-full bg-gray-800 overflow-hidden">
            <motion.div
              className={`h-full rounded-full bg-gradient-to-r ${config.color}`}
              initial={{ width: 0 }}
              animate={{ width: `${accuracy}%` }}
              transition={{ duration: 1, delay: index * 0.1 }}
            />
          </div>
        </div>

        {/* Suggested Review */}
        {weakPoint.suggested_review && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mb-4 p-3 rounded-xl bg-gray-900/50 border border-gray-800/50"
          >
            <div className="flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-sm text-gray-300">{weakPoint.suggested_review}</p>
            </div>
          </motion.div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => onReview(weakPoint)}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-medium text-sm hover:shadow-lg dark:hover:shadow-none hover:shadow-blue-500/30 transition-all"
          >
            <PlayCircle className="w-4 h-4" />
            Review Now
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onResolve(weakPoint.id)}
            className="p-2.5 rounded-xl bg-gray-800/50 text-gray-400 dark:text-gray-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
            title="Mark as resolved"
          >
            <CheckCircle className="w-5 h-5" />
          </motion.button>
        </div>

        {/* Last attempted */}
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
          Last attempted: {new Date(weakPoint.last_attempt_date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          })}
        </p>
      </div>
    </motion.div>
  );
};

// Stats Overview Component
const StatsOverview: React.FC<{
  totalWeakPoints: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
}> = ({ totalWeakPoints, criticalCount, highCount, mediumCount }) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-4 rounded-xl bg-gradient-to-br from-gray-800/50 to-gray-900/50 border border-gray-700/50 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-gray-400 dark:text-gray-500" />
          <span className="text-sm text-gray-400 dark:text-gray-500">Total Weak Points</span>
        </div>
        <p className="text-2xl font-bold text-white">{totalWeakPoints}</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="p-4 rounded-xl bg-gradient-to-br from-red-500/20 to-red-600/10 border border-red-500/30 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 mb-2">
          <AlertTriangle className="w-5 h-5 text-red-400" />
          <span className="text-sm text-red-400">Critical</span>
        </div>
        <p className="text-2xl font-bold text-red-400">{criticalCount}</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="p-4 rounded-xl bg-gradient-to-br from-orange-500/20 to-orange-600/10 border border-orange-500/30 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 mb-2">
          <TrendingDown className="w-5 h-5 text-orange-400" />
          <span className="text-sm text-orange-400">High Priority</span>
        </div>
        <p className="text-2xl font-bold text-orange-400">{highCount}</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="p-4 rounded-xl bg-gradient-to-br from-yellow-500/20 to-yellow-600/10 border border-yellow-500/30 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2 mb-2">
          <Target className="w-5 h-5 text-yellow-400" />
          <span className="text-sm text-yellow-400">Medium Priority</span>
        </div>
        <p className="text-2xl font-bold text-yellow-400">{mediumCount}</p>
      </motion.div>
    </div>
  );
};

export const WeakPointsDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { weakPoints, loading, resolveWeakPoint, fetchWeakPoints } = useQuizAnalytics();
  const [filterPriority, setFilterPriority] = useState<string | null>(null);

  // Calculate stats
  const stats = {
    total: weakPoints.length,
    critical: weakPoints.filter(w => w.priority_level === 'critical').length,
    high: weakPoints.filter(w => w.priority_level === 'high').length,
    medium: weakPoints.filter(w => w.priority_level === 'medium').length,
    low: weakPoints.filter(w => w.priority_level === 'low').length
  };

  // Filter weak points
  const filteredWeakPoints = filterPriority
    ? weakPoints.filter(w => w.priority_level === filterPriority)
    : weakPoints;

  // Handle review navigation
  const handleReview = (point: StudentWeakPoint) => {
    // Navigate to relevant content based on unit reference
    if (point.unit_reference) {
      // Extract unit number and navigate
      const unitMatch = point.unit_reference.match(/Unit\s+(\d+)/i);
      if (unitMatch) {
        navigate(`/courses?unit=${unitMatch[1]}&focus=${encodeURIComponent(point.sub_category || point.category_name)}`);
      } else {
        navigate('/courses');
      }
    } else {
      navigate('/courses');
    }
  };

  // Handle resolve
  const handleResolve = async (id: string) => {
    await resolveWeakPoint(id);
    await fetchWeakPoints();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-4 border-amber-500/30 border-t-amber-500 rounded-full"
        />
      </div>
    );
  }

  if (weakPoints.length === 0) {
    return (
      <div className="min-h-screen bg-[#050505] py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center py-20"
          >
            <motion.div
              animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
              className="w-24 h-24 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-green-600/20 flex items-center justify-center"
            >
              <Award className="w-12 h-12 text-emerald-400" />
            </motion.div>
            <h2 className="text-2xl font-bold text-white mb-2">No Weak Points!</h2>
            <p className="text-gray-400 dark:text-gray-500 max-w-md mx-auto">
              Excellent work! You're performing well across all categories. Keep up the great work!
            </p>
            <Button
              onClick={() => navigate('/courses')}
              className="mt-6 bg-gradient-to-r from-amber-500 to-yellow-600 text-black font-semibold"
            >
              Continue Learning
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] py-8 px-4">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{ opacity: [0.2, 0.4, 0.2], scale: [1, 1.2, 1] }}
          transition={{ duration: 4, repeat: Infinity }}
          className="absolute top-0 left-1/4 w-96 h-96 bg-red-500/10 rounded-full blur-[128px]"
        />
        <motion.div
          animate={{ opacity: [0.1, 0.3, 0.1], scale: [1, 1.3, 1] }}
          transition={{ duration: 5, repeat: Infinity, delay: 1 }}
          className="absolute bottom-0 right-1/4 w-96 h-96 bg-orange-500/10 rounded-full blur-[128px]"
        />
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <motion.div
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="p-4 rounded-2xl bg-gradient-to-br from-red-500 to-orange-500 shadow-xl dark:shadow-none shadow-red-500/20"
              >
                <BarChart3 className="w-8 h-8 text-white" />
              </motion.div>
              <div>
                <h1 className="text-3xl font-bold text-white">Weak Points Analysis</h1>
                <p className="text-gray-400 dark:text-gray-500 mt-1">
                  Areas that need your attention to improve your performance
                </p>
              </div>
            </div>

            <Button
              onClick={() => navigate('/student-dashboard')}
              variant="outline"
              className="border-gray-700 text-gray-400 dark:text-gray-500 hover:text-white"
            >
              <GraduationCap className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        </motion.div>

        {/* Stats Overview */}
        <StatsOverview
          totalWeakPoints={stats.total}
          criticalCount={stats.critical}
          highCount={stats.high}
          mediumCount={stats.medium}
        />

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <Filter className="w-4 h-4 text-gray-500 dark:text-gray-400 mr-2" />
          <button
            onClick={() => setFilterPriority(null)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              !filterPriority
                ? 'bg-white/10 text-white'
                : 'bg-gray-800/50 text-gray-400 hover:text-white'
            }`}
          >
            All
          </button>
          {['critical', 'high', 'medium', 'low'].map((priority) => {
            const count = weakPoints.filter(w => w.priority_level === priority).length;
            if (count === 0) return null;
            return (
              <button
                key={priority}
                onClick={() => setFilterPriority(priority === filterPriority ? null : priority)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize ${
                  filterPriority === priority
                    ? priority === 'critical' ? 'bg-red-500/30 text-red-400' :
                      priority === 'high' ? 'bg-orange-500/30 text-orange-400' :
                      priority === 'medium' ? 'bg-yellow-500/30 text-yellow-400' :
                      'bg-blue-500/30 text-blue-400'
                    : 'bg-gray-800/50 text-gray-400 hover:text-white'
                }`}
              >
                {priority}
                <span className="ml-2 text-xs opacity-70">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Weak Points Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <AnimatePresence mode="popLayout">
            {filteredWeakPoints.map((point, index) => (
              <WeakPointCard
                key={point.id}
                weakPoint={point}
                onResolve={handleResolve}
                onReview={handleReview}
                index={index}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Study Tips */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-12 p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 to-yellow-600/10 border border-amber-500/30"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-500">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-xl font-semibold text-white">Study Tips</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              'Focus on one weak point at a time for better retention',
              'Review the video explanations before attempting exercises',
              'Take notes while watching lessons in weak areas',
              'Practice with similar questions until you reach 80% accuracy'
            ].map((tip, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 + index * 0.1 }}
                className="flex items-start gap-2 p-3 rounded-xl bg-gray-900/30"
              >
                <ArrowUpRight className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-sm text-gray-300">{tip}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default WeakPointsDashboard;
