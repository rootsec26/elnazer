import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import {
  BrainCircuit,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  BookOpen,
  RefreshCw,
  GraduationCap,
} from "lucide-react";

interface CategoryData {
  name: string;
  total: number;
  correct: number;
  incorrect: number;
  mastery: number;
  color: string;
}

const ACADEMIC_YEARS = [
  { value: "all", label: "All Levels" },
  { value: "1st Secondary", label: "1st Secondary" },
  { value: "2nd Secondary", label: "2nd Secondary" },
  { value: "3rd Secondary", label: "3rd Secondary" },
  { value: "Azhari 1st Secondary", label: "Azhari 1st Secondary" },
  { value: "Azhari 2nd Secondary", label: "Azhari 2nd Secondary" },
  { value: "Azhari 3rd Secondary", label: "Azhari 3rd Secondary" },
  { value: "Baccalaureate 2nd Secondary", label: "Baccalaureate 2nd Secondary" },
  { value: "1st Preparatory", label: "1st Preparatory" },
  { value: "2nd Preparatory", label: "2nd Preparatory" },
  { value: "3rd Preparatory", label: "3rd Preparatory" },
];

const DEFAULT_CATEGORIES = ["Grammar", "Vocabulary", "Reading Comprehension", "Translation", "Listening"];

