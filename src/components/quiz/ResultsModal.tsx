import { X, CheckCircle, XCircle, Clock, Target, Star, AlertTriangle, RefreshCw, Loader2 } from "lucide-react";
import { QuizImage } from "./QuizImage";

interface QuestionResult {
  questionId: string;
  questionText: string;
  options: string[];
  userAnswer: number | undefined;
  correctAnswer?: number;
  isCorrect: boolean;
  points: number;
  image_url?: string | null;
}

interface ResultsModalProps {
  isOpen: boolean;
  onClose: () => void;
  score: number;
  totalQuestions: number;
  timeTaken: number;
  detailedResults: QuestionResult[];
  displaySettings?: {
    show_score_only?: boolean;
    show_full_answers?: boolean;
    results_visibility_mode?: string;
    results_released?: boolean;
    results_visible_at?: string | null;
  } | null;
  saveStatus?: "idle" | "saved" | "failed";
  onRetrySave?: () => void;
  isRetryingSave?: boolean;
  language?: string;
}

export function ResultsModal({
  isOpen,
  onClose,
  score,
  totalQuestions,
  timeTaken,
  detailedResults,
  displaySettings,
  saveStatus,
  onRetrySave,
  isRetryingSave,
  language,
}: ResultsModalProps) {
  if (!isOpen) return null;

  // Check if results should be shown based on visibility mode
  const canShowResults = (() => {
    const mode = displaySettings?.results_visibility_mode;
    if (!mode || mode === "immediate") return true;
    if (mode === "delayed") {
      const visibleAt = displaySettings?.results_visible_at;
      if (visibleAt) return new Date() >= new Date(visibleAt);
      return false;
    }
    if (mode === "manual") {
      return displaySettings?.results_released === true;
    }
    return false;
  })();

  if (!canShowResults) {
    return (
      <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
        <div className="bg-card dark:bg-[#070A0F] rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.4)] max-w-md w-full border border-gray-200 dark:border-border dark:border-white/[0.08] p-8 text-center">
          <div className="w-20 h-20 bg-amber-100 dark:bg-amber-500/15 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Clock className="w-10 h-10 text-amber-500 dark:text-amber-400 dark:text-amber-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white mb-3">
            Results Not Available Yet
          </h2>
          <p className="text-gray-600 dark:text-muted-foreground dark:text-gray-400 mb-6">
            {displaySettings?.results_visibility_mode === "delayed" && displaySettings?.results_visible_at
              ? `Results will be available on ${new Date(displaySettings.results_visible_at).toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Results will be released by the teacher later."}
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-gradient-to-br from-gold to-gold-light text-brand-navy dark:text-brand-black font-semibold rounded-lg hover:from-gold-light hover:to-gold hover:shadow-[0_0_25px_rgba(226,183,85,0.4)] hover:-translate-y-0.5 transition-all duration-300"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const percentage = Math.round((score / totalQuestions) * 100);
  const passed = percentage >= 70;
  const minutes = Math.floor(timeTaken / 60);
  const seconds = timeTaken % 60;

  const showScoreOnly = displaySettings?.show_score_only === true;
  const showFullAnswers = displaySettings?.show_full_answers !== false;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card dark:bg-[#070A0F] rounded-2xl shadow-[0_32px_64px_rgba(0,0,0,0.4)] max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-border dark:border-white/[0.08]">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 dark:border-border dark:border-white/[0.06]">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white">Quiz Results</h2>
            <button
              onClick={onClose}
              className="p-2 text-gray-500 dark:text-muted-foreground hover:text-gold rounded-lg hover:bg-white/5 dark:hover:bg-white/5 transition-all duration-300"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Unsaved-result warning */}
        {saveStatus === "failed" && (
          <div className="mx-6 mt-6 flex items-start gap-3 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 p-4">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                {language === "ar"
                  ? "نتيجتك لم تُحفظ في قاعدة البيانات"
                  : "Your result was NOT saved to the database"}
              </p>
              <p className="text-xs text-amber-700 dark:text-amber-400/80 mt-1">
                {language === "ar"
                  ? "إجاباتك محفوظة مؤقتًا على جهازك. سنعيد الإرسال تلقائيًا عند عودة الاتصال."
                  : "Your answers are kept temporarily on this device. We'll resend automatically when the connection is back."}
              </p>
              {onRetrySave && (
                <button
                  onClick={onRetrySave}
                  disabled={isRetryingSave}
                  className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-60 transition-colors"
                >
                  {isRetryingSave ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  {language === "ar" ? "إعادة المحاولة" : "Retry saving"}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Score Summary */}
        <div className="p-6">
          {/* Pass/Fail Badge */}
          <div className="flex justify-center mb-6">
            <div
              className={`
                inline-flex items-center gap-2 px-6 py-3 rounded-full text-lg font-bold
                ${
                  passed
                    ? "bg-green-100 dark:bg-green-500/15 dark:bg-emerald-500/10 text-green-700 dark:text-green-400 dark:text-emerald-400 border border-green-200 dark:border-green-500/30 dark:border-emerald-500/30"
                    : "bg-red-100 dark:bg-red-500/15 dark:bg-red-500/10 text-red-700 dark:text-red-400 dark:text-red-400 border border-red-200 dark:border-red-500/30 dark:border-red-500/30"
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
          {showScoreOnly || !showFullAnswers ? (
            <div className="flex justify-center mb-8">
              <div className="text-center p-6 bg-gray-50 dark:bg-muted dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06]">
                <Star className="w-8 h-8 text-gold mx-auto mb-3" />
                <div className="text-5xl font-bold text-gray-900 dark:text-foreground dark:text-white">{percentage}%</div>
                <div className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400 mt-2">
                  {score} / {totalQuestions} correct
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 mb-8">
              <div className="text-center p-4 bg-gray-50 dark:bg-muted dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06]">
                <Star className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-foreground dark:text-white">{percentage}%</div>
                <div className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">Accuracy</div>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-muted dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06]">
                <Target className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-foreground dark:text-white">
                  {score}/{totalQuestions}
                </div>
                <div className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">Score</div>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-muted dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06]">
                <Clock className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-foreground dark:text-white">
                  {minutes}:{String(seconds).padStart(2, "0")}
                </div>
                <div className="text-sm text-gray-500 dark:text-muted-foreground dark:text-gray-400">Time Taken</div>
              </div>
            </div>
          )}

          {/* Answer Review */}
          {!showScoreOnly && showFullAnswers && (
          <div className="space-y-3">
            <h3 className="font-semibold text-gray-700 dark:text-muted-foreground dark:text-gray-300 mb-3">Answer Review</h3>
            {detailedResults.map((result, index) => (
              <div
                key={result.questionId}
                className={`
                  p-4 rounded-xl border
                  ${
                    result.isCorrect
                      ? "bg-green-50 dark:bg-green-500/10 dark:bg-emerald-500/10 border-green-200 dark:border-green-500/30 dark:border-emerald-500/30"
                      : "bg-red-50 dark:bg-red-500/10 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 dark:border-red-500/30"
                  }
                `}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-gray-600 dark:text-muted-foreground dark:text-gray-400">
                        Q{index + 1}
                      </span>
                      {result.isCorrect ? (
                        <span className="text-xs font-bold text-green-600 dark:text-green-400 dark:text-emerald-400">Correct</span>
                      ) : (
                        <span className="text-xs font-bold text-red-600 dark:text-red-400 dark:text-red-400">Incorrect</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-muted-foreground dark:text-gray-300 line-clamp-2">
                      {result.questionText}
                    </p>
                    {result.image_url && (
                      <div className="mt-2">
                        <QuizImage
                          src={result.image_url}
                          alt={`Question ${index + 1} illustration`}
                          maxHeight="150px"
                        />
                      </div>
                    )}
                    {!result.isCorrect && (
                      <div className="mt-2 text-xs space-y-1">
                        <div className="text-red-600 dark:text-red-400 dark:text-red-400">
                          Your answer: {result.userAnswer !== undefined ? result.options[result.userAnswer] : "No answer"}
                        </div>
                        {result.correctAnswer !== undefined && (
                          <div className="text-green-600 dark:text-green-400 dark:text-emerald-400">
                            Correct answer: {result.options[result.correctAnswer]}
                          </div>
                        )}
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
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 dark:border-border dark:border-white/[0.06]">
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
