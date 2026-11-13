import { useQuizContext, QuestionStatus } from "../../contexts/QuizContext";

interface QuestionSidebarProps {
  onQuestionSelect: (index: number) => void;
}

// Status color mapping (matching the platform theme)
const statusColors: Record<QuestionStatus, string> = {
  unvisited: "bg-gray-200 dark:bg-white/10 dark:bg-card/[0.06] text-gray-600 dark:text-muted-foreground dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-white/15 dark:hover:bg-card/[0.1]",
  visited: "bg-card dark:bg-[#070A0F] text-gray-700 dark:text-muted-foreground dark:text-gray-300 border border-gray-300 dark:border-white/15 dark:border-white/[0.08] hover:bg-gray-50 dark:hover:bg-muted dark:hover:bg-card/[0.03]",
  answered: "bg-green-500 dark:bg-emerald-500 text-white hover:bg-green-600 dark:hover:bg-emerald-600",
  marked: "bg-orange-500 dark:bg-amber-500 text-white hover:bg-orange-600 dark:hover:bg-amber-600",
};

export function QuestionSidebar({ onQuestionSelect }: QuestionSidebarProps) {
  const { state, questions, getQuestionStatus } = useQuizContext();

  return (
    <div className="bg-card dark:bg-[#070A0F] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06] p-3 sm:p-4">
      <h3 className="text-xs sm:text-sm font-semibold text-gray-700 dark:text-muted-foreground dark:text-gray-300 mb-3 sm:mb-4">Question Palette</h3>

      {/* Question Grid - Responsive columns */}
      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-1.5 sm:gap-2">
        {questions.map((question, index) => {
          const status = getQuestionStatus(question.id);
          const isCurrent = index === state.currentQuestionIndex;

          return (
            <button
              key={question.id}
              onClick={() => onQuestionSelect(index)}
              className={`
                w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 rounded-lg text-xs sm:text-sm font-semibold
                flex items-center justify-center
                transition-all duration-150
                ${statusColors[status]}
                ${isCurrent ? "ring-2 ring-gold dark:ring-gold ring-offset-1 dark:ring-offset-[#070A0F]" : ""}
              `}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 sm:mt-6 space-y-1.5 sm:space-y-2 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded bg-gray-200 dark:bg-white/10 dark:bg-card/[0.06]" />
          <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">Not Visited</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded bg-card dark:bg-[#070A0F] border border-gray-300 dark:border-white/15 dark:border-white/[0.08]" />
          <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">Visited but not answered</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded bg-green-500 dark:bg-emerald-500" />
          <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded bg-orange-500 dark:bg-amber-500" />
          <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">Marked for Review</span>
        </div>
      </div>

      {/* Section Stats */}
      <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-gray-200 dark:border-border dark:border-white/[0.06]">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-green-500 dark:bg-emerald-500" />
            <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">
              Answered: {Object.keys(state.answers).length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-orange-500 dark:bg-amber-500" />
            <span className="text-gray-600 dark:text-muted-foreground dark:text-gray-400">
              Marked: {state.markedQuestions.size}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
