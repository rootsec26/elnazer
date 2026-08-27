import { useEffect, useState, useCallback } from "react";
import { CheckCircle, XCircle, RotateCcw, Brain, RefreshCw } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import type { StudentMistake } from "../types/database";

interface MistakeWithQuestion extends StudentMistake {
  question_text: string | null;
  options: string[];
  correct_answer: number;
  explanation: string | null;
}

export function MistakeReviewHub() {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const [mistakes, setMistakes] = useState<MistakeWithQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number | null>>({});
  const [verifiedResults, setVerifiedResults] = useState<Record<string, "correct" | "wrong" | null>>({});
  const [animatingOutIds, setAnimatingOutIds] = useState<Set<string>>(new Set());

  const fetchMistakes = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const { data: mistakesData, error: mistakesError } = await supabase
        .from("student_mistakes")
        .select("*")
        .eq("user_id", user.id)
        .eq("resolved", false);

      if (mistakesError) throw mistakesError;
      if (!mistakesData || mistakesData.length === 0) {
        setMistakes([]);
        return;
      }

      const questionIds = mistakesData.map((m) => m.question_id);
      const { data: questionsData, error: questionsError } = await supabase
        .from("quiz_questions")
        .select("id, question_text, options, correct_option, explanation")
        .in("id", questionIds);

      if (questionsError) throw questionsError;

      const questionMap = new Map(
        (questionsData || []).map((q) => [q.id, q])
      );

      const merged: MistakeWithQuestion[] = mistakesData.map((m) => {
        const q = questionMap.get(m.question_id);
        return {
          ...m,
          question_text: q?.question_text ?? null,
          options: (q?.options as string[]) ?? [],
          correct_answer: q?.correct_option ?? -1,
          explanation: q?.explanation ?? null,
        };
      });

      setMistakes(merged);
    } catch (err) {
      console.error("Failed to fetch mistakes:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchMistakes();
  }, [fetchMistakes]);

  const handleSelectOption = (mistakeId: string, optionIndex: number) => {
    if (verifiedResults[mistakeId] === "correct") return;
    setSelectedAnswers((prev) => ({ ...prev, [mistakeId]: optionIndex }));
    setVerifiedResults((prev) => ({ ...prev, [mistakeId]: null }));
  };

  const handleVerify = async (mistakeId: string) => {
    const mistake = mistakes.find((m) => m.id === mistakeId);
    if (!mistake) return;
    const selected = selectedAnswers[mistakeId];
    if (selected === undefined || selected === null) return;

    if (String(selected) === String(mistake.correct_answer)) {
      setVerifiedResults((prev) => ({ ...prev, [mistakeId]: "correct" }));
      setAnimatingOutIds((prev) => new Set(prev).add(mistakeId));

      setTimeout(async () => {
        setResolvingIds((prev) => new Set(prev).add(mistakeId));
        try {
          await supabase
            .from("student_mistakes")
            .update({ resolved: true })
            .eq("id", mistakeId);
        } catch (err) {
          console.error("Failed to resolve mistake:", err);
        }
        setMistakes((prev) => prev.filter((m) => m.id !== mistakeId));
        setAnimatingOutIds((prev) => {
          const next = new Set(prev);
          next.delete(mistakeId);
          return next;
        });
        setResolvingIds((prev) => {
          const next = new Set(prev);
          next.delete(mistakeId);
          return next;
        });
      }, 600);
    } else {
      setVerifiedResults((prev) => ({ ...prev, [mistakeId]: "wrong" }));
    }
  };

  if (!user) return null;

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 shadow-sm shadow-slate-100 dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          <div className="space-y-2 flex-1">
            <div className="h-5 w-48 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
            <div className="h-4 w-64 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
          </div>
        </div>
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (mistakes.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 shadow-sm shadow-slate-100 dark:shadow-none rounded-2xl p-8 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
          <CheckCircle className="w-8 h-8 text-emerald-500" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
          {language === "ar" ? "رائع! لا توجد أخطاء معلقة." : "Awesome! You have zero pending mistakes."}
        </h3>
        <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          {language === "ar" ? "واصل العمل الممتاز! معرفتك تزداد قوة يوماً بعد يوم." : "Keep up the flawless work! Your knowledge is getting stronger every day."}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 shadow-sm shadow-slate-100 dark:shadow-none rounded-2xl p-6">
      <div className="flex items-center gap-4 mb-6">
        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center shrink-0">
          <Brain className="w-6 h-6 text-amber-500" />
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {language === "ar" ? "مركز مراجعة الأخطاء" : "Mistake Review Hub"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {language === "ar" ? "صحّح أخطاءك السابقة وثبّت معرفتك." : "Clear your previous errors and solidify your knowledge."}
          </p>
        </div>
        <button
          onClick={fetchMistakes}
          className="ml-auto shrink-0 p-2.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
          title={language === "ar" ? "تحديث" : "Refresh"}
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-4">
        {mistakes.map((mistake) => {
          const isAnimatingOut = animatingOutIds.has(mistake.id);
          const result = verifiedResults[mistake.id];
          const selected = selectedAnswers[mistake.id];
          const isResolving = resolvingIds.has(mistake.id);

          return (
            <div
              key={mistake.id}
              className={`rounded-xl border transition-all duration-500 ${
                isAnimatingOut
                  ? "opacity-0 scale-95 translate-y-4 max-h-0 overflow-hidden border-transparent p-0 mb-0"
                  : result === "correct"
                    ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/10"
                    : result === "wrong"
                      ? "border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/10"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50"
              } p-5`}
            >
              <div className="flex items-start gap-3 mb-4">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                  result === "correct"
                    ? "bg-emerald-100 dark:bg-emerald-800 text-emerald-600 dark:text-emerald-300"
                    : result === "wrong"
                      ? "bg-red-100 dark:bg-red-800 text-red-600 dark:text-red-300"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                }`}>
                  {mistakes.indexOf(mistake) + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                    {mistake.question_text || (language === "ar" ? "نص السؤال غير متاح" : "Question text unavailable")}
                  </p>
                  {!mistake.question_text && (
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                      {language === "ar" ? "تعذر تحميل السؤال الأصلي." : "The original question could not be loaded."}
                    </p>
                  )}
                </div>
              </div>

              {mistake.options.length > 0 && (
                <div className="space-y-2 ml-10">
                  {mistake.options.map((option, idx) => {
                    let optionBorder = "border-slate-200 dark:border-slate-600";
                    let optionBg = "bg-white dark:bg-slate-800/50";
                    let optionText = "text-slate-700 dark:text-slate-300";
                    let indicatorBg = "bg-slate-100 dark:bg-slate-700";
                    let indicatorText = "text-slate-500 dark:text-slate-400";

                    if (result === "correct" && idx === mistake.correct_answer) {
                      optionBorder = "border-emerald-400 dark:border-emerald-500";
                      optionBg = "bg-emerald-50 dark:bg-emerald-900/20";
                      optionText = "text-emerald-700 dark:text-emerald-300";
                      indicatorBg = "bg-emerald-500";
                      indicatorText = "text-white";
                    } else if (result === "wrong" && idx === selected) {
                      optionBorder = "border-red-400 dark:border-red-500";
                      optionBg = "bg-red-50 dark:bg-red-900/20";
                      optionText = "text-red-700 dark:text-red-300";
                      indicatorBg = "bg-red-500";
                      indicatorText = "text-white";
                    } else if (result === "wrong" && idx === mistake.correct_answer) {
                      optionBorder = "border-emerald-400 dark:border-emerald-500";
                      optionBg = "bg-emerald-50 dark:bg-emerald-900/20";
                      optionText = "text-emerald-700 dark:text-emerald-300";
                      indicatorBg = "bg-emerald-500";
                      indicatorText = "text-white";
                    } else if (selected === idx) {
                      optionBorder = "border-indigo-400 dark:border-indigo-500";
                      optionBg = "bg-indigo-50 dark:bg-indigo-900/20";
                      optionText = "text-indigo-700 dark:text-indigo-300";
                      indicatorBg = "bg-indigo-500";
                      indicatorText = "text-white";
                    }

                    return (
                      <button
                        key={idx}
                        onClick={() => handleSelectOption(mistake.id, idx)}
                        disabled={result === "correct"}
                        className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left text-sm font-medium transition-all duration-200 ${optionBorder} ${optionBg} ${optionText} ${
                          !result && selected !== idx
                            ? "hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10"
                            : ""
                        } ${result === "correct" ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${indicatorBg} ${indicatorText}`}>
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span className="flex-1">{option}</span>
                        {result === "correct" && idx === mistake.correct_answer && (
                          <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                        {result === "wrong" && idx === selected && (
                          <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                        )}
                        {result === "wrong" && idx === mistake.correct_answer && (
                          <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {mistake.explanation && (result === "correct" || result === "wrong") && (
                <div className="ml-10 mt-3 flex items-start gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/10 border border-blue-200/60 dark:border-blue-800/40">
                  <span className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {mistake.explanation}
                  </span>
                </div>
              )}

              <div className="flex justify-end mt-3 ml-10">
                {!result ? (
                  <button
                    onClick={() => handleVerify(mistake.id)}
                    disabled={selected === undefined || selected === null || isResolving}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-all active:scale-95"
                  >
                    {isResolving ? (
                      <>
                        <RotateCcw className="w-4 h-4 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      "Verify Answer"
                    )}
                  </button>
                ) : result === "wrong" ? (
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Not quite right — review the correct answer above
                    </span>
                    <button
                      onClick={() => {
                        setSelectedAnswers((prev) => ({ ...prev, [mistake.id]: null }));
                        setVerifiedResults((prev) => ({ ...prev, [mistake.id]: null }));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition-all"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Try Again
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
