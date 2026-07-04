import { useQuizContext } from "../../contexts/QuizContext";
import { useTimer } from "../../hooks/useTimer";
import { Clock, AlertTriangle } from "lucide-react";
import { useEffect } from "react";

interface QuizTimerProps {
  onTimeUp: () => void;
}

export function QuizTimer({ onTimeUp }: QuizTimerProps) {
  const { quizDuration } = useQuizContext();

  const { seconds, formattedTime, progress, isRunning } = useTimer({
    initialSeconds: quizDuration,
    onTimeUp,
    autoStart: true,
  });

  // Warning state when less than 5 minutes
  const isWarning = seconds < 300;
  const isCritical = seconds < 60;

  return (
    <div className="bg-white dark:bg-[#070A0F] rounded-xl border border-gray-200 dark:border-white/[0.06] p-4">
      {/* Timer Display */}
      <div className="text-center mb-4">
        <div
          className={`
            text-4xl font-bold font-mono tracking-wider
            ${isCritical ? "text-red-500 dark:text-red-400" : isWarning ? "text-orange-500 dark:text-amber-400" : "text-gray-800 dark:text-white"}
          `}
        >
          {formattedTime}
        </div>
        <div className="flex justify-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
          <span>Hrs</span>
          <span>Min</span>
          <span>Sec</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 dark:bg-white/[0.06] rounded-full h-2 mb-4">
        <div
          className={`
            h-2 rounded-full transition-all duration-1000
            ${isCritical ? "bg-red-500 dark:bg-red-400" : isWarning ? "bg-orange-500 dark:bg-amber-400" : "bg-gradient-to-r from-gold to-gold-light"}
          `}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Warning Message */}
      {isCritical && (
        <div className="flex items-center gap-2 p-2 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-lg text-red-700 dark:text-red-400 text-xs">
          <AlertTriangle className="w-4 h-4" />
          <span>Less than 1 minute remaining!</span>
        </div>
      )}

      {/* Status */}
      <div className="flex items-center justify-center gap-2 mt-4 text-xs text-gray-500 dark:text-gray-400">
        <Clock className="w-3 h-3" />
        <span>{isRunning ? "Timer running" : "Timer paused"}</span>
      </div>
    </div>
  );
}
