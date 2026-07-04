import { X, CheckCircle, XCircle, Clock, Target, Star } from "lucide-react";

interface QuestionResult {
  questionId: string;
  questionText: string;
  options: string[];
  userAnswer: number | undefined;
  correctAnswer: number;
  isCorrect: boolean;
  points: number;
}

interface ResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  score: number;
  totalQuestions: number;
  timeTaken: number;
  detailedResults: QuestionResult[];
}

export function ResultsModal({
  isOpen,
  onClose,
  score,
  totalQuestions,
  timeTaken,
  detailedResults,
}: ResultsModalProps) {
  if (!isOpen) return null;

  const percentage = Math.round((score / totalQuestions) * 100);
  const passed = percentage >= 70;
  const minutes = Math.floor(timeTaken / 60);
  const seconds = timeTaken % 60;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-[#070A0F] rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.4)] max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-white/[0.08]">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 dark:border-white/[0.06]">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Quiz Results</h2>
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gold rounded-lg hover:bg-white/5 dark:hover:bg-white/5 transition-all duration-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Score Summary */}
        <div className="p-6">
          {/* Pass/Fail Badge */}
          <div className="flex justify-center mb-6">
            <div
              className={`
                inline-flex items-center gap-2 px-6 py-3 rounded-full text-lg font-bold
                ${
                  passed
                    ? "bg-green-100 dark:bg-emerald-500/10 text-green-700 dark:text-emerald-400 border border-green-200 dark:border-emerald-500/30"
                    : "bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-500/30"
                }
              `}
            >
              {passed ? (
                <CheckCircle className="w-6 h-6" />
              ) : (
                <XCircle className="w-6 h-6" />
              )}
              {passed ? "PASSED" : "FAILED"}
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="text-center p-4 bg-gray-50 dark:bg-white/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
              <Star className="w-6 h-6 text-gold mx-auto mb-2" />
              <div className="text-3xl font-bold text-gray-900 dark:text-white">{percentage}%</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">Accuracy</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-white/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
              <Target className="w-6 h-6 text-gold mx-auto mb-2" />
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {score}/{totalQuestions}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">Score</div>
            </div>
            <div className="text-center p-4 bg-gray-50 dark:bg-white/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
              <Clock className="w-6 h-6 text-gold mx-auto mb-2" />
              <div className="text-3xl font-bold text-gray-900 dark:text-white">
                {minutes}:{String(seconds).padStart(2, "0")}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">Time Taken</div>
            </div>
          </div>

          {/* Answer Review */}
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-700 dark:text-gray-300 mb-3">Answer Review</h3>
            {detailedResults.map((result, index) => (
              <div
                key={result.questionId}
                className={`
                  p-4 rounded-xl border
                  ${
                    result.isCorrect
                      ? "bg-green-50 dark:bg-emerald-500/10 border-green-200 dark:border-emerald-500/30"
                      : "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30"
                  }
                `}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                        Q{index + 1}
                      </span>
                      {result.isCorrect ? (
                        <span className="text-xs font-bold text-green-600 dark:text-emerald-400">Correct</span>
                      ) : (
                        <span className="text-xs font-bold text-red-600 dark:text-red-400">Incorrect</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300 line-clamp-2">
                      {result.questionText}
                    </p>
                    {!result.isCorrect && (
                      <div className="mt-2 text-xs space-y-1">
                        <div className="text-red-600 dark:text-red-400">
                          Your answer: {result.userAnswer !== undefined ? result.options[result.userAnswer] : "No answer"}
                        </div>
                        <div className="text-green-600 dark:text-emerald-400">
                          Correct answer: {result.options[result.correctAnswer]}
                        </div>
                      </div>
                    )}
                  </div>
                  <div
                    className={`
                      flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center
                      ${result.isCorrect ? "bg-green-500 dark:bg-emerald-500 text-white" : "bg-red-500 text-white"}
                    `}
                  >
                    {result.isCorrect ? (
                      <CheckCircle className="w-5 h-5" />
                    ) : (
                      <XCircle className="w-5 h-5" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 dark:border-white/[0.06]">
          <button
            onClick={onClose}
            className="w-full py-3 bg-gradient-to-br from-gold to-gold-light text-brand-navy dark:text-brand-black font-semibold rounded-lg hover:from-gold-light hover:to-gold hover:shadow-[0_0_25px_rgba(226,183,85,0.4)] hover:-translate-y-0.5 transition-all duration-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
