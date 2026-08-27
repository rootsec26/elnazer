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
import { useLanguage } from "../contexts/LanguageContext";
import { formatDate } from "../lib/formatDate";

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
  const { language } = useLanguage();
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
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Newspaper className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">
              News & Announcements
            </h2>
          </div>
          <button
            onClick={() => onSetShowAddNews(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-purple-100 transition-all"
          >
            <Plus className="w-4 h-4" />
            Add News
          </button>
        </div>

        <div className="bg-slate-50/40 border border-slate-100 rounded-2xl p-12 text-center">
          <div className="bg-purple-50 text-purple-600 p-6 rounded-full inline-block mb-4 shadow-sm">
            <Newspaper className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">
            No News Yet
          </h3>
          <p className="text-sm text-slate-400 mt-1">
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
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Newspaper className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">
            News & Announcements <span className="text-purple-600 font-semibold">({filteredNews.length} of {news.length})</span>
          </h2>
        </div>
        <button
          onClick={() => onSetShowAddNews(true)}
          className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-purple-100 transition-all"
        >
          <Plus className="w-4 h-4" />
          Add News
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by title, content, or type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="w-full sm:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* News List */}
      <div className="space-y-3">
        {currentNews.length === 0 ? (
          <div className="bg-slate-50/40 border border-slate-100 rounded-2xl p-12 text-center">
            <div className="bg-purple-50 text-purple-600 p-6 rounded-full inline-block mb-4 shadow-sm">
              <Newspaper className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 mb-2">
              No Results
            </h3>
            <p className="text-sm text-slate-400">
              No news matches the selected search criteria
            </p>
          </div>
        ) : (
          currentNews.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm hover:shadow-md hover:border-purple-200 transition-all duration-200 group"
            >
              <div className="flex flex-col gap-2 md:flex-row md:justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-base font-semibold text-slate-800">
                      {item.title}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                        item.is_active
                          ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      <span className={`status-dot ${item.is_active ? 'approved' : 'inactive'}`} />
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-slate-500 mb-3 text-sm leading-relaxed">
                    {item.content.length > 200
                      ? `${item.content.substring(0, 200)}...`
                      : item.content}
                  </p>
                  <div className="flex gap-2 text-xs text-slate-400">
                    <span>Type: {item.type}</span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:gap-2 ml-0 sm:ml-4">
                  <button
                    onClick={() => onToggleStatus(item.id, !item.is_active)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                      item.is_active
                        ? "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
                        : "bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100"
                    }`}
                  >
                    {item.is_active ? "Deactivate" : "Activate"}
                  </button>
                  {(adminRole === "admin" || adminRole === "super_admin") && (
                    <button
                      onClick={() => onDeleteNews(item.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <Trash className="w-3.5 h-3.5 inline mr-1" /> Delete
                    </button>
                  )}
                </div>
              </div>
              <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent my-2" />
              <div className="text-xs text-slate-400">
                Published:{" "}
                {item.created_at
                  ? formatDate(item.created_at, language)
                  : "Unknown"}
              </div>
            </div>
          ))
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-500">
                Showing {startIndex + 1}-{Math.min(endIndex, filteredNews.length)}{" "}
                of {filteredNews.length} items
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(prev - 1, 1))
                  }
                  disabled={currentPage === 1}
                  className="p-2 rounded-lg border border-slate-200 hover:border-purple-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 text-slate-400 hover:text-purple-600 hover:bg-purple-50"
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
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                          currentPage === pageNum
                            ? "bg-purple-600 text-white border border-purple-600 shadow-sm"
                            : "border border-slate-200 text-slate-500 hover:text-purple-600 hover:border-purple-300 hover:bg-purple-50"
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
                  className="p-2 rounded-lg border border-slate-200 hover:border-purple-300 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-200 text-slate-400 hover:text-purple-600 hover:bg-purple-50"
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
