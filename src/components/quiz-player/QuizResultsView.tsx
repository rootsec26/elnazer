import {
  CheckCircle,
  XCircle,
  RefreshCw,
  Star,
  Timer,
  Target,
  Clock,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { LatexRenderer } from "../LatexRenderer";
import { QuizImage } from "../quiz/QuizImage";
import type { QuizSaveStatus } from "../../hooks/useQuizSubmission";

export interface QuizDisplaySettings {
  show_score_only: boolean;
  show_full_answers: boolean;
  send_notification_on_release: boolean;
  results_released: boolean;
  results_visible_at: string | null;
}

interface QuizResultsViewProps {
  quiz: any;
  questions: any[];
  answers: any[];
  score: number;
  correctAnswers: Record<string, number> | null;
  timeTakenSeconds: number | null;
  startTime: number | null;
  endedByTimeout: boolean;
  displaySettings: QuizDisplaySettings | null;
  saveStatus: QuizSaveStatus;
  isRetrying: boolean;
  onRetrySave: () => void;
  onRetake: () => void;
  onClose?: () => void;
}

export function QuizResultsView({
  quiz,
  questions,
  answers,
  score,
  correctAnswers,
  timeTakenSeconds,
  startTime,
  endedByTimeout,
  displaySettings,
  saveStatus,
  isRetrying,
  onRetrySave,
  onRetake,
  onClose,
}: QuizResultsViewProps) {
  const { language } = useLanguage();

  const unsavedBanner = saveStatus === "failed" ? (
    <div className="mb-8 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-start">
      <XCircle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm font-bold text-amber-300">
          {language === "ar" ? "نتيجتك لم تُحفظ في قاعدة البيانات" : "Your result was NOT saved to the database"}
        </p>
        <p className="text-xs text-amber-200/70 mt-1">
          {language === "ar"
            ? "إجاباتك محفوظة مؤقتًا على جهازك. سنعيد الإرسال تلقائيًا عند عودة الاتصال."
            : "Your answers are kept temporarily on this device. We'll resend automatically when the connection is back."}
        </p>
        <button
          onClick={onRetrySave}
          disabled={isRetrying}
          className="mt-3 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
        >
          {isRetrying ? (
            <div className="w-4 h-4 border-2 border-slate-950/30 border-t-slate-950 rounded-full animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          {language === "ar" ? "إعادة المحاولة" : "Retry saving"}
        </button>
      </div>
    </div>
  ) : null;

  // Read canShowResults from quiz_display_settings with fallback to quiz columns
  const canShowResults = (() => {
    const mode = quiz.results_visibility_mode;
    if (mode === "immediate") return true;
    if (mode === "delayed") {
      const visibleAt = displaySettings?.results_visible_at || quiz.results_visible_at;
      if (visibleAt) return new Date() >= new Date(visibleAt);
      return false;
    }
    if (mode === "manual") {
      // Check BOTH sources: quiz_display_settings AND quiz column
      return (
        displaySettings?.results_released === true ||
        quiz.results_released === true
      );
    }
    // Default: if mode is unknown, don't show results
    return false;
  })();

  const visibilitySettings = {
    showScoreOnly: displaySettings?.show_score_only === true,
    showFullAnswers: displaySettings?.show_full_answers !== false,
  };

  if (!canShowResults) {
    return (
      <div className="bg-slate-900/40 rounded-2xl p-8 text-center border border-slate-800/60 shadow-2xl dark:shadow-none animate-in fade-in zoom-in duration-500">
        {unsavedBanner}
        <div className="w-24 h-24 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
          <Clock className="w-12 h-12 text-amber-400 dark:text-amber-300" />
        </div>
        <h2 className="text-3xl font-black text-zinc-50 dark:text-slate-200 mb-2">
          {language === "ar" ? "اتبعت اختبارك بنجاح!" : "Your exam has been submitted successfully!"}
        </h2>
        <p className="text-zinc-400 dark:text-muted-foreground mb-8 font-medium text-lg">
          {language === "ar" ? "النتيجة هتظهر لما المدرّس يعلنها" : "Results will be released by the teacher later."}
        </p>
        {quiz.results_visibility_mode === "delayed" && (displaySettings?.results_visible_at || quiz.results_visible_at) && (
          <div className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 mb-8">
            <Clock className="w-5 h-5 text-amber-400 dark:text-amber-300" />
            <span className="text-amber-300 dark:text-amber-300 font-semibold">
              {language === "ar" ? "هتكون النتائج يوم" : "Results will be available on"}{" "}
              {new Date(displaySettings?.results_visible_at || quiz.results_visible_at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
        )}
        <div className="flex flex-col sm:flex-row justify-center gap-4">
          <button
            onClick={onClose}
            className="px-8 py-4 bg-slate-900 text-zinc-200 dark:text-slate-200 border border-slate-800 rounded-xl font-medium hover:bg-slate-800 transition-all active:scale-[0.98]"
          >
            {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  const percentage = Math.round((score / questions.length) * 100);
  const timeTaken = typeof timeTakenSeconds === "number"
    ? timeTakenSeconds
    : startTime
      ? Math.round((Date.now() - startTime) / 1000)
      : 0;

  const passed = percentage >= 70;

  return (
    <div className="bg-slate-900/40 rounded-2xl p-8 text-center border border-slate-800/60 shadow-2xl dark:shadow-none animate-in fade-in zoom-in duration-500">
      {unsavedBanner}
      {/* Hero Banner */}
      <div className="mb-8">
        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold mb-6 ${
          passed
            ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 dark:text-emerald-300'
            : 'bg-rose-500/10 border border-rose-500/30 text-rose-400 dark:text-rose-300'
        }`}>
          {passed ? (
            <CheckCircle className="w-4 h-4" />
          ) : (
            <XCircle className="w-4 h-4" />
          )}
          {passed ? (language === "ar" ? 'ناجح' : 'PASSED') : (language === "ar" ? 'راسب' : 'FAILED')}
        </div>
        <h2 className="text-3xl font-black text-zinc-50 dark:text-slate-200 mb-2">
          {language === "ar" ? "اكتمل الاختبار!" : "Quiz Complete!"}
        </h2>
        <p className="text-zinc-400 dark:text-muted-foreground font-medium">
          {endedByTimeout ? (language === "ar" ? "انتهى الوقت." : "Time's up.") : passed ? (language === "ar" ? 'عمل رائع! واصل التقدم.' : 'Excellent work! Keep it up.') : (language === "ar" ? 'استمر في الممارسة، تتحسن.' : 'Keep practicing, you will improve.')}
        </p>
      </div>

      {/* Core Metrics Grid */}
      {visibilitySettings.showScoreOnly || !visibilitySettings.showFullAnswers ? (
        <div className="mb-10">
          <div className="p-6 rounded-xl bg-slate-900/50 border border-slate-800 inline-block">
            <Star className="w-8 h-8 text-amber-400 dark:text-amber-300 mx-auto mb-3" />
            <div className={`text-5xl font-black ${passed ? 'text-emerald-400 dark:text-emerald-300' : 'text-rose-400 dark:text-rose-300'}`}>
              {percentage}%
            </div>
            <div className="text-sm text-zinc-400 dark:text-muted-foreground mt-2">
              {score} / {questions.length} {language === "ar" ? "إجابة صح" : "correct"}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4 mb-10">
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center">
            <Star className="w-5 h-5 text-amber-400 dark:text-amber-300 mx-auto mb-2" />
            <div className={`text-2xl font-black ${passed ? 'text-emerald-400 dark:text-emerald-300' : 'text-rose-400 dark:text-rose-300'}`}>
              {percentage}%
            </div>
            <div className="text-xs text-zinc-400 dark:text-muted-foreground">
              {language === "ar" ? "الدقة" : "Accuracy"}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center">
            <Target className="w-5 h-5 text-indigo-400 dark:text-indigo-300 mx-auto mb-2" />
            <div className="text-2xl font-black text-zinc-50 dark:text-slate-200">
              {score}/{questions.length}
            </div>
            <div className="text-xs text-zinc-400 dark:text-muted-foreground">
              {language === "ar" ? "الدرجة النهائية" : "Final Score"}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 text-center">
            <Timer className="w-5 h-5 text-violet-400 dark:text-violet-300 mx-auto mb-2" />
            <div className="text-2xl font-black text-zinc-50 dark:text-slate-200">
              {timeTaken}{language === "ar" ? " ثانية" : "s"}
            </div>
            <div className="text-xs text-zinc-400 dark:text-muted-foreground">
              {language === "ar" ? "الوقت المستغرق" : "Time Taken"}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Answer Review Section */}
      {!visibilitySettings.showScoreOnly && visibilitySettings.showFullAnswers && (
        <div className="mb-10 text-left">
          <h3 className="text-lg font-bold text-zinc-50 dark:text-slate-200 mb-4">{language === "ar" ? "مراجعة الإجابات" : "Answer Review"}</h3>
          <div className="space-y-3">
            {questions.map((question: any, idx: number) => {
              const answer = answers[idx];
              const correctIdx = correctAnswers ? correctAnswers[question.id] : undefined;

              // Correctness comes from the grading step (server RPC or local
              // fallback), so this stays accurate without exposing correct
              // answer keys during the exam itself.
              const isCorrect = !!answer?.is_correct;
              const chosenOption = answer
                ? question.options?.[answer.selected_option] || (language === "ar" ? "لا إجابة" : "No answer")
                : (language === "ar" ? "لم تتم الإجابة" : "Not answered");
              const correctOption =
                correctIdx != null ? question.options?.[correctIdx] ?? (language === "ar" ? "مش معروف" : "Unknown") : (language === "ar" ? "مش معروف" : "Unknown");

              return (
                <div
                  key={idx}
                  className={`p-4 rounded-xl border ${
                    isCorrect
                      ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200 dark:text-emerald-300'
                      : 'bg-rose-950/20 border-rose-500/30 text-rose-200 dark:text-rose-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <span className="text-sm font-bold text-zinc-300 dark:text-slate-200">{language === "ar" ? `س${idx + 1}` : `Q${idx + 1}`}</span>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 dark:text-emerald-300">
                        <CheckCircle className="w-3.5 h-3.5" /> {language === "ar" ? "صح" : "Correct"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-400 dark:text-rose-300">
                        <XCircle className="w-3.5 h-3.5" /> {language === "ar" ? "غلط" : "Incorrect"}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-zinc-200 dark:text-slate-200 mb-2 line-clamp-2">
                    <LatexRenderer text={question.question_text} />
                  </p>
                  {question.image_url && (
                    <div className="mb-2">
                      <QuizImage
                        src={question.image_url}
                        alt={language === "ar" ? `رسم توضيحي للسؤال ${idx + 1}` : `Question ${idx + 1} illustration`}
                        maxHeight="150px"
                      />
                    </div>
                  )}
                  <div className="text-xs space-y-1">
                    {!answer && (
                      <p className="text-zinc-400 dark:text-muted-foreground">{language === "ar" ? "لم تجب على السؤال ده." : "You did not answer this question."}</p>
                    )}
                    {!isCorrect && answer && (
                      <p className="text-rose-300 dark:text-rose-300">
                        {language === "ar" ? `إجابتك: ` : "Your answer: "}<span className="line-through">{chosenOption}</span> ✗
                      </p>
                    )}
                    <p className="text-emerald-300 dark:text-emerald-300">
                      {language === "ar" ? `الإجابة الصح: ${correctOption}` : `Correct answer: ${correctOption}`} ✓
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Navigation Actions */}
      <div className="flex flex-col sm:flex-row justify-center gap-4">
        <button
          onClick={onRetake}
          className="flex items-center justify-center gap-2 px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-violet-500 transition-all shadow-lg dark:shadow-none active:scale-[0.98]"
        >
          <RefreshCw className="w-5 h-5" />
          {language === "ar" ? "إعادة الاختبار" : "Retake Quiz"}
        </button>
        <button
          onClick={onClose}
          className="px-8 py-3 bg-slate-900 text-zinc-200 dark:text-slate-200 border border-slate-800 rounded-xl font-medium hover:bg-slate-800 transition-all active:scale-[0.98]"
        >
          {language === "ar" ? "ارجع لـ الكورس" : "Back to Course"}
        </button>
      </div>
    </div>
  );
}
