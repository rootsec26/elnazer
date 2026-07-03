import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Sparkles, Target, TrendingUp, Zap } from "lucide-react";

interface InsightData {
  icon: React.ReactNode;
  title: string;
  message: string;
  metric?: string;
}

const INSIGHTS: InsightData[] = [
  {
    icon: <Sparkles className="w-5 h-5" />,
    title: "Learning Streak",
    message: "You're on a 3-day streak! Keep the momentum going.",
    metric: "3 Days",
  },
  {
    icon: <Target className="w-5 h-5" />,
    title: "Next Goal",
    message: "Complete 2 more videos to unlock the Quiz Challenge.",
    metric: "2 Left",
  },
  {
    icon: <TrendingUp className="w-5 h-5" />,
    title: "Progress Insight",
    message: "You're 68% through this unit. The finish line is close!",
    metric: "68%",
  },
  {
    icon: <Zap className="w-5 h-5" />,
    title: "Smart Suggestion",
    message: "Based on your pace, review the grammar section next.",
    metric: "Recommended",
  },
];

interface SmartInsightCardProps {
  unitTitle?: string;
  videoCount?: number;
  quizCount?: number;
}

export function SmartInsightCard({ unitTitle, videoCount = 0, quizCount = 0 }: SmartInsightCardProps) {
  const [currentInsight, setCurrentInsight] = useState<InsightData>(INSIGHTS[0]);
  const [isThinking, setIsThinking] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      let insight: InsightData;
      if (videoCount > 0 && quizCount > 0) {
        insight = INSIGHTS[2];
      } else if (videoCount > 2) {
        insight = INSIGHTS[1];
      } else if (quizCount === 0) {
        insight = INSIGHTS[3];
      } else {
        insight = INSIGHTS[0];
      }
      setCurrentInsight(insight);
      setIsThinking(false);
    }, 1500);

    const interval = setInterval(() => {
      setIsThinking(true);
      setTimeout(() => {
        setCurrentInsight(INSIGHTS[Math.floor(Math.random() * INSIGHTS.length)]);
        setIsThinking(false);
      }, 1200);
    }, 12000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [videoCount, quizCount, unitTitle]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.5 }}
      className="relative bg-zinc-900/40 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-6 overflow-hidden"
    >
      {/* Subtle animated gradient border */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 opacity-50" />

      {/* Header */}
      <div className="relative z-10 flex items-center gap-3 mb-4">
        <div className="relative">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-indigo-400" />
          </div>
          {/* Pulse indicator */}
          <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500" />
          </span>
        </div>
        <div>
          <h3 className="text-sm font-bold text-zinc-100">Smart Insight</h3>
          <p className="text-xs text-zinc-500">AI-powered learning assistant</p>
        </div>
      </div>

      {/* Content */}
      <div className="relative z-10">
        {isThinking ? (
          <div className="flex items-center gap-3 py-3">
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.div
                  key={i}
                  className="w-2 h-2 rounded-full bg-indigo-400"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </div>
            <span className="text-sm text-zinc-500 italic">Analyzing your progress...</span>
          </div>
        ) : (
          <motion.div
            key={currentInsight.title}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="flex items-start gap-3">
              <div className="text-indigo-400 mt-0.5 shrink-0">{currentInsight.icon}</div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-semibold text-zinc-100">{currentInsight.title}</h4>
                  {currentInsight.metric && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-medium">
                      {currentInsight.metric}
                    </span>
                  )}
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed">{currentInsight.message}</p>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Bottom decorative line */}
      <div className="relative z-10 mt-4 pt-3 border-t border-zinc-800/50">
        <div className="flex items-center justify-between text-xs text-zinc-600">
          <span>Updated just now</span>
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Active
          </span>
        </div>
      </div>
    </motion.div>
  );
}
