import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import {
  CheckCircle,
  XCircle,
  Clock,
  Target,
  Star,
  ArrowLeft,
  Loader2,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { QuizImage } from "../components/quiz/QuizImage";

interface QuizAttempt {
  id: string;
  quiz_id: string;
  user_id: string;
  score: number;
  total_questions: number;
  answers: any[];
  started_at: string;
  finished_at: string;
  time_taken_seconds: number;
}

interface QuizMeta {
  id: string;
  title: string;
  description: string | null;
  results_visibility_mode: string | null;
  results_released: boolean | null;
  results_visible_at: string | null;
  show_score_only: boolean | null;
  show_full_answers: boolean | null;
}

interface QuizQuestion {
  id: string;
  question_text: string;
  options: string[];
  correct_option: number;
  explanation: string | null;
  image_url: string | null;
  points: number | null;
}

export default function QuizResultPage() {
  const { language, t, dir } = useLanguage();
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quizMeta, setQuizMeta] = useState<QuizMeta | null>(null);
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [canShowResults, setCanShowResults] = useState(false);
  const [resultsMessage, setResultsMessage] = useState("");
  const [attemptStats, setAttemptStats] = useState<{ bestPercentage: number; attemptsCount: number } | null>(null);

  useEffect(() => {
    if (!quizId || !user) {
      setLoading(false);
      return;
    }

    const fetchResultData = async () => {
      try {
        setLoading(true);
        setError(null);

        // 1. Fetch quiz metadata
        const { data: quiz, error: quizError } = await supabase
          .from("quizzes")
          .select("id, title, description")
          .eq("id", quizId)
          .single();

        if (quizError || !quiz) {
          throw new Error(language === "ar" ? "ملقيناش الاختبار" : "Quiz not found");
        }

        // 2. Fetch display settings
        const { data: displaySettings } = await supabase
          .from("quiz_display_settings")
          .select("results_visibility_mode, results_released, results_visible_at, show_score_only, show_full_answers")
          .eq("quiz_id", quizId)
          .maybeSingle();

        // Merge quiz meta with display settings
        const mergedMeta: QuizMeta = {
          ...quiz,
          results_visibility_mode: displaySettings?.results_visibility_mode || (quiz as any).results_visibility_mode || "immediate",
          results_released: displaySettings?.results_released ?? (quiz as any).results_released ?? false,
          results_visible_at: displaySettings?.results_visible_at || (quiz as any).results_visible_at || null,
          show_score_only: displaySettings?.show_score_only ?? (quiz as any).show_score_only ?? false,
          show_full_answers: displaySettings?.show_full_answers ?? (quiz as any).show_full_answers ?? true,
        };
        setQuizMeta(mergedMeta);

        // 3. Check if results can be shown
        const mode = mergedMeta.results_visibility_mode;
        let resultsAllowed = false;
        let message = "";

        if (!mode || mode === "immediate") {
          resultsAllowed = true;
        } else if (mode === "delayed") {
          if (mergedMeta.results_visible_at) {
            const releaseTime = new Date(mergedMeta.results_visible_at);
            if (new Date() >= releaseTime) {
              resultsAllowed = true;
            } else {
              message = language === "ar"
              ? `هتكون النتائج يوم ${releaseTime.toLocaleDateString("ar-EG", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : `Results will be available on ${releaseTime.toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}`;
            }
          } else {
            message = language === "ar" ? "النتيجة هتظهر قريب. بص تاني بعدين!" : "Results will be available soon. Check back later!";
          }
        } else if (mode === "manual") {
          if (mergedMeta.results_released) {
            resultsAllowed = true;
          } else {
            message = language === "ar" ? "يتم مراجعة النتائج من قبل مدرّسك. تحقق قريب!" : "Results are being reviewed by your instructor. Check back soon!";
          }
        }

        setCanShowResults(resultsAllowed);
        setResultsMessage(message);

        if (!resultsAllowed) {
          setLoading(false);
          return;
        }

        // 4. Fetch ALL of the user's finished attempts for this quiz:
        //    latest attempt is shown; best attempt + count go in the
        //    small summary line under the score.
        const { data: attempts, error: attemptError } = await supabase
          .from("quiz_attempts")
          .select("id, quiz_id, user_id, score, total_questions, total_marks, percentage_score, answers, started_at, finished_at, time_taken_seconds")
          .eq("quiz_id", quizId)
          .eq("user_id", user.id)
          .not("finished_at", "is", null)
          .order("finished_at", { ascending: false });

        if (attemptError) throw attemptError;

        if (!attempts || attempts.length === 0) {
          setError(language === "ar" ? "ملقيناش محاولات لالاختبار ده." : "No attempts found for this quiz.");
          setLoading(false);
          return;
        }

        setAttempt(attempts[0]);

        // Best attempt = highest percentage_score (fallback: score/total).
        const pctOf = (a: any) =>
          typeof a.percentage_score === "number"
            ? a.percentage_score
            : a.total_questions > 0
              ? (a.score / a.total_questions) * 100
              : 0;
        const bestPct = Math.max(...attempts.map(pctOf));
        setAttemptStats({
          bestPercentage: Math.round(bestPct),
          attemptsCount: attempts.length,
        });

        // 5. Fetch questions for detailed breakdown
        const { data: questionsData, error: questionsError } = await supabase
          .from("quiz_questions")
          .select("id, question_text, options, correct_option, explanation, image_url, points")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true });

        if (questionsError) throw questionsError;
        setQuestions(questionsData || []);
      } catch (err: any) {
        console.error("Error fetching result data:", err);
        setError(err.message || (language === "ar" ? "معرفناش نحمّل النتائج" : "Failed to load results"));
      } finally {
        setLoading(false);
      }
    };

    fetchResultData();
  }, [quizId, user]);

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#090d16] flex items-center justify-center p-4">
        <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none p-8 text-center max-w-md w-full">
          <AlertTriangle className="w-12 h-12 text-amber-500 dark:text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{language === "ar" ? "تسجيل الدخول مطلوب" : "Login Required"}</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">{language === "ar" ? "سجّل دخولك عشان تشوف نتائج اختبارك." : "Please log in to view your quiz results."}</p>
          <button
            onClick={() => navigate("/login")}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
          >
            {language === "ar" ? "الانتقال إلى تسجيل الدخول" : "Go to Login"}
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#090d16] flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-blue-600 dark:text-blue-400 animate-spin mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">{language === "ar" ? "بنحمّل النتائج..." : "Loading results..."}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#090d16] flex items-center justify-center p-4">
        <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none p-8 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-100 dark:bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{language === "ar" ? "غلط" : "Error"}</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-6">{error}</p>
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

  // Results not yet available
  if (!canShowResults) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#090d16] flex items-center justify-center p-4">
        <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none p-8 text-center max-w-md w-full">
          <div className="w-20 h-20 bg-amber-100 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock className="w-10 h-10 text-amber-500 dark:text-amber-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            {language === "ar" ? "النتائج مش متاحة بعد" : "Results Not Available Yet"}
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-8 text-lg">
            {resultsMessage}
          </p>
          <button
            onClick={() => navigate("/quizzes")}
            className="px-8 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg dark:shadow-none"
          >
            {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
          </button>
        </div>
      </div>
    );
  }

  if (!attempt || !quizMeta) {
    return null;
  }

  const percentage = attempt.total_questions > 0
    ? Math.round((attempt.score / attempt.total_questions) * 100)
    : 0;
  const passed = percentage >= 70;
  const showScoreOnly = quizMeta.show_score_only === true;
  const showFullAnswers = quizMeta.show_full_answers !== false;

  // Parse answers
  const normalize = (v: unknown): string => {
    if (v === null || v === undefined) return "";
    const s = String(v).trim().toLowerCase();
    if (s === "true" || s === "t" || s === "a") return "0";
    if (s === "false" || s === "f" || s === "b") return "1";
    const n = Number(s);
    if (Number.isFinite(n)) return String(n);
    return s;
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#090d16] py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => navigate("/quizzes")}
          className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
        </button>

        {/* Quiz Title Card */}
        <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none border border-gray-200 dark:border-white/[0.06] p-6 mb-6">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {quizMeta.title}
          </h1>
          {quizMeta.description && (
            <p className="text-gray-600 dark:text-gray-400">{quizMeta.description}</p>
          )}
        </div>

        {/* Score Card */}
        <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none border border-gray-200 dark:border-white/[0.06] p-6 mb-6">
          <div className="flex justify-center mb-6">
            <div
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-full text-lg font-bold ${
                passed
                  ? "bg-green-100 dark:bg-green-500/15 dark:bg-emerald-500/10 text-green-700 dark:text-green-400 dark:text-emerald-400 border border-green-200 dark:border-green-500/30 dark:border-emerald-500/30"
                  : "bg-red-100 dark:bg-red-500/15 dark:bg-red-500/10 text-red-700 dark:text-red-400 dark:text-red-400 border border-red-200 dark:border-red-500/30 dark:border-red-500/30"
              }`}
            >
              {passed ? <CheckCircle className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
              {passed ? (language === "ar" ? "ناجح" : "PASSED") : (language === "ar" ? "راسب" : "FAILED")}
            </div>
          </div>

          {/* Stats Grid */}
          {showScoreOnly || !showFullAnswers ? (
            <div className="flex justify-center">
              <div className="text-center p-6 bg-gray-50 dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
                <Star className="w-8 h-8 text-gold mx-auto mb-3" />
                <div className="text-5xl font-bold text-gray-900 dark:text-white">{percentage}%</div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                  {attempt.score} / {attempt.total_questions} {language === "ar" ? "إجابة صح" : "correct"}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-gray-50 dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
                <Star className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-white">{percentage}%</div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{language === "ar" ? "الدقة" : "Accuracy"}</div>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
                <Target className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  {attempt.score}/{attempt.total_questions}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{language === "ar" ? "الدرجة" : "Score"}</div>
              </div>
              <div className="text-center p-4 bg-gray-50 dark:bg-card/[0.03] rounded-xl border border-gray-200 dark:border-white/[0.06]">
                <Clock className="w-6 h-6 text-gold mx-auto mb-2" />
                <div className="text-3xl font-bold text-gray-900 dark:text-white">
                  {Math.floor(attempt.time_taken_seconds / 60)}:{String(attempt.time_taken_seconds % 60).padStart(2, "0")}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">{language === "ar" ? "الوقت المستغرق" : "Time Taken"}</div>
              </div>
            </div>
          )}

          {/* Best-attempt summary (only meaningful with retakes) */}
          {attemptStats && attemptStats.attemptsCount > 1 && (
            <p className="mt-4 text-center text-xs text-gray-500 dark:text-gray-400">
              {language === "ar"
                ? `أفضل محاولة: ${attemptStats.bestPercentage}% | عدد المحاولات: ${attemptStats.attemptsCount}`
                : `Best attempt: ${attemptStats.bestPercentage}% | Attempts: ${attemptStats.attemptsCount}`}
            </p>
          )}
        </div>

        {/* Answer Review */}
        {!showScoreOnly && showFullAnswers && questions.length > 0 && (
          <div className="bg-card dark:bg-[#0b101b] rounded-2xl shadow-lg dark:shadow-none border border-gray-200 dark:border-white/[0.06] p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{language === "ar" ? "مراجعة الإجابات" : "Answer Review"}</h3>
            <div className="space-y-4">
              {questions.map((question, index) => {
                // Find the user's answer for this question
                const userAnswer = attempt.answers?.find(
                  (a: any) => String(a.question_id) === String(question.id)
                );
                const selectedOption = userAnswer?.selected_option;
                const correctRaw = question.correct_option ?? (question as any).correct_answer;
                const isCorrect = normalize(selectedOption) === normalize(correctRaw);
                const chosenOption = selectedOption !== undefined ? question.options[selectedOption] : (language === "ar" ? "لا إجابة" : "No answer");
                const correctOption = question.options[correctRaw] || (language === "ar" ? "مش معروف" : "Unknown");

                return (
                  <div
                    key={question.id}
                    className={`p-4 rounded-xl border ${
                      isCorrect
                        ? "bg-green-50 dark:bg-green-500/10 dark:bg-emerald-500/10 border-green-200 dark:border-green-500/30 dark:border-emerald-500/30"
                        : "bg-red-50 dark:bg-red-500/10 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 dark:border-red-500/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <span className="text-sm font-semibold text-gray-600 dark:text-gray-400">
                        {language === "ar" ? `س${index + 1}` : `Q${index + 1}`}
                      </span>
                      {isCorrect ? (
                        <span className="text-xs font-bold text-green-600 dark:text-emerald-400">{language === "ar" ? "صح" : "Correct"}</span>
                      ) : (
                        <span className="text-xs font-bold text-red-600 dark:text-red-400">{language === "ar" ? "غلط" : "Incorrect"}</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                      {question.question_text}
                    </p>
                    {question.image_url && (
                      <div className="mb-2">
                        <QuizImage
                          src={question.image_url}
                          alt={language === "ar" ? `رسم توضيحي للسؤال ${index + 1}` : `Question ${index + 1} illustration`}
                          maxHeight="150px"
                        />
                      </div>
                    )}
                    {!isCorrect && (
                      <div className="text-xs space-y-1 mt-2">
                        <div className="text-red-600 dark:text-red-400">
                          {language === "ar" ? `إجابتك: ${chosenOption}` : `Your answer: ${chosenOption}`}
                        </div>
                        <div className="text-green-600 dark:text-emerald-400">
                          {language === "ar" ? `الإجابة الصح: ${correctOption}` : `Correct answer: ${correctOption}`}
                        </div>
                      </div>
                    )}
                    {question.explanation && (
                      <div className="mt-2 text-xs text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-card/[0.03] rounded-lg p-2">
                        <strong>{language === "ar" ? "التفسير:" : "Explanation:"}</strong> {question.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
