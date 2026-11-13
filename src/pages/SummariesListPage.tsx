import { useEffect, useState, useMemo } from "react";
import { FileText, Calendar, User, Search, Filter, BookOpen } from "lucide-react";
import { useSummaries } from "../hooks/useSummaries";
import { useAuth } from "../contexts/AuthContext";
import { useAnalytics } from "../hooks/useAnalytics";
import { SummaryWithRatings } from "../types/database";
import { ACADEMIC_LEVELS } from "../constants/academic";
import { useLanguage } from "../contexts/LanguageContext";
import { formatDate } from "../lib/formatDate";

interface SummariesListPageProps {
  onNavigate: (page: string, id?: string) => void;
}

function SummariesListPage({ onNavigate }: SummariesListPageProps) {
  const { language, t, dir } = useLanguage();
  const { user } = useAuth();
  const summariesHook = useSummaries();
  const { trackSummaryClick } = useAnalytics();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");

  const approvedSummaries = useMemo(() => {
    let filtered = summariesHook.summaries.filter(
      (s) => s.status === "approved"
    );

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (s) =>
          s.title.toLowerCase().includes(term) ||
          s.subject.toLowerCase().includes(term) ||
          s.content.toLowerCase().includes(term) ||
          (s.contributor_name && s.contributor_name.toLowerCase().includes(term))
      );
    }

    // Academic level filter
    if (selectedLevel) {
      filtered = filtered.filter((s) => s.year === selectedLevel);
    }

    // Subject filter
    if (selectedSubject) {
      filtered = filtered.filter((s) => s.subject === selectedSubject);
    }

    return filtered.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [summariesHook.summaries, searchTerm, selectedLevel, selectedSubject]);

  const availableSubjects = useMemo(() => {
    const subjects = new Set(
      summariesHook.summaries
        .filter((s) => s.status === "approved")
        .map((s) => s.subject)
    );
    return Array.from(subjects).sort();
  }, [summariesHook.summaries]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-foreground dark:text-white mb-4 tracking-tight">
          {t("summaries.title")}
        </h1>
        <p className="text-slate-600 dark:text-muted-foreground dark:text-slate-400 text-lg">
          {t("summaries.subtitle")}
        </p>
      </div>

      {/* Search & Filters */}
      <div className="modern-card p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-muted-foreground w-5 h-5" />
              <input
                type="text"
                placeholder={t("summaries.searchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-white/15 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-foreground dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-500 transition-colors"
              />
            </div>
          </div>

          {/* Academic Level Filter */}
          <div className="w-full lg:w-52">
            <select
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 dark:border-white/15 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-foreground dark:text-zinc-100 transition-colors"
            >
              <option value="">
                  {t("summaries.allLevels")}
                </option>
              {ACADEMIC_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div className="w-full lg:w-56">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 dark:border-white/15 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-card dark:bg-zinc-900 text-gray-900 dark:text-foreground dark:text-zinc-100 transition-colors"
            >
              <option value="">
                  {t("summaries.allSubjects")}
                </option>
              {availableSubjects.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active filters indicator */}
        {(searchTerm || selectedLevel || selectedSubject) && (
          <div className="mt-4 flex items-center gap-2 flex-wrap">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {t("summaries.activeFilters")}
            </span>
            {searchTerm && (
              <span className="px-2 py-1 bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 dark:text-blue-300 rounded-full text-xs font-medium">
                {t("summaries.searchFilterLabel").replace("{n}", searchTerm)}
              </span>
            )}
            {selectedLevel && (
              <span className="px-2 py-1 bg-green-100 dark:bg-green-500/15 dark:bg-green-900/30 text-green-700 dark:text-green-400 dark:text-green-300 rounded-full text-xs font-medium">
                {selectedLevel}
              </span>
            )}
            {selectedSubject && (
              <span className="px-2 py-1 bg-purple-100 dark:bg-purple-500/15 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 dark:text-purple-300 rounded-full text-xs font-medium">
                {selectedSubject}
              </span>
            )}
            <button
              onClick={() => {
                setSearchTerm("");
                setSelectedLevel("");
                setSelectedSubject("");
              }}
              className="text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-400 dark:hover:text-red-400 font-medium ml-1"
            >
              {t("summaries.clearAll")}
            </button>
          </div>
        )}
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between px-1">
        <p className="text-sm text-muted-foreground dark:text-slate-400">
          {approvedSummaries.length === 1
            ? t("summaries.resultsCountOne")
            : t("summaries.resultsCount").replace(
                "{n}",
                String(approvedSummaries.length)
              )}
        </p>
      </div>

      {/* Summaries Grid */}
      {summariesHook.loading ? (
        <div className="modern-card p-12 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-muted-foreground dark:text-slate-400">
            {t("summaries.loading")}
          </p>
        </div>
      ) : approvedSummaries.length === 0 ? (
        <div className="modern-card p-12 text-center">
          <BookOpen className="w-20 h-20 text-slate-200 dark:text-slate-200 dark:text-slate-800 mx-auto mb-6" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-2">
            {t("summaries.noSummaries")}
          </h2>
          <p className="text-muted-foreground dark:text-slate-400">
            {summariesHook.summaries.length === 0
              ? t("summaries.emptyAll")
              : t("summaries.emptyFiltered")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {approvedSummaries.map((summary) => (
            <SummaryListItem
              key={summary.id}
              summary={summary}
              onNavigate={onNavigate}
              trackSummaryClick={trackSummaryClick}
              isAuthenticated={!!user}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryListItem({
  summary,
  onNavigate,
  trackSummaryClick,
  isAuthenticated,
}: {
  summary: SummaryWithRatings;
  onNavigate: (page: string, id?: string) => void;
  trackSummaryClick: (id: string, context: string) => void;
  isAuthenticated: boolean;
}) {
  const { language, t, dir } = useLanguage();
  const handleClick = () => {
    if (!isAuthenticated) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    trackSummaryClick(summary.id, "all_summaries_page");
    onNavigate("summary", summary.id);
  };

  return (
    <div
      className="modern-card p-6 cursor-pointer group hover:border-brand-blue/50 hover:shadow-lg transition-all duration-300 flex flex-col"
      onClick={handleClick}
    >
      {/* Subject badge */}
      <div className="mb-3">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 dark:border-blue-800">
          {summary.subject}
        </span>
      </div>

      {/* Title */}
      <h2 className="text-lg font-bold text-slate-900 dark:text-foreground dark:text-white group-hover:text-brand-blue transition-colors line-clamp-2 mb-3">
        {summary.title}
      </h2>

      {/* Meta info */}
      <div className="space-y-2 mb-4 flex-1">
        <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-slate-400">
          <Calendar className="w-4 h-4 text-brand-gold flex-shrink-0" />
          <span className="truncate">{summary.year}</span>
        </div>
        {summary.contributor_name && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-slate-400">
            <User className="w-4 h-4 text-brand-blue flex-shrink-0" />
            <span className="truncate">{summary.contributor_name}</span>
          </div>
        )}
      </div>

      {/* Content preview */}
      <div className="pt-3 border-t border-slate-100 dark:border-border dark:border-slate-800">
        <p className="text-sm text-slate-600 dark:text-muted-foreground dark:text-slate-400 line-clamp-2 leading-relaxed">
          {summary.content}
        </p>
      </div>

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-slate-400 dark:text-muted-foreground">
          {formatDate(summary.created_at, language)}
        </span>
        <span className="text-brand-blue text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
          {t("summaries.readMore")}
        </span>
      </div>
    </div>
  );
}

export default SummariesListPage;
