import { useQuizContext } from "../../contexts/QuizContext";
import { LogOut } from "lucide-react";

interface QuizHeaderProps {
  onReviewSubmit: () => void;
  onExit: () => void;
}

export function QuizHeader({ onReviewSubmit, onExit }: QuizHeaderProps) {
  const { quizTitle } = useQuizContext();

  return (
    <div className="bg-white dark:bg-[#070A0F] border-b border-gray-200 dark:border-white/[0.06] px-4 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Left: Quiz Title */}
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-white">{quizTitle || "Quiz Exam"}</h1>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onExit}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/[0.06] rounded-lg transition-all duration-200"
          >
            <LogOut className="w-4 h-4" />
            Exit
          </button>
          <button
            onClick={onReviewSubmit}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-brand-navy dark:text-brand-black bg-gradient-to-br from-gold to-gold-light hover:from-gold-light hover:to-gold hover:shadow-[0_0_25px_rgba(226,183,85,0.4)] hover:-translate-y-0.5 rounded-lg transition-all duration-300"
          >
            Review and Submit
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
