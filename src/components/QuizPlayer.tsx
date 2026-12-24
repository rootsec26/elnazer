import { useState, useEffect, useRef } from "react";
import {
  Check,
  CheckCircle,
  XCircle,
  ArrowRight,
  RefreshCw,
  Star,
  Timer,
  Target,
  Clock,
} from "lucide-react";
import { quizService } from "../lib/quiz";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { LatexRenderer } from "./LatexRenderer";
import { QuizImage } from "./quiz/QuizImage";
import { supabase } from "../lib/supabase";
import { toast } from "react-hot-toast";
import {
  useQuizSubmission,
  readQuizDraft,
  readPendingSubmission,
  writeQuizDraft,
  type QuizSubmission,
} from "../hooks/useQuizSubmission";
import { logSupabaseError } from "../lib/sessionGuard";

interface QuizPlayerProps {
  quizId: string;
  onComplete?: (score: number) => void;
  onClose?: () => void;
}

export function QuizPlayer({ quizId, onComplete, onClose }: QuizPlayerProps) {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const { trackEvent } = useAnalytics();

  const [loading, setLoading] = useState(true);
  const [quiz, setQuiz] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [showResults, setShowResults] = useState(false);
  const [answers, setAnswers] = useState<any[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(null);
  const [timeTakenSeconds, setTimeTakenSeconds] = useState<number | null>(null);
  const [endedByTimeout, setEndedByTimeout] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attemptBlocked, setAttemptBlocked] = useState<{ maxAttempts: number; attemptsUsed: number } | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(0);
  const [displaySettings, setDisplaySettings] = useState<{
    show_score_only: boolean;
    show_full_answers: boolean;
    send_notification_on_release: boolean;
    results_released: boolean;
    results_visible_at: string | null;
  } | null>(null);
  const endTimeMsRef = useRef<number | null>(null);
  const finishingRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [correctAnswers, setCorrectAnswers] = useState<Record<string, number> | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const attemptInitRef = useRef(false);
  const draftRestoredRef = useRef(false);
  const { saveStatus, isRetrying, submit: persistSubmission, retryPending } =
    useQuizSubmission({ userId: user?.id, quizId });

  const formatTime = (totalSeconds: number) => {
    const s = Math.max(0, totalSeconds);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  };

  // Create or resume the server-side quiz_attempts row when the exam
  // starts. The attempt clock is quiz_attempts.started_at (server time) —
  // the on-screen timer is display-only and submit_quiz_attempt rejects
  // submissions past duration + 60s grace measured from that timestamp.
  const initServerAttempt = async (questionCount: number, quizData: any) => {
    if (!user || attemptInitRef.current) return;
    attemptInitRef.current = true;
    try {
      const { data: open } = await supabase
        .from("quiz_attempts")
        .select("id, started_at")
        .eq("quiz_id", quizId)
        .eq("user_id", user.id)
        .is("finished_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const durationSec =
        typeof quizData?.duration_seconds === "number" && quizData.duration_seconds > 0
          ? quizData.duration_seconds
          : typeof quizData?.duration_minutes === "number" && quizData.duration_minutes > 0
            ? quizData.duration_minutes * 60
            : null;

      if (open) {
        setAttemptId(open.id);
        if (durationSec && durationSec > 0 && open.started_at) {
          const elapsedSec = Math.max(
            0,
            Math.floor((Date.now() - new Date(open.started_at).getTime()) / 1000)
          );
          const remainingSec = durationSec - elapsedSec;
          if (remainingSec <= 0) {
            // Stale open attempt — auto-close it with the saved draft,
            // then fall through and open a fresh attempt below.
            const draft = readQuizDraft(user.id, quizId);
            const staleSubmission: QuizSubmission = {
              quizId,
              userId: user.id,
              answers: draft
                ? Object.entries(draft.answers).map(([question_id, selected_option]) => ({
                    question_id,
                    selected_option,
                  }))
                : [],
              startedAt: open.started_at,
              finishedAt: new Date().toISOString(),
              timeTakenSeconds: durationSec,
              cheatViolations: 0,
              attemptId: open.id,
              savedAt: Date.now(),
            };
            await persistSubmission(staleSubmission);
          } else {
            // Resume on the SAME attempt with the real remaining time.
            endTimeMsRef.current = Date.now() + remainingSec * 1000;
            setTimeLeftSeconds(remainingSec);
            setStartTime(new Date(open.started_at).getTime());
            return;
          }
        } else {
          // Open attempt without usable timing info — resume as-is.
          return;
        }
      }

      // No usable open attempt — create a fresh server-side row so the
      // grading RPC can measure real elapsed time.
      try {
        const { data: ins, error } = await supabase
          .from("quiz_attempts")
          .insert({
            quiz_id: quizId,
            user_id: user.id,
            score: 0,
            total_questions: questionCount,
            started_at: new Date().toISOString(),
            cheat_violations: 0,
          })
          .select("id")
          .single();
        if (!error && ins) {
          setAttemptId(ins.id);
        }
      } catch (err) {
        logSupabaseError("QuizPlayer create attempt", err);
      }
    } catch (err) {
      logSupabaseError("QuizPlayer init attempt", err);
    }
  };

  const loadQuiz = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const { quiz, questions } = await quizService.getQuiz(quizId);
      
      if (!quiz) {
        throw new Error('Quiz not found');
      }
      if (!questions || questions.length === 0) {
        throw new Error('Quiz has no questions');
      }

      // Check attempt limit if max_attempts is set
      if (user && quiz.max_attempts != null && quiz.max_attempts > 0) {
        const { count, error: countError } = await supabase
          .from('quiz_attempts')
          .select('id', { count: 'exact', head: true })
          .eq('quiz_id', quizId)
          .eq('user_id', user.id)
          .not('finished_at', 'is', null);

        if (!countError && count !== null) {
          setAttemptsUsed(count);
          if (count >= quiz.max_attempts) {
            setAttemptBlocked({ maxAttempts: quiz.max_attempts, attemptsUsed: count });
            setLoading(false);
            return;
          }
        }
      }
      
      setQuiz(quiz);
      setQuestions(questions);
      const now = Date.now();
      setStartTime(now);
      setTimeTakenSeconds(null);
      setEndedByTimeout(false);
      finishingRef.current = false;

      const durationSeconds = typeof quiz?.duration_seconds === "number" ? quiz.duration_seconds : null;
      if (durationSeconds && durationSeconds > 0) {
        endTimeMsRef.current = now + durationSeconds * 1000;
        setTimeLeftSeconds(durationSeconds);
      } else {
        endTimeMsRef.current = null;
        setTimeLeftSeconds(null);
      }

      // Fetch display settings from quiz_display_settings table
      const { data: settings, error: settingsError } = await supabase
        .from("quiz_display_settings")
        .select("show_score_only, show_full_answers, send_notification_on_release, results_released, results_visible_at")
        .eq("quiz_id", quizId)
        .maybeSingle();

      if (!settingsError && settings) {
        setDisplaySettings(settings);
      } else {
        // Fallback: read from quiz columns or use defaults
        setDisplaySettings({
          show_score_only: (quiz as any).show_score_only === true,
          show_full_answers: (quiz as any).show_full_answers !== false,
          send_notification_on_release: (quiz as any).send_notification_on_release !== false,
          results_released: (quiz as any).results_released === true,
          results_visible_at: (quiz as any).results_visible_at || null,
        });
      }

      // Open (or resume) the server-side attempt before the student can
      // answer — the RPC grades against this row's started_at.
      await initServerAttempt(questions.length, quiz);

      trackEvent("quiz_started", { quiz_id: quizId, title: quiz.title });
    } catch (error: any) {
      const errorMsg = error?.message || 'Unknown error';
      setLoadError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    attemptInitRef.current = false;
    setAttemptId(null);
    loadQuiz();
  }, [quizId]);

  // ---- Local draft: autosave answers so an expired session / closed tab
  // never loses progress. Restored once questions are loaded.
  useEffect(() => {
    if (!user || !quizId || showResults || answers.length === 0) return;
    const answersMap: Record<string, number> = {};
    for (const a of answers) {
      if (a?.question_id != null && typeof a.selected_option === "number") {
        answersMap[a.question_id] = a.selected_option;
      }
    }
    if (Object.keys(answersMap).length === 0) return;
    const t = window.setTimeout(() => {
      writeQuizDraft(user.id, quizId, {
        answers: answersMap,
        startedAt: startTime ? new Date(startTime).toISOString() : null,
      });
    }, 400);
    return () => window.clearTimeout(t);
  }, [user, quizId, showResults, answers, startTime]);

  // Restore draft once (skip when a finished submission is pending retry).
  useEffect(() => {
    if (!user || !quizId || showResults || questions.length === 0 || draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    if (readPendingSubmission(user.id, quizId)) return;
    const draft = readQuizDraft(user.id, quizId);
    if (!draft || Object.keys(draft.answers).length === 0) return;
    // Align restored answers to question order for the review UI.
    const restored = questions
      .map((q: any) => {
        const idx = draft.answers[q.id];
        return typeof idx === "number"
          ? { question_id: q.id, selected_option: idx, is_correct: false }
          : null;
      })
      .filter(Boolean) as any[];
    if (restored.length > 0) {
      setAnswers(restored);
      toast.success(
        language === "ar"
          ? `رجّعنا ${restored.length} إجابة محفوظة من جلستك السابقة`
          : `Restored ${restored.length} saved answer${restored.length === 1 ? "" : "s"} from your previous session`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, quizId, showResults, questions.length]);

  useEffect(() => {
    if (showResults) return;
    if (!endTimeMsRef.current) return;

    const interval = window.setInterval(() => {
      if (!endTimeMsRef.current) return;
      const remaining = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      );
      setTimeLeftSeconds(remaining);
      if (remaining === 0) {
        window.clearInterval(interval);
        // Use the ref so the timer never submits a stale closure
        // (empty answers / null startTime from the initial render).
        finishQuizRef.current(true);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };

  }, [quizId, showResults]);

  const handleOptionSelect = (index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
  };

  const handleSubmitAnswer = () => {
    if (selectedOption === null) return;

    setIsAnswered(true);

    setAnswers((prev) => [
      ...prev,
      {
        question_id: currentQuestion.id,
        selected_option: selectedOption,
        is_correct: false, // Will be evaluated server-side
      },
    ]);

    trackEvent("question_answered", {
      quiz_id: quizId,
      question_index: currentQuestionIndex,
      is_correct: false, // Will be evaluated server-side
    });
  };

  const updateQuestionState = (index: number) => {
    const existingAnswer = answers[index];
    if (existingAnswer) {
      setSelectedOption(existingAnswer.selected_option);
      setIsAnswered(true);
    } else {
      setSelectedOption(null);
      setIsAnswered(false);
    }
    setCurrentQuestionIndex(index);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      updateQuestionState(currentQuestionIndex + 1);
    } else {
      finishQuiz();
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      updateQuestionState(currentQuestionIndex - 1);
    }
  };

  const finishQuiz = async (timeout = false) => {
    // Hard guard against double submissions (button taps, timer + manual click).
    if (finishingRef.current) return;
    finishingRef.current = true;
    setIsSubmitting(true);

    if (timeout) setEndedByTimeout(true);

    const finishedAtMs = Date.now();
    const startedAtMs = startTime ?? finishedAtMs;
    const takenSeconds = Math.max(0, Math.round((finishedAtMs - startedAtMs) / 1000));

    setTimeTakenSeconds(takenSeconds);

    let finalScore = 0;
    let finalResults: { question_id: string; selected_option: number | null; is_correct: boolean }[] | null = null;
    let saved = false;

    // Answers payload is just { question_id, selected_option } — correctness is
    // decided server-side (secure grading) or by the local fallback below.
    const answersPayload = answers.map((a: any) => ({
      question_id: a.question_id,
      selected_option: a.selected_option,
    }));

    // Persist via the shared hook: server-side RPC first, Edge Function
    // fallback, pending-retry in localStorage on failure.
    if (user) {
      // Find the open attempt so the RPC can finish THAT row
      // (idempotent p_attempt_id path) instead of guessing. Prefer the
      // attempt created/resumed at exam start; fall back to a lookup.
      let openAttemptId: string | null = attemptId;
      if (!openAttemptId) {
        try {
          const { data: open } = await supabase
            .from("quiz_attempts")
            .select("id")
            .eq("quiz_id", quizId)
            .eq("user_id", user.id)
            .is("finished_at", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          openAttemptId = open?.id ?? null;
        } catch {
          // non-fatal — falls back to the legacy find-open-attempt path
        }
      }
      const submission: QuizSubmission = {
        quizId,
        userId: user.id,
        answers: answersPayload,
        startedAt: startTime ? new Date(startTime).toISOString() : null,
        finishedAt: new Date(finishedAtMs).toISOString(),
        timeTakenSeconds: takenSeconds,
        cheatViolations: 0,
        attemptId: openAttemptId,
        savedAt: finishedAtMs,
      };
      try {
        const res = await persistSubmission(submission);
        if (res.saved) {
          saved = true;
          if (typeof res.score === "number") finalScore = res.score;
          if (res.results?.length) finalResults = res.results;
        }
      } catch (err) {
        logSupabaseError("QuizPlayer persist submission", err);
      }
    }

    // Fetch correct answer keys once the exam is over: needed for the local
    // grading fallback AND to render the answer review accurately.
    const correctMap: Record<string, number> = {};
    try {
      const { data: cq, error: cqe } = await supabase
        .rpc("get_quiz_questions_with_answers", { p_quiz_id: quizId });
      if (!cqe && cq) {
        cq.forEach((c: any) => {
          correctMap[c.id] = c.correct_option;
        });
      }
    } catch {
      // Ignore — the review degrades gracefully when correct answers are missing.
    }
    if (Object.keys(correctMap).length > 0) setCorrectAnswers(correctMap);

    // Local grading for the on-screen review when the server didn't return
    // per-question results (or persistence failed entirely).
    if (!finalResults) {
      const graded = answersPayload.map((a) => {
        const correct = correctMap[a.question_id];
        const isCorrect = correct != null && Number(a.selected_option) === Number(correct);
        return { ...a, is_correct: isCorrect };
      });
      if (!saved) finalScore = graded.filter((a) => a.is_correct).length;
      finalResults = graded;
    }

    // Merge per-question grading results into the local answers for the review.
    if (finalResults) {
      const resById = new Map(finalResults.map((r) => [r.question_id, r]));
      setAnswers((prev) =>
        prev.map((a: any) => {
          const r = resById.get(a.question_id);
          return r ? { ...a, selected_option: r.selected_option, is_correct: r.is_correct } : a;
        })
      );
    }

    setScore(finalScore);

    // Kill the running timer and transition to the post-submission view.
    // The interval effect tears down when either endTimeMsRef becomes null or
    // showResults flips to true, so no timers leak after submission.
    endTimeMsRef.current = null;
    setTimeLeftSeconds(null);
    setIsSubmitting(false);
    setShowResults(true);

    trackEvent("quiz_completed", {
      quiz_id: quizId,
      score: finalScore,
      total: questions.length,
      ended_by_timeout: timeout,
      saved,
    });

    if (onComplete) {
      onComplete(finalScore);
    } else if (!saved && user) {
      toast.error(language === "ar" ? "معرفناش نحفظ محاولتك." : "Your attempt could not be saved.");
    }

    // Mark quiz completion in content_progress for sequential unlocking
    if (user && quiz) {
      const percentage = questions.length > 0 ? Math.round((finalScore / questions.length) * 100) : 0;
      const courseId = (quiz as any).course_id || "";
      if (courseId) {
        try {
          await supabase.rpc("update_content_progress", {
            p_user_id: user.id,
            p_content_type: "quiz",
            p_content_id: quizId,
            p_course_id: courseId,
            p_completion_percentage: percentage,
            p_quiz_score: percentage,
          });
        } catch (err) {
          console.error("[QuizPlayer] Failed to mark quiz completion:", err);
        }
      }
    }
  };

  // Keep the latest closure in a ref so the timer effect can always submit the
  // most recent answers/state instead of the initial render's values.
  type FinishQuizFn = (timeout?: boolean) => Promise<void>;
  const finishQuizRef = useRef<FinishQuizFn>(async () => {});
  finishQuizRef.current = finishQuiz as FinishQuizFn;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-slate-700 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-indigo-500 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <p className="text-zinc-400 dark:text-muted-foreground animate-pulse font-medium">
          {language === "ar" ? "بنجهّز الاختبار..." : "Preparing quiz..."}
        </p>
      </div>
    );
  }

  if (attemptBlocked) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-slate-900/95 border border-slate-700/60 rounded-2xl shadow-2xl dark:shadow-none backdrop-blur-md p-10 text-center max-w-lg w-full animate-in fade-in zoom-in duration-500">
          {/* Icon */}
          <div className="w-20 h-20 bg-amber-500/10 border border-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-amber-400 dark:text-amber-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
          </div>

          {/* Title */}
          <h2 className="text-2xl font-black text-zinc-50 dark:text-slate-200 mb-3">
            {language === "ar" ? "تم الوصول إلى الحد الأقصى للمحاولات!" : "Attempt Limit Reached!"}
          </h2>

          {/* Message */}
          <p className="text-zinc-400 dark:text-muted-foreground mb-4 max-w-sm mx-auto leading-relaxed">
            {language === "ar" ? "لقد استخدمت كل المحاولات المسموحة" : "You have used all"} <span className="font-bold text-amber-400 dark:text-amber-300">{attemptBlocked.maxAttempts}</span> {language === "ar" ? "لالاختبار ده." : `allowed attempt${attemptBlocked.maxAttempts !== 1 ? 's' : ''} for this quiz.`}
          </p>
          <p className="text-zinc-500 dark:text-muted-foreground text-sm mb-3">
            {language === "ar" ? "كلم مدرّسك لو فاكر إن ده غلط." : "Please contact your instructor if you believe this is an error."}
          </p>

          {/* Attempts Counter */}
          <div className="inline-flex items-center gap-3 px-5 py-2.5 bg-slate-800/60 rounded-xl border border-slate-700/50 mb-8">
            <span className="text-xs text-zinc-500 dark:text-muted-foreground uppercase tracking-wider font-medium">{language === "ar" ? "المحاولات" : "Attempts"}</span>
            <span className="text-sm font-bold text-zinc-300 dark:text-slate-200">{attemptBlocked.attemptsUsed}</span>
            <span className="text-zinc-600 dark:text-muted-foreground">/</span>
            <span className="text-sm font-bold text-zinc-300 dark:text-slate-200">{attemptBlocked.maxAttempts}</span>
          </div>

          {/* Back Button */}
          <div>
            <button
              onClick={onClose}
              className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-semibold hover:from-indigo-500 hover:to-violet-500 transition-all shadow-lg dark:shadow-none shadow-indigo-600/25 active:scale-[0.98]"
            >
              {language === "ar" ? "ارجع لـ الكورس" : "Go Back to Course"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!quiz || questions.length === 0) {
    return (
      <div className="text-center p-12 bg-rose-950/20 rounded-2xl border border-rose-500/30">
        <XCircle className="w-12 h-12 text-rose-400 dark:text-rose-300 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-rose-200 dark:text-rose-300 mb-2">
          {language === "ar" ? "معرفناش نحمّل الاختبار" : "Failed to Load Quiz"}
        </h3>
        <p className="text-rose-300/70 dark:text-rose-300/70 mb-6">
          {loadError ? (language === "ar" ? `السبب: ${loadError}` : `Reason: ${loadError}`) : (language === "ar" ? 'حصلت مشكلة أثناء تحميل الاختبار. جرّب مرة أخرى.' : 'An error occurred while loading the quiz. Please try again.')}
        </p>
        <button
          onClick={loadQuiz}
          className="px-6 py-2 bg-rose-600 text-white rounded-xl hover:bg-rose-500 transition-all active:scale-95"
        >
          {language === "ar" ? "جرّب تاني" : "Try Again"}
        </button>
      </div>
    );
  }

  if (showResults) {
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
            onClick={() => {
              void retryPending().then((res) => {
                if (res?.saved) toast.success(language === "ar" ? "تم حفظ نتيجتك بنجاح" : "Your result was saved successfully");
                else toast.error(language === "ar" ? "لسه مقدرناش نحفظ — هنجرب تاني" : "Still couldn't save — will retry again");
              });
            }}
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
            onClick={() => {
              setCurrentQuestionIndex(0);
              setScore(0);
              setAnswers([]);
              setShowResults(false);
              setIsAnswered(false);
              setSelectedOption(null);
              setCorrectAnswers(null);
              setIsSubmitting(false);
              finishingRef.current = false;
            }}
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
              onClick={() => finishQuiz()}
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
                  onClick={() => handleOptionSelect(index)}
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
              onClick={handlePreviousQuestion}
              disabled={currentQuestionIndex === 0}
              className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-zinc-200 dark:text-slate-200 border border-slate-800 rounded-xl font-medium hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              <ArrowRight className="w-4 h-4 rotate-180" />
              <span>{language === "ar" ? "السابق" : "Previous"}</span>
            </button>

            {!isAnswered ? (
              <button
                onClick={handleSubmitAnswer}
                disabled={selectedOption === null}
                className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-xl font-medium hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg dark:shadow-none transform active:scale-[0.98]"
              >
                {language === "ar" ? "إرسال الإجابة" : "Submit Answer"}
              </button>
            ) : (
              <button
                onClick={handleNextQuestion}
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
