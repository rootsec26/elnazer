import { useState, useEffect, useCallback } from "react";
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
import { Loader2, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";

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

  // Load quiz data
  useEffect(() => {
    const loadQuiz = async () => {
      if (!quizId) {
        setError("No quiz ID provided");
        setLoading(false);
        return;
      }

      try {
        // Fetch quiz metadata - use maybeSingle() to avoid 406 when no rows match RLS
        const { data: quiz, error: quizError } = await supabase
          .from("quizzes")
          .select("id, title, duration_seconds, status")
          .eq("id", quizId)
          .maybeSingle();

        if (quizError) {
          console.error("[QuizExam] Quiz fetch error:", quizError);
          throw new Error(`Failed to load quiz: ${quizError.message}`);
        }

        if (!quiz) {
          throw new Error("Quiz not found or you don't have permission to view it");
        }

        // Allow admins to view draft/inactive quizzes for preview
        if (quiz.status !== "active" && !isAdmin) {
          throw new Error("Quiz is not active");
        }

        setQuizMeta(quiz);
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
          throw new Error(`Failed to load questions: ${questionsError.message}`);
        }

        if (!questionsData || questionsData.length === 0) {
          throw new Error("Quiz has no questions");
        }

        setQuestions(questionsData);

        // Mark first question as visited
        if (questionsData.length > 0) {
          markAsVisited(questionsData[0].id);
        }
      } catch (err: any) {
        console.error("[QuizExam] Load error:", err);
        setError(err.message || "Failed to load quiz");
      } finally {
        setLoading(false);
      }
    };

    loadQuiz();
  }, [quizId]);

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
      const { data: existing } = await supabase
        .from("quiz_attempts")
        .select("id")
        .eq("quiz_id", quizId)
        .eq("user_id", user.id)
        .limit(1);

      const row = existing?.[0];

      const payload = {
        score,
        total_questions: questions.length,
        answers: state.answers,
        started_at: new Date(startTime).toISOString(),
        finished_at: new Date(endTime).toISOString(),
        time_taken_seconds: Math.floor((endTime - startTime) / 1000),
      };

      if (row) {
        await supabase.from("quiz_attempts").update(payload).eq("id", row.id);
      } else {
        const { error: insertError } = await supabase.from("quiz_attempts").insert({
          quiz_id: quizId,
          user_id: user.id,
          ...payload,
        });

        if (insertError?.code === "23505") {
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
    } catch (err) {
      console.log("Quiz attempt save skipped:", err);
    }

    setFinalScore(score);
    setDetailedResults(results);
    setShowResults(true);
  }, [user, quizId, questions, state.answers, startTime]);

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
      navigate("/quizzes");
    }
  }, [navigate]);

  // Close results modal
  const handleCloseResults = useCallback(() => {
    setShowResults(false);
    navigate("/quizzes");
  }, [navigate]);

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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-brand-navy flex flex-col">
      {/* Header */}
      <QuizHeader onReviewSubmit={handleReviewSubmit} onExit={handleExit} />

      {/* Main Content */}
      <div className="flex-1 flex">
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

      {/* Results Modal */}
      <ResultsModal
        isOpen={showResults}
        onClose={handleCloseResults}
        score={finalScore}
        totalQuestions={questions.length}
        timeTaken={timeTaken}
        detailedResults={detailedResults}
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
