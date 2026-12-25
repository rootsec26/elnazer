import {
  Check,
  ArrowRight,
  Target,
  Clock,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { LatexRenderer } from "../LatexRenderer";
import { QuizImage } from "../quiz/QuizImage";

interface QuizSessionViewProps {
  quiz: any;
  questions: any[];
  currentQuestionIndex: number;
  selectedOption: number | null;
  isAnswered: boolean;
  isSubmitting: boolean;
  timeLeftSeconds: number | null;
  attemptsUsed: number;
  formatTime: (totalSeconds: number) => string;
  onOptionSelect: (index: number) => void;
  onSubmitAnswer: () => void;
  onNextQuestion: () => void;
  onPreviousQuestion: () => void;
  onFinishQuiz: () => void;
}

export function QuizSessionView({
  quiz,
  questions,
  currentQuestionIndex,
  selectedOption,
  isAnswered,
  isSubmitting,
  timeLeftSeconds,
  attemptsUsed,
  formatTime,
  onOptionSelect,
  onSubmitAnswer,
  onNextQuestion,
  onPreviousQuestion,
  onFinishQuiz,
}: QuizSessionViewProps) {
  const { language } = useLanguage();
  const currentQuestion = questions[currentQuestionIndex];

  return (
    <div className="max-w-3xl mx-auto mt-12">
      <div className="bg-slate-900/40 border border-slate-800/60 rounded-2xl shadow-2xl dark:shadow-none backdrop-blur-sm overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
        {/* Sticky Glassmorphic Header */}
        <div className="sticky top-0 z-50 bg-slate-900/60 backdrop-blur-md border-b border-slate-800/80 px-6 py-4 flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-zinc-50 dark:text-slate-200 truncate">
              {quiz.title}
            </h2>
          </div>
          <div className="flex items-center gap-4 mx-6">
            {quiz.max_attempts != null && quiz.max_attempts > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
                <Target className="w-3.5 h-3.5 text-amber-400 dark:text-amber-300" />
                <span className="text-xs font-semibold text-amber-300 dark:text-amber-300">
                  {quiz.max_attempts - attemptsUsed} {language === "ar" ? "من" : "of"} {quiz.max_attempts} {language === "ar" ? "محاولات متبقية" : "attempts left"}
                </span>
              </div>
            )}
            {typeof timeLeftSeconds === "number" && (
              <div className="flex items-center gap-2 text-indigo-400 dark:text-indigo-300">
                <Clock className="w-4 h-4" />
                <span className="font-mono text-lg font-bold tracking-wider">
                  {formatTime(timeLeftSeconds)}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <button
              onClick={onFinishQuiz}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-emerald-600 to-green-600 text-white hover:from-emerald-500 hover:to-green-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none shadow-emerald-600/20"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {language === "ar" ? "بنرسل..." : "Submitting..."}
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  {language === "ar" ? "إنهاء الاختبار" : "Finish Quiz"}
                </>
              )}
            </button>
            <span className="text-xs text-zinc-400 dark:text-muted-foreground font-medium">
              {currentQuestionIndex + 1} / {questions.length}
            </span>
            <div className="w-32 bg-slate-800 rounded-full h-2">
              <div
                className="h-full bg-gradient-to-r from-indigo-600 to-violet-600 rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${((currentQuestionIndex + 1) / questions.length) * 100}%`,
                }}
              ></div>
            </div>
          </div>
        </div>

        <div className="p-8">
          {/* Question Number Badge */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 flex items-center justify-center text-indigo-400 dark:text-indigo-300 font-bold">
              {currentQuestionIndex + 1}
            </div>
            <span className="text-sm font-bold text-zinc-400 dark:text-muted-foreground uppercase tracking-wider">
              {language === "ar" ? `السؤال ${currentQuestionIndex + 1} من ${questions.length}` : `Question ${currentQuestionIndex + 1} of ${questions.length}`}
            </span>
          </div>

          {/* Question Text */}
          <h3
            dir="auto"
            className="text-2xl font-bold text-zinc-50 dark:text-slate-200 mb-8 leading-relaxed text-start"
          >
            <LatexRenderer text={currentQuestion.question_text} />
          </h3>

          {/* Question Image */}
          {currentQuestion.image_url && (
            <div className="mb-8">
              <QuizImage
                src={currentQuestion.image_url}
                alt={language === "ar" ? "رسم توضيحي للسؤال" : "Question illustration"}
                maxHeight="400px"
              />
            </div>
          )}

          {/* Options */}
          <div className="space-y-3 mb-8">
            {currentQuestion.options.map((option: string, index: number) => {
              let optionClass =
                "w-full text-start p-4 rounded-xl border transition-all duration-200 flex items-center cursor-pointer ";

              if (selectedOption === index) {
                optionClass +=
                  "bg-indigo-600/10 border-indigo-500 text-indigo-200 dark:text-indigo-300 shadow-[0_0_15px_rgba(99,102,241,0.15)]";
              } else {
                optionClass +=
                  "bg-slate-900/50 border-slate-800 text-zinc-300 dark:text-slate-200 hover:bg-slate-800/60 hover:border-slate-700";
              }

              return (
                <button
                  key={index}
                  onClick={() => onOptionSelect(index)}
                  disabled={isAnswered}
                  dir="auto"
                  className={optionClass}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center font-bold transition-colors flex-shrink-0 ${
                        selectedOption === index
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-slate-700 text-zinc-400 dark:text-muted-foreground"
                      }`}
                    >
                      {String.fromCharCode(65 + index)}
                    </div>
                    <span className="font-semibold text-lg">
                      <LatexRenderer text={option} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Explanation Banner */}
          {isAnswered && currentQuestion.explanation && (
            <div className="animate-in fade-in duration-500 flex items-start gap-3 p-4 bg-indigo-600/10 border border-indigo-500/30 rounded-xl text-base text-zinc-300 dark:text-slate-200 mb-6">
              <span className="text-lg">💡</span>
              <div className="flex-1">
                <LatexRenderer text={currentQuestion.explanation} />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-between items-center pt-6 border-t border-slate-800/60">
            <button
              onClick={onPreviousQuestion}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-zinc-200 dark:text-slate-200 border border-slate-800 rounded-xl font-medium hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              <ArrowRight className="w-4 h-4 rotate-180" />
              <span>{language === "ar" ? "السابق" : "Previous"}</span>
            </button>

            {!isAnswered ? (
              <button
                onClick={onSubmitAnswer}
                disabled={selectedOption === null}
                className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none transform active:scale-[0.98]"
              >
                {language === "ar" ? "إرسال الإجابة" : "Submit Answer"}
              </button>
            ) : (
              <button
                onClick={onNextQuestion}
                disabled={isSubmitting}
                className="flex items-center gap-3 px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none transform active:scale-[0.98]"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {language === "ar" ? "بنرسل..." : "Submitting..."}
                  </>
                ) : (
                  <>
                    <span>
                      {currentQuestionIndex === questions.length - 1
                        ? (language === "ar" ? "إرسال الاختبار" : "Submit Quiz")
                        : (language === "ar" ? "السؤال التالي" : "Next Question")}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
