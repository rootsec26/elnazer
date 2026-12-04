import { useQuizContext } from "../../contexts/QuizContext";
import { BarChart3 } from "lucide-react";

export function QuizOverview() {
  const { getOverview } = useQuizContext();
  const overview = getOverview();

  const stats = [
    { label: "Total Questions", value: overview.total, color: "text-gray-800 dark:text-foreground dark:text-white" },
    { label: "Visited", value: overview.visited, color: "text-gold dark:text-gold" },
    { label: "Not Visited", value: overview.notVisited, color: "text-gray-500 dark:text-muted-foreground dark:text-gray-400" },
    { label: "Answered", value: overview.answered, color: "text-green-600 dark:text-green-400 dark:text-emerald-400" },
    { label: "Not Answered", value: overview.notAnswered, color: "text-orange-500 dark:text-orange-400 dark:text-amber-400" },
    { label: "Marked for Review", value: overview.markedForReview, color: "text-purple-600 dark:text-purple-400 dark:text-purple-400" },
  ];

  return (
    <div className="bg-card dark:bg-[#090d16] rounded-xl border border-gray-200 dark:border-border dark:border-white/[0.06] p-4">
      <div className="flex items-center gap-2 mb-4">
        <BarChart3 className="w-4 h-4 text-gold" />
        <h3 className="text-sm font-semibold text-gray-700 dark:text-muted-foreground dark:text-gray-300">Overview</h3>
      </div>

      <div className="space-y-3">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400">{stat.label}</span>
            <span className={`text-sm font-semibold ${stat.color}`}>{stat.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