function getMasteryLevel(mastery: number) {
  if (mastery <= 50) return { bar: "bg-red-500", badge: "bg-red-500/20 text-red-300 border-red-500/30", label: "Critical — urgent review needed" };
  if (mastery <= 75) return { bar: "bg-amber-500", badge: "bg-amber-500/20 text-amber-300 border-amber-500/30", label: "Average — needs extra practice" };
  return { bar: "bg-emerald-500", badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30", label: "Mastered — excellent" };
}

function categoryIcon(name: string) {
  switch (name) {
    case "Grammar":
      return "📚";
    case "Vocabulary":
      return "📖";
    case "Reading Comprehension":
      return "📄";
    case "Translation":
      return "🌐";
    case "Listening":
      return "🎧";
    default:
      return "📌";
  }
}

function buildCategoryMap(details: any[]): Map<string, { total: number; correct: number; color: string }> {
  const map = new Map<string, { total: number; correct: number; color: string }>();
  for (const d of details) {
    const cat = d.category as any;
    const name = cat?.name || "Uncategorized";
    if (!map.has(name)) {
      map.set(name, { total: 0, correct: 0, color: cat?.color_code || "#6B7280" });
    }
    const entry = map.get(name)!;
    entry.total++;
    if (d.is_correct) entry.correct++;
  }
  return map;
}

function toCategoryArray(map: Map<string, { total: number; correct: number; color: string }>): CategoryData[] {
  const result = Array.from(map.entries()).map(([name, d]) => ({
    name,
    total: d.total,
    correct: d.correct,
    incorrect: d.total - d.correct,
    mastery: d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0,
    color: d.color,
  }));
  result.sort((a, b) => a.mastery - b.mastery);
  return result;
}

export function AnalyticsHub() {
  const [selectedYear, setSelectedYear] = useState("all");
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalAttempts, setTotalAttempts] = useState(0);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const attemptIds = await getAttemptIds(selectedYear);
      setTotalAttempts(attemptIds.length);

      if (attemptIds.length === 0) {
        setCategories([]);
        return;
      }

      let aggregated = false;

      const { data: details } = await supabase
        .from("quiz_attempt_details")
        .select("is_correct, category:question_categories(name, color_code)")
        .in("attempt_id", attemptIds);

      if (details && details.length > 0) {
        const map = buildCategoryMap(details);
        setCategories(toCategoryArray(map));
        aggregated = true;
      }

      if (!aggregated) {
        await attemptFallbackAggregation(attemptIds);
      }
    } catch {
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, [selectedYear]);

  const attemptFallbackAggregation = async (attemptIds: string[]) => {
    try {
      const { data: attempts } = await supabase
        .from("quiz_attempts")
        .select("answers")
        .in("id", attemptIds);

      if (!attempts || attempts.length === 0) {
        setCategories([]);
        return;
      }

      const questionIds = new Set<string>();
      for (const a of attempts) {
        const answers = Array.isArray(a.answers) ? a.answers : [];
        for (const ans of answers) {
          if (ans.question_id) questionIds.add(ans.question_id);
        }
      }

      if (questionIds.size === 0) {
        setCategories([]);
        return;
      }

      const { data: mappings } = await supabase
        .from("question_category_mappings")
        .select("question_id, category_id")
        .in("question_id", Array.from(questionIds));

      if (!mappings || mappings.length === 0) {
        setCategories([]);
        return;
      }

      const catIds = [...new Set(mappings.map((m: any) => m.category_id))];
      const { data: cats } = await supabase
        .from("question_categories")
        .select("id, name, color_code")
        .in("id", catIds);

      if (!cats || cats.length === 0) {
        setCategories([]);
        return;
      }

      const catLookup = new Map(cats.map((c: any) => [c.id, c]));
      const qToCat = new Map(mappings.map((m: any) => [m.question_id, m.category_id]));

      const agg = new Map<string, { total: number; correct: number; color: string }>();
      for (const a of attempts) {
        const answers = Array.isArray(a.answers) ? a.answers : [];
        for (const ans of answers) {
          if (!ans.question_id) continue;
          const cid = qToCat.get(ans.question_id);
          if (!cid) continue;
          const cat = catLookup.get(cid) as any;
          if (!cat) continue;
          if (!agg.has(cat.name)) {
            agg.set(cat.name, { total: 0, correct: 0, color: cat.color_code || "#6B7280" });
          }
          const entry = agg.get(cat.name)!;
          entry.total++;
          if (ans.isCorrect) entry.correct++;
        }
      }

      if (agg.size === 0) {
        setCategories([]);
        return;
      }

      setCategories(toCategoryArray(agg));
    } catch {
      setCategories([]);
    }
  };

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const weakest = categories.length > 0 ? categories[0] : null;
  const strongest = categories.length > 0 ? categories[categories.length - 1] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BrainCircuit className="w-6 h-6 text-gold" />
            Diagnostic Report
          </h2>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Analysis, Weaknesses & Mastery — AI Weakness & Mastery Heatmap
          </p>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-300 bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-lg hover:bg-white/10 dark:hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Year Filter */}
      <div className="flex items-center gap-3">
        <GraduationCap className="w-5 h-5 text-gray-500 dark:text-gray-400" />
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="gold-select text-sm px-4 py-2.5 rounded-lg min-w-[180px]"
        >
          {ACADEMIC_YEARS.map((y) => (
            <option key={y.value} value={y.value}>
              {y.label}
            </option>
          ))}
        </select>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-2 border-gold/30 border-t-gold" />
        </div>
      ) : categories.length === 0 ? (
        /* Empty state */
        <div className="text-center py-20 text-gray-500 dark:text-gray-400">
          <BarChart3 className="w-16 h-16 mx-auto mb-4 text-gray-600 dark:text-gray-400" />
          <p className="text-lg font-medium text-gray-400 dark:text-gray-500">
            Not enough exam data available to generate the report currently
          </p>
          <p className="text-sm mt-2 text-gray-600 dark:text-gray-400">
            {selectedYear !== "all"
              ? "Try selecting a different academic level or verify that quiz attempts exist"
              : "Make sure quiz attempts exist with categorizable data"}
          </p>
        </div>
      ) : (
        <>
          {/* Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Critical Weakness */}
            <div className="glass-premium rounded-xl p-5 border-red-500/30 shadow-[0_0_20px_rgba(239,68,68,0.08)]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/20">
                  <AlertTriangle className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Critical Weakness
                  </p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {weakest ? `${weakest.name} (${weakest.mastery}%)` : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Strongest Topic */}
            <div className="glass-premium rounded-xl p-5 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.08)]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Strongest Topic
                  </p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {strongest ? `${strongest.name} (${strongest.mastery}%)` : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Total Audited */}
            <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <BookOpen className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    Total Submissions Audited
                  </p>
                  <p className="text-2xl font-bold text-white mt-0.5">
                    {totalAttempts.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Mastery Heatmap Grid */}
          <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
            <h3 className="text-sm font-semibold text-gray-300 mb-5 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-gold" />
              Mastery Heatmap
            </h3>
            <div className="space-y-4">
              {categories.map((cat) => {
                const level = getMasteryLevel(cat.mastery);
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg">{categoryIcon(cat.name)}</span>
                        <span className="text-sm font-medium text-gray-200 truncate">
                          {cat.name}
                        </span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${level.badge}`}>
                          {level.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 shrink-0">
                        <span>
                          {cat.correct}/{cat.total} correct
                        </span>
                        <span className={`font-bold tabular-nums ${cat.mastery <= 50 ? "text-red-400" : cat.mastery <= 75 ? "text-amber-400" : "text-emerald-400"}`}>
                          {cat.mastery}%
                        </span>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div className="relative h-3 bg-white/5 dark:bg-white/[0.06] rounded-full overflow-hidden">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-all duration-700 ease-out ${level.bar}`}
                        style={{ width: `${cat.mastery}%` }}
                      />
                      {/* Subtle shimmer */}
                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-pulse rounded-full" />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary Stats Footer */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
            <div className="glass-premium rounded-lg p-3 border-white/[0.06]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Total Questions</p>
              <p className="text-lg font-bold text-white">
                {categories.reduce((s, c) => s + c.total, 0).toLocaleString()}
              </p>
            </div>
            <div className="glass-premium rounded-lg p-3 border-white/[0.06]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Correct Answers</p>
              <p className="text-lg font-bold text-emerald-400">
                {categories.reduce((s, c) => s + c.correct, 0).toLocaleString()}
              </p>
            </div>
            <div className="glass-premium rounded-lg p-3 border-white/[0.06]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Incorrect Answers</p>
              <p className="text-lg font-bold text-red-400">
                {categories.reduce((s, c) => s + c.incorrect, 0).toLocaleString()}
              </p>
            </div>
            <div className="glass-premium rounded-lg p-3 border-white/[0.06]">
              <p className="text-xs text-gray-500 dark:text-gray-400">Categories</p>
              <p className="text-lg font-bold text-gold">{categories.length}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

async function getAttemptIds(year: string): Promise<string[]> {
  if (year === "all") {
    const { data } = await supabase.from("quiz_attempts").select("id");
    return data?.map((a: any) => a.id) || [];
  }

  const { data: quizzes } = await supabase
    .from("quizzes")
    .select("id")
    .eq("year", year);

  const qIds = quizzes?.map((q: any) => q.id) || [];
  if (qIds.length === 0) return [];

  const { data: attempts } = await supabase
    .from("quiz_attempts")
    .select("id")
    .in("quiz_id", qIds);

  return attempts?.map((a: any) => a.id) || [];
}
