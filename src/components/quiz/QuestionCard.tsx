import { useQuizContext } from "../../contexts/QuizContext";
import { Bookmark, BookmarkCheck, RotateCcw, ChevronRight } from "lucide-react";

interface QuestionCardProps {
  onSaveAndNext: () => void;
}

export function QuestionCard({ onSaveAndNext }: QuestionCardProps) {
  const {
    state,
    questions,
    selectOption,
    clearResponse,
    toggleMarkQuestion,
    goToNext,
  } = useQuizContext();

  const currentQuestion = questions[state.currentQuestionIndex];
  if (!currentQuestion) return null;

  const selectedOption = state.answers[currentQuestion.id];
  const isMarked = state.markedQuestions.has(currentQuestion.id);

  const handleOptionSelect = (index: number) => {
    selectOption(currentQuestion.id, index);
  };

  const handleClearResponse = () => {
    clearResponse(currentQuestion.id);
  };

  const handleBookmark = () => {
    toggleMarkQuestion(currentQuestion.id);
  };

  const handleSaveAndNext = () => {
    onSaveAndNext();
  };

  return (
    <div className="bg-white dark:bg-[#070A0F] rounded-xl border border-gray-200 dark:border-white/[0.06] p-6">
      {/* Question Header */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">
          Q: {state.currentQuestionIndex + 1}
        </span>
        <button className="text-sm text-gray-400 hover:text-gold dark:hover:text-gold transition-colors">
          Report
        </button>
      </div>

      {/* Question Text */}
      <div className="mb-6">
        <p className="text-gray-800 dark:text-gray-200 leading-relaxed whitespace-pre-wrap">
          {currentQuestion.question_text}
        </p>
      </div>

      {/* Options */}
      <div className="space-y-3 mb-6">
        {currentQuestion.options.map((option, index) => {
          const isSelected = selectedOption === index;
          const optionLabel = String.fromCharCode(97 + index); // a, b, c, d

          return (
            <button
              key={index}
              onClick={() => handleOptionSelect(index)}
              className={`
                w-full text-left p-4 rounded-xl border-2 transition-all duration-200
                flex items-center gap-4
                ${
                  isSelected
                    ? "border-gold bg-gold/10 dark:bg-gold/10 shadow-[0_0_15px_rgba(226,183,85,0.15)]"
                    : "border-gray-200 dark:border-white/[0.08] bg-white dark:bg-white/[0.02] hover:border-gray-300 dark:hover:border-white/[0.15] hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                }
              `}
            >
              <span
                className={`
                  flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-200
                  ${
                    isSelected
                      ? "bg-gold text-brand-navy dark:text-brand-black"
                      : "bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-gray-400"
                  }
                `}
              >
                {optionLabel})
              </span>
              <span className="text-gray-800 dark:text-gray-200">{option}</span>
            </button>
          );
        })}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-white/[0.06]">
        {/* Left: Bookmark */}
        <button
          onClick={handleBookmark}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200
            ${
              isMarked
                ? "text-orange-600 dark:text-amber-400 bg-orange-50 dark:bg-amber-500/10 hover:bg-orange-100 dark:hover:bg-amber-500/20"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/[0.06]"
            }
          `}
        >
          {isMarked ? (
            <BookmarkCheck className="w-4 h-4" />
          ) : (
            <Bookmark className="w-4 h-4" />
          )}
          Bookmark
        </button>

        {/* Right: Clear & Save */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleClearResponse}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/[0.06] rounded-lg transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Clear Response
          </button>
          <button
            onClick={handleSaveAndNext}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-brand-navy dark:text-brand-black bg-gradient-to-br from-gold to-gold-light hover:from-gold-light hover:to-gold hover:shadow-[0_0_25px_rgba(226,183,85,0.4)] hover:-translate-y-0.5 rounded-lg transition-all duration-300"
          >
            Save and Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
