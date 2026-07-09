import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { QuizProvider, useQuizContext } from "../contexts/QuizContext";
import { QuizHeader } from "../components/quiz/QuizHeader";
import { QuestionSidebar } from "../components/quiz/QuestionSidebar";
import { QuestionCard } from "../components/quiz/QuestionCard";
import { QuizTimer } from "../components/quiz/QuizTimer";
import { QuizOverview } from "../components/quiz/QuizOverview";
import { ResultsModal } from "../components/quiz/ResultsModal";
import { Loader2, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";

const AntiCheatShield = import.meta.env.DEV ? lazy(() => import("../components/AntiCheatShield")) : () => null;

const MAX_VIOLATIONS = 3;

function QuizExamContent() {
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

  // Load quiz data
  useEffect(() => {
    const loadQuiz = async () => {
      if (!quizId) {
        setError("No quiz ID provided");
        setLoading(false);
        return;
      }

      // Validate UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(quizId)) {
        console.error("[QuizExam] Invalid quiz_id format:", quizId);
        setError("Invalid quiz ID format. Please check the link and try again.");
        setLoading(false);
        return;
      }

      console.log("[QuizExam] Loading quiz with quiz_id:", quizId, "user:", user?.id);

      try {
        // Fetch quiz metadata - use maybeSingle() to avoid 406 when no rows match RLS
        const { data: quiz, error: quizError } = await supabase
          .from("quizzes")
          .select("id, title, duration_seconds, status, max_attempts, results_visibility_mode, results_visible_at, results_released, show_score_only, show_full_answers")
          .eq("id", quizId)
          .maybeSingle();

        if (quizError) {
          console.error("[QuizExam] Quiz fetch error:", quizError);
          
          // Provide specific error messages based on error code
          if (quizError.code === 'PGRST116') {
            throw new Error("Quiz not found. It may have been deleted or you don't have access.");
          } else if (quizError.code === '42501' || quizError.message?.includes('row-level security')) {
            throw new Error("You don't have permission to access this quiz. Please contact your instructor.");
          } else {
            throw new Error(`Failed to load quiz: ${quizError.message}`);
          }
        }

        if (!quiz) {
          throw new Error("Quiz not found or you don't have permission to view it");
        }

        // Allow admins to view draft/inactive quizzes for preview
        if (quiz.status !== "active" && !isAdmin) {
          throw new Error("This quiz is not currently active. Please check back later.");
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
            console.warn("[QuizExam] Could not check attempt limit:", countError);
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
        setQuizDuration(quiz.duration_seconds || 600);

        // Fetch questions
        const { data: questionsData, error: questionsError } = await supabase
          .from("quiz_questions")
          .select("id, question_text, options, correct_option, explanation, image_url, points, order_index")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true });

        if (questionsError) {
          console.error("[QuizExam] Questions fetch error:", questionsError);
          
          // Provide specific error messages based on error code
          if (questionsError.code === '42501' || questionsError.message?.includes('row-level security')) {
            throw new Error("You don't have permission to access quiz questions. Please contact your instructor.");
          } else {
            throw new Error(`Failed to load questions: ${questionsError.message}`);
          }
        }

        if (!questionsData || questionsData.length === 0) {
          throw new Error("This quiz has no questions yet. Please check back later.");
        }

        setQuestions(questionsData);

        // Mark first question as visited
        if (questionsData.length > 0) {
          markAsVisited(questionsData[0].id);
        }

        setIsQuizActive(true);
      } catch (err: any) {
        console.error("[QuizExam] Load error:", err);
        setError(err.message || "Failed to load quiz");
      } finally {
        setLoading(false);
      }
    };

    loadQuiz();
  }, [quizId]);

  // Create quiz_attempts row when quiz activates (for cheat tracking)
  useEffect(() => {
    if (!isQuizActive || !user || !quizId || questions.length === 0) return;
    
    const initAttempt = async () => {
      // Prevent duplicate initialization
      if (isInitializingAttemptRef.current) {
        console.log("[QuizExam] Attempt initialization already in progress, skipping");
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
        
        console.log("[QuizExam] Initializing quiz attempt with quiz_id:", quizId, "user_id:", user.id);
        
        // First, check if an existing in-progress attempt exists
        const { data: existingAttempt, error: fetchError } = await supabase
          .from("quiz_attempts")
          .select("id, cheat_violations")
          .eq("quiz_id", quizId)
          .eq("user_id", user.id)
          .is("finished_at", null)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (fetchError) {
          console.error("[QuizExam] Error checking for existing attempt:", fetchError);
        }
        
        if (existingAttempt) {
          console.log("[QuizExam] Found existing in-progress attempt with id:", existingAttempt.id);
          setAttemptId(existingAttempt.id);
          if (existingAttempt.cheat_violations) {
            setCheatViolations(existingAttempt.cheat_violations);
            cheatViolationsRef.current = existingAttempt.cheat_violations;
          }
          return;
        }
        
        // No existing attempt, create a new one
        console.log("[QuizExam] No existing attempt found, creating new attempt");
        
        const { data, error } = await supabase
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
        
        if (error) {
          console.error("[QuizExam] Failed to create quiz attempt:", error);
          // Handle 409 Conflict (duplicate) by trying to fetch again
          if (error.code === '23505' || error.code === '409') {
            console.log("[QuizExam] Conflict detected, retrying fetch for existing attempt");
            const { data: retryAttempt } = await supabase
              .from("quiz_attempts")
              .select("id")
              .eq("quiz_id", quizId)
              .eq("user_id", user.id)
              .is("finished_at", null)
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();
            
            if (retryAttempt) {
              console.log("[QuizExam] Retrieved existing attempt after conflict:", retryAttempt.id);
              setAttemptId(retryAttempt.id);
            }
          }
        } else if (data) {
          console.log("[QuizExam] Created quiz attempt with id:", data.id);
          setAttemptId(data.id);
        }
      } finally {
        isInitializingAttemptRef.current = false;
      }
    };
    initAttempt();
  }, [isQuizActive, user, quizId, questions.length]);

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

  // Submit quiz - defined BEFORE handleTimeUp and handleReviewSubmit
  const handleSubmitQuiz = useCallback(async () => {
    if (!user || !quizId) return;

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(quizId) || !uuidRegex.test(user.id)) {
      console.error("[QuizExam] Invalid UUID format in submit - quiz_id:", quizId, "user_id:", user.id);
      toast.error("Invalid quiz or user ID format");
      return;
    }

    console.log("[QuizExam] Submitting quiz with quiz_id:", quizId, "user_id:", user.id);

    function calculateScore(qs: typeof questions, ans: Record<string, number>) {
      const normalize = (v: any): string =>
        v === null || v === undefined ? "" : String(v).trim().toLowerCase();

      let score = 0;
      const results = qs.map((q) => {
        const userAns = ans[q.id];
        const isCorrect =
          normalize(userAns) === normalize(q.correct_option) ||
          (Number(userAns) === Number(q.correct_option) &&
            normalize(userAns) !== "" &&
            normalize(q.correct_option) !== "");
        if (isCorrect) score += q.points || 1;
        return {
          questionId: q.id,
          questionText: q.question_text,
          options: q.options,
          userAnswer: userAns,
          correctAnswer: q.correct_option,
          isCorrect,
          points: q.points || 1,
          image_url: (q as any).image_url || null,
        };
      });
      return { score, results };
    }

    const { score, results } = calculateScore(questions, state.answers);

    console.log("[QuizExam] Score:", score, "/", questions.length);
    console.log("[QuizExam] Answers:", state.answers);

    const endTime = Date.now();
    setTimeTaken(Math.floor((endTime - startTime) / 1000));

    try {
      const { data: existing, error: fetchError } = await supabase
        .from("quiz_attempts")
        .select("id")
        .eq("quiz_id", quizId)
        .eq("user_id", user.id)
        .limit(1);

      if (fetchError) {
        console.error("[QuizExam] Error fetching existing attempt:", fetchError);
      }

      const row = existing?.[0];

      const payload = {
        score,
        total_questions: questions.length,
        answers: state.answers,
        started_at: new Date(startTime).toISOString(),
        finished_at: new Date(endTime).toISOString(),
        time_taken_seconds: Math.floor((endTime - startTime) / 1000),
        cheat_violations: cheatViolationsRef.current,
      };

      if (row) {
        console.log("[QuizExam] Updating existing attempt:", row.id);
        const { error: updateError } = await supabase.from("quiz_attempts").update(payload).eq("id", row.id);
        if (updateError) {
          console.error("[QuizExam] Error updating attempt:", updateError);
        }
      } else {
        console.log("[QuizExam] Creating new attempt");
        const { error: insertError } = await supabase.from("quiz_attempts").insert({
          quiz_id: quizId,
          user_id: user.id,
          ...payload,
        });

        if (insertError) {
          console.error("[QuizExam] Error inserting attempt:", insertError);
          if (insertError?.code === "23505") {
            console.log("[QuizExam] Handling duplicate key error");
            const { data: retry } = await supabase
              .from("quiz_attempts")
              .select("id")
              .eq("quiz_id", quizId)
              .eq("user_id", user.id)
              .limit(1);
            if (retry?.[0]) {
              await supabase.from("quiz_attempts").update(payload).eq("id", retry[0].id);
            }
          }
        }
      }
    } catch (err) {
      console.error("[QuizExam] Quiz attempt save error:", err);
    }

    setFinalScore(score);
    setDetailedResults(results);
    setShowResults(true);
    setShowShield(false);
  }, [user, quizId, questions, state.answers, startTime]);

  // Keep ref in sync so visibility handler always calls latest version
  submitQuizRef.current = handleSubmitQuiz;

  // Handle time up - defined AFTER handleSubmitQuiz
  const handleTimeUp = useCallback(() => {
    toast.error("Time's up! Submitting your quiz...");
    handleSubmitQuiz();
  }, [handleSubmitQuiz]);

  // Handle Review and Submit - defined AFTER handleSubmitQuiz
  const handleReviewSubmit = useCallback(() => {
    const confirmed = window.confirm(
      "Are you sure you want to submit the quiz? You won't be able to change your answers."
    );
    if (confirmed) {
      handleSubmitQuiz();
    }
  }, [handleSubmitQuiz]);

  // Handle exit
  const handleExit = useCallback(() => {
    const confirmed = window.confirm(
      "Are you sure you want to exit? Your progress will be lost."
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
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading quiz...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate("/quizzes")}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Quizzes
          </button>
        </div>
      </div>
    );
  }

  if (attemptBlocked) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-amber-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Attempt Limit Reached</h2>
          <p className="text-gray-600 mb-4">
            You have used all <span className="font-bold text-amber-600">{attemptBlocked.maxAttempts}</span> allowed attempt{attemptBlocked.maxAttempts !== 1 ? 's' : ''} for this quiz.
          </p>
          <div className="inline-flex items-center gap-3 px-5 py-2.5 bg-gray-100 rounded-xl mb-6">
            <span className="text-xs text-gray-500 uppercase tracking-wider font-medium">Attempts</span>
            <span className="text-sm font-bold text-gray-700">{attemptBlocked.attemptsUsed}</span>
            <span className="text-gray-400">/</span>
            <span className="text-sm font-bold text-gray-700">{attemptBlocked.maxAttempts}</span>
          </div>
          <p className="text-gray-500 text-sm mb-6">
            Please contact your instructor if you believe this is an error.
          </p>
          <button
            onClick={() => navigate("/quizzes")}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Quizzes
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-brand-navy flex flex-col">
      {/* Header */}
      <QuizHeader onReviewSubmit={handleReviewSubmit} onExit={handleExit} />

      {/* Desktop Layout: 3-column grid (lg screens and up) */}
      <div className="hidden lg:flex flex-1">
        {/* Left Sidebar - Question Palette */}
        <div className="w-64 flex-shrink-0 p-4 border-r border-gray-200 dark:border-white/[0.06] bg-white dark:bg-[#070A0F] overflow-y-auto">
          <QuestionSidebar onQuestionSelect={handleQuestionSelect} />
        </div>

        {/* Center - Question Card */}
        <div className="flex-1 p-6 overflow-y-auto bg-gray-50 dark:bg-[#0A0D12]">
          <div className="max-w-3xl mx-auto">
            <QuestionCard onSaveAndNext={handleSaveAndNext} />
          </div>
        </div>

        {/* Right Sidebar - Timer & Overview */}
        <div className="w-72 flex-shrink-0 p-4 border-l border-gray-200 dark:border-white/[0.06] bg-white dark:bg-[#070A0F] overflow-y-auto space-y-4">
          <QuizTimer onTimeUp={handleTimeUp} />
          <QuizOverview />
        </div>
      </div>

      {/* Mobile/Tablet Layout: Single column (below lg breakpoint) */}
      <div className="lg:hidden flex-1 flex flex-col">
        {/* Top Bar - Timer, Progress, Review & Submit (sticky) */}
        <div className="sticky top-0 z-20 bg-white dark:bg-[#070A0F] border-b border-gray-200 dark:border-white/[0.06] p-3">
          <QuizTimer onTimeUp={handleTimeUp} compact />
        </div>

        {/* Middle/Main Area - Question Content */}
        <div className="flex-1 p-3 sm:p-4 overflow-y-auto bg-gray-50 dark:bg-[#0A0D12]">
          <QuestionCard onSaveAndNext={handleSaveAndNext} />
        </div>

        {/* Bottom Area - Collapsible Palette & Overview */}
        <div className="border-t border-gray-200 dark:border-white/[0.06] bg-white dark:bg-[#070A0F]">
          {/* Toggle Button */}
          <button
            onClick={() => setShowMobilePalette(!showMobilePalette)}
            className="w-full flex items-center justify-between p-3 text-sm font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/[0.03] transition-colors"
          >
            <span>Question Palette & Overview</span>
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
