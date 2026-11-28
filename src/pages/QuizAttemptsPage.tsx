import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronDown, ChevronUp, Clock } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { quizService } from "../lib/quiz";
import { supabase } from "../lib/supabase";

export default function QuizAttemptsPage() {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canShowResultsFor = (quizMeta: any) => {
    if (!quizMeta) return false;
    const mode = quizMeta.results_visibility_mode;
    if (mode === "immediate") return true;
    if (mode === "delayed" && quizMeta.results_visible_at) {
      return new Date() >= new Date(quizMeta.results_visible_at);
    }
    if (mode === "manual") {
      // Check BOTH sources: quiz_display_settings AND quiz column
      return (
        quizMeta.results_released === true ||
        quizMeta._quizColumn_released === true
      );
    }
    return false;
  };

  useEffect(() => {
    const load = async () => {
      try {
        if (!user) return;
        setLoading(true);
        const data = await quizService.getUserAttempts(user.id);

        // Fetch display settings from quiz_display_settings table for all quizzes
        const quizIds = [...new Set((data || []).map((a: any) => a.quiz_id).filter(Boolean))];
        const quizzesMap: Record<string, any> = {};
        const displaySettingsMap: Record<string, any> = {};

        if (quizIds.length > 0) {
          // Fetch quiz titles + the quiz column's results_released as fallback
          const { data: quizzes } = await supabase
            .from("quizzes")
            .select("id, title, results_visibility_mode, results_released")
            .in("id", quizIds);
          if (quizzes) {
            quizzes.forEach((q: any) => { quizzesMap[q.id] = q; });
          }

          // Fetch display settings from dedicated table
          const { data: settingsRows } = await supabase
            .from("quiz_display_settings")
            .select("quiz_id, show_score_only, show_full_answers, results_released, results_visible_at")
            .in("quiz_id", quizIds);
          if (settingsRows) {
            settingsRows.forEach((s: any) => { displaySettingsMap[s.quiz_id] = s; });
          }
        }

        const enriched = (data || []).map((a: any) => {
          const quizInfo = quizzesMap[a.quiz_id] || {};
          const settingsInfo = displaySettingsMap[a.quiz_id] || {};
          return {
            ...a,
            _quizMeta: {
              ...quizInfo,
              ...settingsInfo,
              // Pass the quiz column's results_released as a fallback
              _quizColumn_released: quizInfo.results_released,
            },
          };
        });
        setAttempts(enriched);
      } catch (error) {
        console.error("Error loading quiz attempts:", error);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [user]);

  const attemptsWithDerived = useMemo(() => {
    return attempts.map((a) => {
      const startedAt = a.started_at ? new Date(a.started_at) : null;
      const finishedAt = a.finished_at ? new Date(a.finished_at) : null;
      return {
        ...a,
        _startedAt: startedAt,
        _finishedAt: finishedAt,
      };
    });
  }, [attempts]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">
            {language === "ar" ? "النتائج السابقة للاختبارات" : "Previous Exam Results"}
          </h1>
          <p className="text-neutral-400 dark:text-muted-foreground mt-1">
            {language === "ar" ? "عرض محاولاتك السابقة بالتفصيل" : "View your previous attempts in detail"}
          </p>
        </div>

        <button
          onClick={() => navigate("/quizzes")}
          className="flex items-center gap-2 px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 dark:text-slate-200 hover:text-white border border-neutral-700 rounded-xl transition-all text-sm font-medium"
        >
          <ChevronLeft className="w-4 h-4" />
          {language === "ar" ? "ارجع لـ الاختبارات" : "Back to Quizzes"}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center p-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
        </div>
      ) : attemptsWithDerived.length === 0 ? (
        <div className="bg-[#18181b] border border-neutral-800 rounded-2xl p-6">
          <div className="text-neutral-400 dark:text-muted-foreground">
            {language === "ar" ? "مفيش محاولات سابقة بعد." : "No previous attempts yet."}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {attemptsWithDerived.map((a) => {
            const isExpanded = expandedId === a.id;
            const title = a.quizzes?.title || (language === "ar" ? "اختبار" : "Quiz");
            const showResults = canShowResultsFor(a._quizMeta);
            return (
              <div
                key={a.id}
                className="bg-[#18181b] border border-neutral-800 rounded-2xl overflow-hidden hover:border-neutral-700 transition-all duration-200"
              >
                <button
                  onClick={() =>
                    setExpandedId((prev) => (prev === a.id ? null : a.id))
                  }
                  className="w-full flex items-center justify-between gap-3 p-4 text-start hover:bg-neutral-800/40 transition-colors"
                >
                  <div>
                    <div className="font-bold text-white">
                      {title}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-muted-foreground mt-1">
                      {a.created_at
                        ? new Date(a.created_at).toLocaleString(language === "ar" ? "ar-EG" : "en-US")
                        : ""}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {showResults ? (
                      <div className="text-sm font-bold text-white">
                        {a.score}/{a.total_questions}
                        {typeof a.time_taken_seconds === "number"
                          ? ` - ${a.time_taken_seconds}${language === "ar" ? " ثانية" : "s"}`
                          : ""}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-500/10 text-amber-400 dark:text-amber-300 text-sm font-medium">
                        <Clock className="w-4 h-4" />
                        {language === "ar" ? "النتائج معلقة" : "Results Pending"}
                      </div>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-neutral-500 dark:text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-neutral-500 dark:text-muted-foreground" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 border-t border-neutral-800">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="p-3 bg-neutral-900/60 rounded-xl border border-neutral-800">
                        <div className="text-xs text-neutral-500 dark:text-muted-foreground">
                          {language === "ar" ? "بدأ في" : "Started at"}
                        </div>
                        <div className="font-semibold text-white">
                          {a._startedAt ? a._startedAt.toLocaleString(language === "ar" ? "ar-EG" : "en-US") : "-"}
                        </div>
                      </div>
                      <div className="p-3 bg-neutral-900/60 rounded-xl border border-neutral-800">
                        <div className="text-xs text-neutral-500 dark:text-muted-foreground">
                          {language === "ar" ? "انتهى في" : "Finished at"}
                        </div>
                        <div className="font-semibold text-white">
                          {a._finishedAt
                            ? a._finishedAt.toLocaleString(language === "ar" ? "ar-EG" : "en-US")
                            : "-"}
                        </div>
                      </div>
                    </div>

                    {showResults && (() => {
                      const showFullAnswers = a._quizMeta?.show_full_answers !== false;
                      const showScoreOnly = a._quizMeta?.show_score_only === true;

                      if (showScoreOnly || !showFullAnswers) {
                        return (
                          <div className="mt-4 p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 text-center">
                            <p className="text-blue-400 dark:text-blue-300 font-medium">
                              {language === "ar" ? `الدرجة: ${a.score}/${a.total_questions}` : `Score: ${a.score}/${a.total_questions}`}
                            </p>
                            <p className="text-xs text-blue-400/70 dark:text-blue-300/70 mt-1">
                              {language === "ar" ? "الإجابات التفصيلية مش متاحة لالاختبار ده." : "Detailed answers are not available for this quiz."}
                            </p>
                          </div>
                        );
                      }

                      return (
                        <div className="mt-4">
                          <div className="text-sm font-bold text-white mb-2">
                            {language === "ar" ? "الإجابات" : "Answers"}
                          </div>
                          <pre className="text-xs bg-neutral-900/60 p-3 rounded-xl overflow-auto border border-neutral-800 text-neutral-300 dark:text-slate-200">
                            {JSON.stringify(a.answers ?? [], null, 2)}
                          </pre>
                        </div>
                      );
                    })()}

                    {!showResults && (
                      <div className="mt-4 p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-center">
                        <Clock className="w-8 h-8 text-amber-500 dark:text-amber-400 mx-auto mb-2" />
                        <p className="text-amber-400 dark:text-amber-300 font-medium">
                          {language === "ar" ? "اتبعت اختبارك بنجاح! حدد المعلم موعداً لإصدار النتائج بعدين." : "Your exam has been submitted successfully! The instructor has scheduled the results to be released at a later time."}
                        </p>
                        {a._quizMeta?.results_visibility_mode === "delayed" && a._quizMeta?.results_visible_at && (
                          <p className="text-sm text-amber-500 dark:text-amber-400 mt-2">
                            {language === "ar" ? "هتكون النتائج يوم" : "Results will be available on"}{" "}
                            {new Date(a._quizMeta.results_visible_at).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", {
                              weekday: "long",
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
