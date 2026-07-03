import { useState, useMemo } from "react";
import {
  Eye,
  Trash2,
  Search,
  SortAsc,
  SortDesc,
  ChevronLeft,
  ChevronRight,
  Edit,
  Star,
  BookOpen,
  Sparkles,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { SummaryWithRatings } from "../types/database";
import { useAuth } from "../contexts/AuthContext";

interface SummariesTabProps {
  summaries: SummaryWithRatings[];
  onUpdateStatus: (id: string, status: "approved" | "rejected") => void;
  onDeleteSummary: (id: string) => void;
  onEditSummary?: (summary: SummaryWithRatings) => void;
  onClearAllSummaries: () => void;
}

export function SummariesTab({
  summaries,
  onUpdateStatus,
  onDeleteSummary,
  onEditSummary,
  onClearAllSummaries,
}: SummariesTabProps) {
  const { user, isAdmin } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [sortBy, setSortBy] = useState<"date" | "title" | "subject">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filtered and sorted summaries
  const filteredSummaries = useMemo(() => {
    let filtered = summaries;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (summary) =>
          summary.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          summary.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
          summary.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (summary.contributor_name &&
            summary.contributor_name
              .toLowerCase()
              .includes(searchTerm.toLowerCase()))
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((summary) => summary.status === statusFilter);
    }

    // Sort
    filtered.sort((a, b) => {
      let aValue: any, bValue: any;

      switch (sortBy) {
        case "title":
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
          break;
        case "subject":
          aValue = a.subject.toLowerCase();
          bValue = b.subject.toLowerCase();
          break;
        case "date":
        default:
          aValue = new Date(a.created_at).getTime();
          bValue = new Date(b.created_at).getTime();
          break;
      }

      if (sortOrder === "asc") {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return filtered;
  }, [summaries, searchTerm, statusFilter, sortBy, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(filteredSummaries.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentSummaries = filteredSummaries.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, sortBy, sortOrder]);

  if (summaries.length === 0) {
    return (
      <div className="space-y-4">
        <div className="glass-premium rounded-2xl p-12 text-center border-white/[0.06]">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
            <BookOpen className="w-8 h-8 text-gray-600" />
          </div>
          <h3 className="text-lg font-medium text-gray-300 mb-2">
            No Summaries Found
          </h3>
          <p className="text-gray-500">
            No summaries available in this category
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with title and clear button */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-gold" />
          </div>
          <h2 className="text-lg font-semibold text-white">
            Summaries Management <span className="text-gray-500 font-normal">({filteredSummaries.length} of {summaries.length})</span>
          </h2>
        </div>
        <button
          onClick={onClearAllSummaries}
          className="btn-danger-luxury flex items-center gap-2 px-4 py-2 text-sm rounded-lg"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete All</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="glass-premium rounded-xl p-4 border-white/[0.06]">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by title, content, subject, or contributor name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="gold-input w-full pl-10 pr-4 py-2.5 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="w-full lg:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="gold-select w-full px-3 py-2.5 rounded-lg text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {/* Sort */}
          <div className="w-full lg:w-48">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="gold-select w-full px-3 py-2.5 rounded-lg text-sm"
            >
              <option value="date">Sort by Date</option>
              <option value="title">Sort by Title</option>
              <option value="subject">Sort by Subject</option>
            </select>
          </div>

          {/* Sort Order */}
          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className="flex items-center gap-2 px-3 py-2.5 gold-select rounded-lg text-sm text-gray-400 hover:text-gold transition-all duration-300"
          >
            {sortOrder === "asc" ? (
              <SortAsc className="w-4 h-4" />
            ) : (
              <SortDesc className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Summaries List */}
      <div className="space-y-3">
        {currentSummaries.length === 0 ? (
          <div className="glass-premium rounded-2xl p-12 text-center border-white/[0.06]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
              <Eye className="w-8 h-8 text-gray-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-300 mb-2">
              No Results
            </h3>
            <p className="text-gray-500">
              No summaries match the selected search criteria
            </p>
          </div>
        ) : (
          currentSummaries.map((summary) => {
            const canEdit = user && (isAdmin || summary.user_id === user.id);
            const canDelete = user && (isAdmin || summary.user_id === user.id);

            return (
            <div
              key={summary.id}
              className="glass-premium rounded-xl p-5 border-white/[0.06] hover:border-gold/[0.12] transition-all duration-300 group"
            >
              <div className="flex flex-col gap-2 md:flex-row md:justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-base font-semibold text-white">
                      Summary: {summary.title}
                    </h3>
                    {canEdit && onEditSummary && (
                      <button
                        onClick={() => onEditSummary(summary)}
                        className="text-gray-500 hover:text-gold p-1 rounded transition-colors"
                        title="Edit Summary"
                      >
                        <Edit size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-gray-400 mb-3 text-sm leading-relaxed">
                    {summary.content.length > 200
                      ? `${summary.content.substring(0, 200)}...`
                      : summary.content}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 text-xs text-gray-500">
                    <span>
                      By: {summary.contributor_name || "Unknown User"}
                    </span>
                    <span>Subject: {summary.subject}</span>
                    {summary.avg_rating > 0 && (
                      <span className="flex items-center gap-1 text-gold">
                        <Star className="w-3 h-3 fill-gold" />
                        {summary.avg_rating} ({summary.reviews_count})
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:gap-2 ml-0 sm:ml-4">
                  {isAdmin && (
                    <>
                      <button
                        onClick={() => onUpdateStatus(summary.id, "approved")}
                        className="btn-success-luxury px-3 py-1.5 rounded-lg text-xs font-medium"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                        Approve
                      </button>
                      <button
                        onClick={() => onUpdateStatus(summary.id, "rejected")}
                        className="btn-danger-luxury px-3 py-1.5 rounded-lg text-xs font-medium"
                      >
                        <XCircle className="w-3.5 h-3.5 inline mr-1" />
                        Reject
                      </button>
                    </>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => onDeleteSummary(summary.id)}
                      className="btn-danger-luxury px-3 py-1.5 rounded-lg text-xs font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="divider-gold my-2" />

              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span>
                  Submitted:{" "}
                  {new Date(summary.created_at).toLocaleDateString("en-US")}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-medium ${
                    summary.status === "pending"
                      ? "bg-gold/10 text-gold border border-gold/20"
                      : summary.status === "approved"
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-red-500/10 text-red-400 border border-red-500/20"
                  }`}
                >
                  <span className={`status-dot ${
                    summary.status === "pending"
                      ? "pending"
                      : summary.status === "approved"
                      ? "approved"
                      : "rejected"
                  }`} />
                  {summary.status === "pending"
                    ? "Pending Review"
                    : summary.status === "approved"
                    ? "Approved"
                    : "Rejected"}
                </span>
              </div>
            </div>
            );
          })
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="glass-premium rounded-xl p-4 border-white/[0.06]">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-400">
                Showing {startIndex + 1}-
                {Math.min(endIndex, filteredSummaries.length)} of{" "}
                {filteredSummaries.length} summaries
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(prev - 1, 1))
                  }
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg glass-premium border-white/[0.06] hover:border-gold/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-gray-400 hover:text-gold"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-300 ${
                          currentPage === pageNum
                            ? "bg-gold/20 text-gold border border-gold/30 shadow-[0_0_12px_rgba(226,183,85,0.08)]"
                            : "border border-white/[0.06] text-gray-400 hover:text-gold hover:border-gold/30 hover:bg-gold/5"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                  }
                  disabled={currentPage === totalPages}
                  className="p-2 rounded-lg glass-premium border-white/[0.06] hover:border-gold/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-gray-400 hover:text-gold"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
