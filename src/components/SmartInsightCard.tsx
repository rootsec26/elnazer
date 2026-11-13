import { useState, useEffect } from "react";
import { motion } from "framer-motion";

interface InsightData {
  icon: React.ReactNode;
  title: string;
  message: string;
  metric?: string;
}

const INSIGHTS: InsightData[] = [
  {
    icon: "✨",
    title: "Learning Streak",
    message: "You're on a 3-day streak! Keep the momentum going.",
    metric: "3 Days",
  },
  {
    icon: "🎯",
    title: "Next Goal",
    message: "Complete 2 more videos to unlock the Quiz Challenge.",
    metric: "2 Left",
  },
  {
    icon: "📈",
    title: "Progress Insight",
    message: "You're 68% through this unit. The finish line is close!",
    metric: "68%",
  },
  {
    icon: "⚡",
    title: "Smart Suggestion",
    message: "Based on your pace, review the grammar section next.",
    metric: "Recommended",
  },
];

interface SmartInsightCardProps {
  unitTitle?: string;
  videoCount?: number;
  quizCount?: number;
  unitProgress?: number;
}

export function SmartInsightCard({
  unitTitle,
  videoCount = 0,
  quizCount = 0,
  unitProgress = 0,
}: SmartInsightCardProps) {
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

  const progress = unitProgress ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.5 }}
      className="w-full bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-slate-50 dark:from-purple-500/10 dark:via-indigo-500/10 dark:to-transparent border border-purple-100/80 rounded-3xl p-6 mb-8 relative overflow-hidden"
    >
      <div className="flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex-1 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center text-sm shadow-md shadow-purple-500/20">
              🧠
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#1E1B4B] dark:text-slate-100">
                Smart Insight
              </h3>
              <p className="text-xs font-semibold text-purple-600/80 dark:text-purple-400/80">
                AI-powered learning assistant
              </p>
            </div>
          </div>

          <div className="bg-card/90 border border-purple-100 p-4 rounded-2xl shadow-2xs">
            {isThinking ? (
              <div className="flex items-center gap-3 py-3">
                <div className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      className="w-2 h-2 rounded-full bg-purple-400"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{
                        duration: 1,
                        repeat: Infinity,
                        delay: i * 0.2,
                      }}
                    />
                  ))}
                </div>
                <span className="text-sm font-medium text-muted-foreground italic">
                  Analyzing your progress...
                </span>
              </div>
            ) : (
              <motion.div
                key={currentInsight.title}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4 }}
              >
                <div className="flex items-center gap-2.5 mb-3">
                  <span className="text-sm font-bold text-[#1E1B4B] dark:text-slate-100">
                    {currentInsight.title}
                  </span>
                  {currentInsight.metric && (
                    <span className="text-[10px] font-black text-purple-700 dark:text-purple-400 bg-purple-100/70 dark:bg-purple-500/70 border border-purple-200/80 dark:border-purple-500/80 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      {currentInsight.metric}
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-slate-600 dark:text-muted-foreground leading-relaxed">
                  {currentInsight.message}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Unit Progress
                    </span>
                    <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">
                      {progress}%
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="bg-purple-600 h-full rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          <div className="text-[11px] font-semibold text-slate-400 dark:text-muted-foreground px-1">
            Updated just now
          </div>
        </div>

        <div className="hidden md:flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-purple-100/80 to-indigo-100/60 border border-purple-200/60 dark:border-purple-500/60 shadow-inner">
          <span className="text-3xl">🧠</span>
        </div>
      </div>
    </motion.div>
  );
}