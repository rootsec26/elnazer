import { useState, useEffect, useRef } from "react";
import { quizService } from "../../lib/quiz";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useAnalytics } from "../../hooks/useAnalytics";
import { supabase } from "../../lib/supabase";
import { toast } from "react-hot-toast";
import {
  useQuizSubmission,
  readQuizDraft,
  readPendingSubmission,
  writeQuizDraft,
  type QuizSubmission,
} from "../../hooks/useQuizSubmission";
import { logSupabaseError } from "../../lib/sessionGuard";
import { QuizLoadingScreen, QuizAttemptBlockedScreen, QuizLoadErrorScreen } from "./StatusScreens";
import { QuizResultsView, type QuizDisplaySettings } from "./QuizResultsView";
import { QuizSessionView } from "./QuizSessionView";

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

  const currentQuestion = questions[currentQuestionIndex];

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
  const handleRetake = () => {
    setCurrentQuestionIndex(0);
    setScore(0);
    setAnswers([]);
    setShowResults(false);
    setIsAnswered(false);
    setSelectedOption(null);
    setCorrectAnswers(null);
    setIsSubmitting(false);
    finishingRef.current = false;
  };

  const handleRetrySave = () => {
    void retryPending().then((res) => {
      if (res?.saved) toast.success(language === "ar" ? "تم حفظ نتيجتك بنجاح" : "Your result was saved successfully");
      else toast.error(language === "ar" ? "لسه مقدرناش نحفظ — هنجرب تاني" : "Still couldn't save — will retry again");
    });
  };

  if (loading) {
    return <QuizLoadingScreen />;
  }

  if (attemptBlocked) {
    return (
      <QuizAttemptBlockedScreen
        maxAttempts={attemptBlocked.maxAttempts}
        attemptsUsed={attemptBlocked.attemptsUsed}
        onClose={onClose}
      />
    );
  }

  if (!quiz || questions.length === 0) {
    return <QuizLoadErrorScreen loadError={loadError} onRetry={loadQuiz} />;
  }

  if (showResults) {
    return (
      <QuizResultsView
        quiz={quiz}
        questions={questions}
        answers={answers}
        score={score}
        correctAnswers={correctAnswers}
        timeTakenSeconds={timeTakenSeconds}
        startTime={startTime}
        endedByTimeout={endedByTimeout}
        displaySettings={displaySettings}
        saveStatus={saveStatus}
        isRetrying={isRetrying}
        onRetrySave={handleRetrySave}
        onRetake={handleRetake}
        onClose={onClose}
      />
    );
  }

  return (
    <QuizSessionView
      quiz={quiz}
      questions={questions}
      currentQuestionIndex={currentQuestionIndex}
      selectedOption={selectedOption}
      isAnswered={isAnswered}
      isSubmitting={isSubmitting}
      timeLeftSeconds={timeLeftSeconds}
      attemptsUsed={attemptsUsed}
      formatTime={formatTime}
      onOptionSelect={handleOptionSelect}
      onSubmitAnswer={handleSubmitAnswer}
      onNextQuestion={handleNextQuestion}
      onPreviousQuestion={handlePreviousQuestion}
      onFinishQuiz={() => finishQuiz()}
    />
  );
}
