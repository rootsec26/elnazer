import { useState, useMemo } from "react";
import {
  Newspaper,
  Search,
  ChevronLeft,
  ChevronRight,
  Trash,
  Plus,
  Sparkles,
} from "lucide-react";
import { News } from "../types/database";
import { useAuth } from "../contexts/AuthContext";

interface NewsTabProps {
  news: News[];
  onToggleStatus: (id: string, isActive: boolean) => void;
  onSetShowAddNews: (show: boolean) => void;
  onDeleteNews: (id: string) => void;
}

export function NewsTab({
  news,
  onToggleStatus,
  onSetShowAddNews,
  onDeleteNews,
}: NewsTabProps) {
  const { isAdmin, adminRole } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Filtered news
  const filteredNews = useMemo(() => {
    let filtered = news;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.type.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((item) =>
        statusFilter === "active" ? item.is_active : !item.is_active
      );
    }

    // Sort by date (newest first)
    filtered.sort((a, b) => {
      const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return dateB - dateA;
    });

    return filtered;
  }, [news, searchTerm, statusFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredNews.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentNews = filteredNews.slice(startIndex, endIndex);

  // Reset to first page when filters change
  useMemo(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  if (news.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold text-white">
            News & Announcements
          </h2>
          <button
            onClick={() => onSetShowAddNews(true)}
            className="btn-gold-primary flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg"
          >
            <Plus className="w-4 h-4" />
            Add News
          </button>
        </div>

        <div className="glass-premium rounded-2xl p-12 text-center border-white/[0.06]">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
            <Newspaper className="w-8 h-8 text-gray-600" />
          </div>
          <h3 className="text-lg font-medium text-zinc-300 mb-2">
            No News Yet
          </h3>
          <p className="text-zinc-500">
            No news has been added yet
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
            <Newspaper className="w-4 h-4 text-gold" />
          </div>
          <h2 className="text-lg font-semibold text-white">
            News & Announcements <span className="text-zinc-500 font-normal">({filteredNews.length} of {news.length})</span>
          </h2>
        </div>
        <button
          onClick={() => onSetShowAddNews(true)}
          className="btn-gold-primary flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Add News
        </button>
      </div>

      {/* Search and Filters */}
      <div className="glass-premium rounded-xl p-4 border-white/[0.06]">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by title, content, or type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="gold-input w-full pl-10 pr-4 py-2.5 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="w-full sm:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 w-full px-3 py-2.5 rounded-lg text-sm"
            >
              <option value="all" className="bg-zinc-900 text-zinc-100">All Statuses</option>
              <option value="active" className="bg-zinc-900 text-zinc-100">Active</option>
              <option value="inactive" className="bg-zinc-900 text-zinc-100">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* News List */}
      <div className="space-y-3">
        {currentNews.length === 0 ? (
          <div className="glass-premium rounded-2xl p-12 text-center border-white/[0.06]">
            <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center">
              <Newspaper className="w-8 h-8 text-gray-600" />
            </div>
            <h3 className="text-lg font-medium text-zinc-300 mb-2">
              No Results
            </h3>
            <p className="text-zinc-500">
              No news matches the selected search criteria
            </p>
          </div>
        ) : (
          currentNews.map((item) => (
            <div
              key={item.id}
              className="glass-premium rounded-xl p-5 border-white/[0.06] hover:border-gold/[0.12] transition-all duration-300 group"
            >
              <div className="flex flex-col gap-2 md:flex-row md:justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-base font-semibold text-white">
                      {item.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        item.is_active
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                          : "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                      }`}
                    >
                      <span className={`status-dot ${item.is_active ? 'approved' : 'inactive'}`} />
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-zinc-300 mb-3 text-sm leading-relaxed">
                    {item.content.length > 200
                      ? `${item.content.substring(0, 200)}...`
                      : item.content}
                  </p>
                  <div className="flex gap-2 text-xs text-zinc-500">
                    <span>Type: {item.type}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:gap-2 ml-0 sm:ml-4">
                  <button
                    onClick={() => onToggleStatus(item.id, !item.is_active)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ${
                      item.is_active
                        ? "btn-danger-luxury"
                        : "btn-success-luxury"
                    }`}
                  >
                    {item.is_active ? "Deactivate" : "Activate"}
                  </button>
                  {(adminRole === "admin" || adminRole === "super_admin") && (
                    <button
                      onClick={() => onDeleteNews(item.id)}
                      className="btn-danger-luxury px-3 py-1.5 rounded-lg text-xs font-medium"
                    >
                      <Trash className="w-3.5 h-3.5 inline mr-1" /> Delete
                    </button>
                  )}
                </div>
              </div>
              <div className="divider-gold my-2" />
              <div className="text-xs text-zinc-500">
                Published:{" "}
                {item.created_at
                  ? new Date(item.created_at).toLocaleDateString("en-US")
                  : "Unknown"}
              </div>
            </div>
          ))
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="glass-premium rounded-xl p-4 border-white/[0.06]">
            <div className="flex items-center justify-between">
              <div className="text-sm text-zinc-300">
                Showing {startIndex + 1}-{Math.min(endIndex, filteredNews.length)}{" "}
                of {filteredNews.length} items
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
