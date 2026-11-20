import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { QuizProvider, useQuizContext } from "../contexts/QuizContext";
import { QuizHeader } from "../components/quiz/QuizHeader";
import { QuestionSidebar } from "../components/quiz/QuestionSidebar";
import { QuestionCard } from "../components/quiz/QuestionCard";
import { QuizTimer } from "../components/quiz/QuizTimer";
import { QuizOverview } from "../components/quiz/QuizOverview";
import { ResultsModal } from "../components/quiz/ResultsModal";
import { Loader2, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";
import { useQuizInspectionGuard } from "../hooks/useQuizInspectionGuard";
import { withSessionRecovery, logSupabaseError } from "../lib/sessionGuard";
import {
  useQuizSubmission,
  readQuizDraft,
  writeQuizDraft,
  clearQuizDraft,
  readPendingSubmission,
  type QuizSubmission,
} from "../hooks/useQuizSubmission";

const AntiCheatShield = import.meta.env.DEV ? lazy(() => import("../components/AntiCheatShield")) : () => null;

const MAX_VIOLATIONS = 3;

function QuizExamContent() {
  const { language, t, dir } = useLanguage();
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const {
    state,
    questions,
    setQuestions,
    setQuizTitle,
    setQuizDuration,
    setCurrentQuestion,
    markAsVisited,
    goToNext,
    selectOption,
  } = useQuizContext();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [timeTaken, setTimeTaken] = useState(0);
  const [startTime] = useState(Date.now());
  const [quizMeta, setQuizMeta] = useState<any>(null);
  const [detailedResults, setDetailedResults] = useState<any[]>([]);
  const [showMobilePalette, setShowMobilePalette] = useState(false);
  const [attemptBlocked, setAttemptBlocked] = useState<{ maxAttempts: number; attemptsUsed: number } | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState<number>(0);
  const [isQuizActive, setIsQuizActive] = useState(false);
  const [cheatViolations, setCheatViolations] = useState(0);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [showShield, setShowShield] = useState(false);
  const [shieldLocked, setShieldLocked] = useState(false);
  const cheatViolationsRef = useRef(0);
  const submitQuizRef = useRef<() => Promise<void>>();
  const isInitializingAttemptRef = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [attemptReady, setAttemptReady] = useState(false);
  const draftRestoredRef = useRef(false);
  const durationRef = useRef<number>(600);
  const { saveStatus, isRetrying, submit: persistSubmission, retryPending } =
    useQuizSubmission({ userId: user?.id, quizId });

  useQuizInspectionGuard(isQuizActive);

  // Load quiz data
  useEffect(() => {
    const loadQuiz = async () => {
      if (!quizId) {
        setError(language === "ar" ? "لسه ما توفير معرّف الاختبار" : "No quiz ID provided");
        setLoading(false);
        return;
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(quizId)) {
        console.error("[QuizExam] Invalid quiz_id format:", quizId);
        setError(language === "ar" ? "صيغة معرّف الاختبار مش صحة. تأكد من الرابط والمحاولة تاني." : "Invalid quiz ID format. Please check the link and try again.");
        setLoading(false);
        return;
      }

      try {
        // Fetch quiz metadata - use maybeSingle() to avoid 406 when no rows match RLS
        const { data: quiz, error: quizError } = await supabase
          .from("quizzes")
          .select("id, title, duration_seconds, status, max_attempts, results_visibility_mode, results_visible_at, results_released, show_score_only, show_full_answers")
          .eq("id", quizId)
          .maybeSingle();

        if (quizError) {
          logSupabaseError("QuizExam quiz fetch", quizError);
          
          // Provide specific error messages based on error code
          if (quizError.code === 'PGRST116') {
            throw new Error(language === "ar" ? "ملقيناش الاختبار. ربما اتمسحه أو معندكش صلاحية الوصول." : "Quiz not found. It may have been deleted or you don't have access.");
          } else if (quizError.code === '42501' || quizError.message?.includes('row-level security')) {
            throw new Error(language === "ar" ? "معندكش صلاحية تدخل الاختبار ده. كلم مدرّسك." : "You don't have permission to access this quiz. Please contact your instructor.");
          } else {
            throw new Error(language === "ar" ? `معرفناش نحمّل الاختبار: ${quizError.message}` : `Failed to load quiz: ${quizError.message}`);
          }
        }

        if (!quiz) {
          throw new Error(language === "ar" ? "ملقيناش الاختبار أو معندكش صلاحية للاطلاع عليه" : "Quiz not found or you don't have permission to view it");
        }

        // Allow admins to view draft/inactive quizzes for preview
        if (quiz.status !== "active" && !isAdmin) {
          throw new Error(language === "ar" ? "الاختبار ده مش شغال دلوقتي. ارجع بعدين." : "This quiz is not currently active. Please check back later.");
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
          } else if (countError) {
            logSupabaseError("QuizExam attempt-limit check", countError);
            // Continue anyway - don't block on count error
          }
        }

        // Fetch display settings
        const { data: displaySettings } = await supabase
          .from("quiz_display_settings")
          .select("show_score_only, show_full_answers, results_released, results_visible_at, results_visibility_mode")
          .eq("quiz_id", quizId)
          .maybeSingle();

        // Merge quiz meta with display settings
        const mergedMeta = {
          ...quiz,
          ...(displaySettings || {}),
        };
        setQuizMeta(mergedMeta);

        setQuizTitle(quiz.title);
        const duration = quiz.duration_seconds || 600;
        durationRef.current = duration;
        setQuizDuration(duration);

        // Fetch questions
        const { data: questionsData, error: questionsError } = await supabase
          .from("quiz_questions")
          .select("id, question_text, options, image_url, points, order_index")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true });

        if (questionsError) {
          logSupabaseError("QuizExam questions fetch", questionsError);
          
          // Provide specific error messages based on error code
          if (questionsError.code === '42501' || questionsError.message?.includes('row-level security')) {
            throw new Error(language === "ar" ? "معندكش صلاحية تشوف أسئلة الاختبار. كلم مدرّسك." : "You don't have permission to access quiz questions. Please contact your instructor.");
          } else {
            throw new Error(language === "ar" ? `معرفناش نحمّل الأسئلة: ${questionsError.message}` : `Failed to load questions: ${questionsError.message}`);
          }
        }

        if (!questionsData || questionsData.length === 0) {
          throw new Error(language === "ar" ? "الاختبار ده لسه مفيهوش أسئلة. ارجع بعدين." : "This quiz has no questions yet. Please check back later.");
        }

        setQuestions(questionsData);

        // Mark first question as visited
        if (questionsData.length > 0) {
          markAsVisited(questionsData[0].id);
        }

        setIsQuizActive(true);
      } catch (err: any) {
        logSupabaseError("QuizExam load", err);
        setError(err.message || (language === "ar" ? "معرفناش نحمّل الاختبار" : "Failed to load quiz"));
      } finally {
        setLoading(false);
      }
    };

    loadQuiz();
  }, [quizId]);

  // Create quiz_attempts row when quiz activates (for cheat tracking)
  useEffect(() => {
    if (!isQuizActive || !user || !quizId || questions.length === 0 || showResults) return;
    
    const initAttempt = async () => {
      // Prevent duplicate initialization
      if (isInitializingAttemptRef.current) {
        return;
      }
      
      isInitializingAttemptRef.current = true;
      
      try {
        // Validate UUID format
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(quizId) || !uuidRegex.test(user.id)) {
          console.error("[QuizExam] Invalid UUID format - quiz_id:", quizId, "user_id:", user.id);
          return;
        }
        
        // First, check if an existing in-progress attempt exists.
        // withSessionRecovery: on an expired JWT it refreshes once, retries
        // once, and otherwise signs out locally + redirects to /login.
        let existingAttempt: { id: string; cheat_violations: number | null; started_at: string | null } | null = null;
        try {
          existingAttempt = await withSessionRecovery(async () => {
            const { data, error } = await supabase
              .from("quiz_attempts")
              .select("id, cheat_violations, started_at")
              .eq("quiz_id", quizId)
              .eq("user_id", user.id)
              .is("finished_at", null)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            if (error) throw error;
            return data;
          });
        } catch (fetchErr) {
          logSupabaseError("QuizExam existing-attempt check", fetchErr);
          // If we cannot verify, still try to insert — the partial unique
          // index + 23505 retry below keeps this race-safe.
        }

        if (existingAttempt) {
          // Server-side remaining time: the attempt clock started at
          // started_at, not when this page mounted.
          const durationSec = durationRef.current;
          const startedMs = existingAttempt.started_at
            ? new Date(existingAttempt.started_at).getTime()
            : Date.now();
          const elapsedSec = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
          const remainingSec = durationSec - elapsedSec;

          if (remainingSec <= 0) {
            // Stale open attempt — auto-close it with whatever answers we
            // have (local draft), then fall through and start a fresh one.
            const draft = readQuizDraft(user.id, quizId);
            const closeSubmission: QuizSubmission = {
              quizId,
              userId: user.id,
              answers: draft
                ? Object.entries(draft.answers).map(([question_id, selected_option]) => ({
                    question_id,
                    selected_option,
                  }))
                : [],
              startedAt: existingAttempt.started_at,
              finishedAt: new Date().toISOString(),
              timeTakenSeconds: durationSec,
              cheatViolations: existingAttempt.cheat_violations ?? 0,
              attemptId: existingAttempt.id,
              savedAt: Date.now(),
            };
            await persistSubmission(closeSubmission);
            existingAttempt = null;
          } else {
            // Resume on the SAME attempt but with the real remaining time.
            setQuizDuration(remainingSec);
            setAttemptId(existingAttempt.id);
            if (existingAttempt.cheat_violations) {
              setCheatViolations(existingAttempt.cheat_violations);
              cheatViolationsRef.current = existingAttempt.cheat_violations;
            }
            setAttemptReady(true);
            return;
          }
        }

        // No existing attempt, create a new one
        try {
          const data = await withSessionRecovery(async () => {
            const { data: inserted, error } = await supabase
              .from("quiz_attempts")
              .insert({
                quiz_id: quizId,
                user_id: user.id,
                score: 0,
                total_questions: questions.length,
                started_at: new Date().toISOString(),
                cheat_violations: 0,
              })
              .select("id")
              .single();
            if (error) throw error;
            return inserted;
          });
          if (data) setAttemptId(data.id);
        } catch (error: any) {
          // 23505/409 = another tab/StrictMode already opened an attempt —
          // fetch and resume it instead of failing.
          if (error?.code === "23505" || error?.code === "409" || error?.status === 409) {
            try {
              const retryAttempt = await withSessionRecovery(async () => {
                const { data, error: retryError } = await supabase
                  .from("quiz_attempts")
                  .select("id")
                  .eq("quiz_id", quizId)
                  .eq("user_id", user.id)
                  .is("finished_at", null)
                  .order("created_at", { ascending: false })
                  .limit(1)
                  .maybeSingle();
                if (retryError) throw retryError;
                return data;
              });
              if (retryAttempt) setAttemptId(retryAttempt.id);
            } catch (retryErr) {
              logSupabaseError("QuizExam attempt-resume after conflict", retryErr);
            }
          } else {
            logSupabaseError("QuizExam create attempt", error);
          }
        }
      } finally {
        isInitializingAttemptRef.current = false;
        setAttemptReady(true);
      }
    };
    initAttempt();
    // showResults guard: never (re)create an attempt after submission.
    // persistSubmission identity changes with saveStatus — including it is
    // safe because the guards above make re-runs no-ops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuizActive, user, quizId, questions.length, showResults]);

  // Tab-blur cheat violation tracker → shows AntiCheatShield
  useEffect(() => {
    if (!isQuizActive || !attemptId || showResults) return;
    const handleVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      const next = cheatViolationsRef.current + 1;
      cheatViolationsRef.current = next;
      setCheatViolations(next);

      supabase
        .from("quiz_attempts")
        .update({ cheat_violations: next })
        .eq("id", attemptId)
        .then(({ error }) => { if (error) console.warn("[AntiCheat] update failed:", error?.message); });

      if (next >= MAX_VIOLATIONS) {
        setShieldLocked(true);
        setShowShield(true);
        submitQuizRef.current?.();
      } else {
        setShowShield(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isQuizActive, attemptId, showResults]);

  // Handle question selection from sidebar
  const handleQuestionSelect = useCallback(
    (index: number) => {
      setCurrentQuestion(index);
      if (questions[index]) {
        markAsVisited(questions[index].id);
      }
    },
    [questions, setCurrentQuestion, markAsVisited]
  );

  // Handle Save and Next
  const handleSaveAndNext = useCallback(() => {
    const currentQuestion = questions[state.currentQuestionIndex];
    if (currentQuestion) {
      markAsVisited(currentQuestion.id);
    }
    goToNext();

    // Mark next question as visited
    const nextIndex = Math.min(state.currentQuestionIndex + 1, questions.length - 1);
    if (questions[nextIndex]) {
      markAsVisited(questions[nextIndex].id);
    }
  }, [questions, state.currentQuestionIndex, goToNext, markAsVisited]);

  // ---- Local draft: keep answers in localStorage so an expired session /
  // closed tab never loses the exam. Restored once questions are loaded.
  const examStartRef = useRef<string | null>(null);
  useEffect(() => {
    if (isQuizActive && user && quizId && !examStartRef.current) {
      examStartRef.current = new Date(startTime).toISOString();
    }
  }, [isQuizActive, user, quizId, startTime]);

  // Autosave draft on every answer change + when the tab hides.
  useEffect(() => {
    if (!user || !quizId || !isQuizActive || showResults) return;
    const save = () => {
      if (!examStartRef.current) return;
      writeQuizDraft(user.id, quizId, {
        answers: state.answers,
        startedAt: examStartRef.current,
      });
    };
    const t = window.setTimeout(save, 400);
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
    };
  }, [user, quizId, isQuizActive, showResults, state.answers]);

  // Restore a saved draft once (skip when a finished submission is pending —
  // that path retries the save instead of resuming the exam).
  useEffect(() => {
    if (!user || !quizId || !isQuizActive || draftRestoredRef.current) return;
    if (questions.length === 0) return;
    draftRestoredRef.current = true;
    if (readPendingSubmission(user.id, quizId)) return;
    const draft = readQuizDraft(user.id, quizId);
    if (!draft || Object.keys(draft.answers).length === 0) return;
    let restored = 0;
    for (const [qid, idx] of Object.entries(draft.answers)) {
      if (questions.some((q) => q.id === qid) && typeof idx === "number") {
        selectOption(qid, idx);
        restored++;
      }
    }
    if (restored > 0) {
      toast.success(
        language === "ar"
          ? `رجّعنا ${restored} إجابة محفوظة من جلستك السابقة`
          : `Restored ${restored} saved answer${restored === 1 ? "" : "s"} from your previous session`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, quizId, isQuizActive, questions.length]);

  // Manual retry wrapper (adds toasts; the hook handles storage + online).
  const handleRetrySave = useCallback(async () => {
    const res = await retryPending();
    if (res?.saved) {
      if (res.attemptId) setAttemptId(res.attemptId);
      toast.success(language === "ar" ? "تم حفظ نتيجتك بنجاح" : "Your result was saved successfully");
    } else {
      toast.error(language === "ar" ? "لسه مقدرناش نحفظ — هنجرب تاني" : "Still couldn't save — will retry again");
    }
  }, [retryPending, language]);

  // Submit quiz via server-side RPC (secure grading)
  const handleSubmitQuiz = useCallback(async () => {
    if (!user || !quizId) return;
    // Guard against double submissions: time-up + manual click + anti-cheat lock.
    if (submittingRef.current || showResults) return;
    submittingRef.current = true;
    setIsSubmitting(true);

    const endTime = Date.now();
    const takenSeconds = Math.floor((endTime - startTime) / 1000);

    let finalScore = 0;
    let saved = false;
    let detailed: {
      questionId: string;
      questionText: string;
      options: string[];
      userAnswer: number | undefined;
      correctAnswer?: number;
      isCorrect: boolean;
      points: number;
      image_url: string | null;
    }[] = [];

    const answersArray = Object.entries(state.answers).map(([question_id, selected_option]) => ({
      question_id,
      selected_option,
    }));

    // Answer keys are fetched only after the exam is over (review + local fallback).
    const correctMap: Record<string, number> = {};
    try {
      const { data: cq, error: cqe } = await supabase
        .from("quiz_questions")
        .select("id, correct_option")
        .eq("quiz_id", quizId);
      if (!cqe && cq) {
        cq.forEach((c: any) => {
          correctMap[c.id] = c.correct_option;
        });
      }
    } catch {
      // Ignore — the review degrades gracefully when answer keys are missing.
    }

    const buildDetailed = (
      results: { question_id: string; selected_option: number | null; is_correct: boolean; points_earned?: number }[]
    ) =>
      results.map((r) => {
        const q = questions.find((q) => q.id === r.question_id);
        return {
          questionId: r.question_id,
          questionText: q?.question_text || "",
          options: q?.options || [],
          userAnswer: r.selected_option ?? undefined,
          correctAnswer: correctMap[r.question_id],
          isCorrect: r.is_correct,
          points: r.points_earned ?? (r.is_correct ? 1 : 0),
          image_url: q?.image_url || null,
        };
      });

    // Always grade locally for the on-screen review; persistence is separate
    // so a DB failure never hides the student's answers.
    const graded = answersArray.map((a) => {
      const correct = correctMap[a.question_id];
      const isCorrect = correct != null && Number(a.selected_option) === Number(correct);
      return { ...a, is_correct: isCorrect, points_earned: isCorrect ? 1 : 0 };
    });
    detailed = buildDetailed(graded);
    finalScore = graded.filter((a) => a.is_correct).length;

    const payload: QuizSubmission = {
      quizId,
      userId: user.id,
      answers: answersArray,
      startedAt: examStartRef.current ?? new Date(startTime).toISOString(),
      finishedAt: new Date(endTime).toISOString(),
      timeTakenSeconds: takenSeconds,
      cheatViolations: cheatViolationsRef.current,
      attemptId,
      savedAt: endTime,
    };

    const persist = await persistSubmission(payload);
    if (persist.saved) {
      saved = true;
      if (persist.attemptId) setAttemptId(persist.attemptId);
      if (typeof persist.score === "number") finalScore = persist.score;
      if (persist.results?.length) detailed = buildDetailed(persist.results);
      clearQuizDraft(user.id, quizId);
    }

    setTimeTaken(takenSeconds);
    setFinalScore(finalScore);
    setDetailedResults(detailed);
    setShowResults(true);
    setShowShield(false);

    submittingRef.current = false;
    setIsSubmitting(false);

    if (!saved) {
      logSupabaseError("QuizExam", "Attempt could not be persisted to the database");
      toast.error(
        language === "ar"
          ? "⚠️ نتيجتك لم تُحفظ في قاعدة البيانات. هنعيد إرسالها تلقائيًا عند عودة الاتصال، أو اضغط «إعادة المحاولة»."
          : "⚠️ Your result was NOT saved. We'll retry automatically when the connection is back, or press Retry."
      );
    }
  }, [user, quizId, questions, state.answers, startTime, attemptId, showResults, persistSubmission]);

  // Keep ref in sync so visibility handler always calls latest version
  submitQuizRef.current = handleSubmitQuiz;

  // Handle time up - defined AFTER handleSubmitQuiz
  const handleTimeUp = useCallback(() => {
    if (submittingRef.current || showResults) return;
    toast.error(language === "ar" ? "انتهى الوقت! بنرسل اختبارك..." : "Time's up! Submitting your quiz...");
    handleSubmitQuiz();
  }, [handleSubmitQuiz, showResults]);

  // Handle Review and Submit - defined AFTER handleSubmitQuiz
  const handleReviewSubmit = useCallback(() => {
    if (submittingRef.current || showResults) return;
    const confirmed = window.confirm(
      language === "ar" ? "متأكد إنك عايز إرسال الاختبار؟ مش هتقدر من تغيير إجاباتك." : "Are you sure you want to submit the quiz? You won't be able to change your answers."
    );
    if (confirmed) {
      handleSubmitQuiz();
    }
  }, [handleSubmitQuiz, showResults]);

  // Handle exit
  const handleExit = useCallback(() => {
    const confirmed = window.confirm(
      language === "ar" ? "متأكد إنك عايز الخروج؟ هيت فقدان تقدمك." : "Are you sure you want to exit? Your progress will be lost."
    );
    if (confirmed) {
      setIsQuizActive(false);
      navigate("/quizzes");
    }
  }, [navigate]);

  // Close results modal
  const handleCloseResults = useCallback(() => {
    setShowResults(false);
    navigate("/quizzes");
  }, [navigate]);

  // Return from anti-cheat shield
  const handleShieldReturn = useCallback(() => {
    setShowShield(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-muted flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-600 dark:text-muted-foreground">{language === "ar" ? "بنحمّل الاختبار..." : "Loading quiz..."}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-muted flex items-center justify-center p-4">
        <div className="bg-card rounded-2xl shadow-lg dark:shadow-none p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-foreground mb-2">{language === "ar" ? "غلط" : "Error"}</h2>
          <p className="text-gray-600 dark:text-muted-foreground mb-6">{error}</p>
          <button
            onClick={() => navigate("/quizzes")}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  if (attemptBlocked) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-muted flex items-center justify-center p-4">
        <div className="bg-card rounded-2xl shadow-lg dark:shadow-none p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-amber-100 dark:bg-amber-500/15 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-foreground mb-2">{language === "ar" ? "تم الوصول إلى الحد الأقصى للمحاولات" : "Attempt Limit Reached"}</h2>
          <p className="text-gray-600 dark:text-muted-foreground mb-4">
            {language === "ar" ? "لقد استخدمت كل المحاولات المسموحة" : "You have used all"} <span className="font-bold text-amber-600 dark:text-amber-400">{attemptBlocked.maxAttempts}</span> {language === "ar" ? "لالاختبار ده." : `allowed attempt${attemptBlocked.maxAttempts !== 1 ? 's' : ''} for this quiz.`}
          </p>
          <div className="inline-flex items-center gap-3 px-5 py-2.5 bg-gray-100 dark:bg-muted rounded-xl mb-6">
            <span className="text-xs text-gray-500 dark:text-muted-foreground uppercase tracking-wider font-medium">{language === "ar" ? "المحاولات" : "Attempts"}</span>
            <span className="text-sm font-bold text-gray-700 dark:text-muted-foreground">{attemptBlocked.attemptsUsed}</span>
            <span className="text-gray-400 dark:text-muted-foreground">/</span>
            <span className="text-sm font-bold text-gray-700 dark:text-muted-foreground">{attemptBlocked.maxAttempts}</span>
          </div>
          <p className="text-gray-500 dark:text-muted-foreground text-sm mb-6">
            {language === "ar" ? "كلم مدرّسك لو فاكر إن ده غلط." : "Please contact your instructor if you believe this is an error."}
          </p>
          <button
            onClick={() => navigate("/quizzes")}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-brand-navy flex flex-col">
      {/* Header */}
      <QuizHeader onReviewSubmit={handleReviewSubmit} onExit={handleExit} isSubmitting={isSubmitting} />

      {/* Desktop Layout: 3-column grid (lg screens and up) */}
      <div className="hidden lg:flex flex-1">
        {/* Left Sidebar - Question Palette */}
        <div className="w-64 flex-shrink-0 p-4 border-r border-gray-200 dark:border-white/[0.06] bg-card dark:bg-[#070A0F] overflow-y-auto">
          <QuestionSidebar onQuestionSelect={handleQuestionSelect} />
        </div>

        {/* Center - Question Card */}
        <div className="flex-1 p-6 overflow-y-auto bg-gray-50 dark:bg-[#0A0D12]">
          <div className="max-w-3xl mx-auto">
            <QuestionCard onSaveAndNext={handleSaveAndNext} />
          </div>
        </div>

        {/* Right Sidebar - Timer & Overview */}
        <div className="w-72 flex-shrink-0 p-4 border-l border-gray-200 dark:border-white/[0.06] bg-card dark:bg-[#070A0F] overflow-y-auto space-y-4">
          {attemptReady && !showResults && <QuizTimer onTimeUp={handleTimeUp} />}
          <QuizOverview />
        </div>
      </div>

      {/* Mobile/Tablet Layout: Single column (below lg breakpoint) */}
      <div className="lg:hidden flex-1 flex flex-col">
        {/* Top Bar - Timer, Progress, Review & Submit (sticky) */}
        <div className="sticky top-0 z-20 bg-card dark:bg-[#070A0F] border-b border-gray-200 dark:border-white/[0.06] p-3">
          {attemptReady && !showResults && <QuizTimer onTimeUp={handleTimeUp} compact />}
        </div>

        {/* Middle/Main Area - Question Content */}
        <div className="flex-1 p-3 sm:p-4 overflow-y-auto bg-gray-50 dark:bg-[#0A0D12]">
          <QuestionCard onSaveAndNext={handleSaveAndNext} />
        </div>

        {/* Bottom Area - Collapsible Palette & Overview */}
        <div className="border-t border-gray-200 dark:border-white/[0.06] bg-card dark:bg-[#070A0F]">
          {/* Toggle Button */}
          <button
            onClick={() => setShowMobilePalette(!showMobilePalette)}
            className="w-full flex items-center justify-between p-3 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-card/[0.03] transition-colors"
          >
            <span>{language === "ar" ? "لوحة الأسئلة والنظرة العامة" : "Question Palette & Overview"}</span>
            {showMobilePalette ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {/* Collapsible Content */}
          {showMobilePalette && (
            <div className="p-3 pt-0 space-y-4 max-h-[50vh] overflow-y-auto">
              <QuestionSidebar onQuestionSelect={handleQuestionSelect} />
              <QuizOverview />
            </div>
          )}
        </div>
      </div>

      {/* Anti-Cheat Shield */}
      {showShield && (
        <Suspense fallback={null}>
          <AntiCheatShield
            violations={cheatViolations}
            maxViolations={MAX_VIOLATIONS}
            onReturn={handleShieldReturn}
            locked={shieldLocked}
          />
        </Suspense>
      )}

      {/* Results Modal */}
      <ResultsModal
        isOpen={showResults}
        onClose={handleCloseResults}
        score={finalScore}
        totalQuestions={questions.length}
        timeTaken={timeTaken}
        detailedResults={detailedResults}
        displaySettings={quizMeta}
        saveStatus={saveStatus === "saving" ? "idle" : saveStatus}
        onRetrySave={() => void handleRetrySave()}
        isRetryingSave={isRetrying}
        language={language}
      />
    </div>
  );
}

export default function QuizExamPage() {
  return (
    <QuizProvider>
      <QuizExamContent />
    </QuizProvider>
  );
}
