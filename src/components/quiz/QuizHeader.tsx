import { useQuizContext } from "../../contexts/QuizContext";
import { LogOut } from "lucide-react";

interface QuizHeaderProps {
  onReviewSubmit: () => void;
  onExit: () => void;
  isSubmitting?: boolean;
}

export function QuizHeader({ onReviewSubmit, onExit, isSubmitting = false }: QuizHeaderProps) {
  const { quizTitle } = useQuizContext();

  return (
    <div className="bg-card dark:bg-[#070A0F] border-b border-gray-200 dark:border-border dark:border-white/[0.06] px-3 sm:px-4 py-2.5 sm:py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
        {/* Left: Quiz Title */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <h1 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-foreground dark:text-white truncate">
            {quizTitle || "Quiz Exam"}
          </h1>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <button
            onClick={onExit}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-gray-600 dark:text-muted-foreground dark:text-gray-400 hover:text-gray-800 dark:hover:text-foreground dark:hover:text-white hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-card/[0.06] rounded-lg transition-all duration-200"
          >
            <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">Exit</span>
          </button>
          <button
            onClick={onReviewSubmit}
            disabled={isSubmitting}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-1.5 sm:py-2.5 text-xs sm:text-sm font-semibold text-brand-navy dark:text-brand-black bg-gradient-to-br from-gold to-gold-light hover:from-gold-light hover:to-gold hover:shadow-[0_0_25px_rgba(226,183,85,0.4)] hover:-translate-y-0.5 rounded-lg transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-brand-navy/30 dark:border-brand-black/30 border-t-brand-navy dark:border-t-brand-black rounded-full animate-spin" />
                <span className="hidden xs:inline">Submitting...</span>
                <span className="xs:hidden">Saving</span>
              </>
            ) : (
              <>
                <span className="hidden xs:inline">Review and Submit</span>
                <span className="xs:hidden">Submit</span>
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
