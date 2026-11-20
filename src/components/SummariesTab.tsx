import { useState, useMemo } from "react";
import {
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
  Plus,
  X,
} from "lucide-react";
import { SummaryWithRatings } from "../types/database";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { formatDate } from "../lib/formatDate";
import { supabase } from "../lib/supabase";
import { DEPARTMENTS } from "../constants/academic";
import { getSystemLabels, getSystemDef } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import toast from "react-hot-toast";

interface SummariesTabProps {
  summaries: SummaryWithRatings[];
  onUpdateStatus: (id: string, status: "approved" | "rejected") => void;
  onDeleteSummary: (id: string) => void;
  onEditSummary?: (summary: SummaryWithRatings) => void;
  onClearAllSummaries: () => void;
  onSummaryAdded?: () => void;
}

export function SummariesTab({
  summaries,
  onUpdateStatus,
  onDeleteSummary,
  onEditSummary,
  onClearAllSummaries,
  onSummaryAdded,
}: SummariesTabProps) {
  const { user, isAdmin } = useAuth();
  const { language } = useLanguage();
  const { systems, levelOptions } = useAcademicSystems();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [sortBy, setSortBy] = useState<"date" | "title" | "subject">("date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFormData, setAddFormData] = useState({
    title: "",
    subject: "",
    year: "",
    department: "",
    content: "",
    system: "general",
  });
  const [addPdfFile, setAddPdfFile] = useState<File | null>(null);
  const [addLoading, setAddLoading] = useState(false);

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

  const handleAddSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setAddLoading(true);
    try {
      let pdfUrl: string | null = null;

      if (addPdfFile) {
        const originalName = addPdfFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const timestamp = Date.now();
        const filePath = `summaries/${timestamp}_${originalName}`;

        const { error: uploadError } = await supabase.storage
          .from("summaries-pdfs")
          .upload(filePath, addPdfFile);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("summaries-pdfs").getPublicUrl(filePath);

        pdfUrl = publicUrl;
      }

      // Dynamic stages: the stage slug IS the academic level.
      const isDynamicStage = !!getSystemDef(addFormData.system)?.isDynamic;
      const { error } = await supabase.from("summaries").insert([{
        title: addFormData.title.trim(),
        subject: addFormData.subject.trim(),
        year: isDynamicStage ? addFormData.system : addFormData.year,
        department: addFormData.department,
        content: addFormData.content.trim(),
        system: addFormData.system,
        pdf_url: pdfUrl,
        contributor_name: user.user_metadata?.full_name || user.email || "Admin",
        status: "approved",
        user_id: user.id,
      }]);

      if (error) throw error;

      toast.success(language === "ar" ? "تم إضافة الملخص بنجاح" : "Summary added successfully");
      setShowAddModal(false);
      setAddFormData({
        title: "",
        subject: "",
        year: "",
        department: "",
        content: "",
        system: "general",
      });
      setAddPdfFile(null);
      onSummaryAdded?.();
    } catch (err: any) {
      console.error("Error adding summary:", err);
      toast.error(err?.message || (language === "ar" ? "فشل إضافة الملخص" : "Failed to add summary"));
    } finally {
      setAddLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header with title and clear button */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            Summaries Management <span className="text-blue-600 font-semibold">({filteredSummaries.length} of {summaries.length})</span>
          </h2>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 bg-blue-50 dark:bg-blue-500/10 text-blue-600 border border-blue-200 dark:border-blue-400/30 hover:bg-blue-100 dark:hover:bg-blue-500/15 px-4 py-2 text-sm font-medium rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{language === "ar" ? "إضافة ملخص جديد" : "Add New Summary"}</span>
          </button>
          <button
            onClick={onClearAllSummaries}
            className="flex items-center gap-2 bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 px-4 py-2 text-sm font-medium rounded-xl transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete All</span>
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-[#0B1530] rounded-2xl p-4 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 dark:text-slate-500 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by title, content, subject, or contributor name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="w-full lg:w-48">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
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
              className="appearance-none w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 transition cursor-pointer"
            >
              <option value="date">Sort by Date</option>
              <option value="title">Sort by Title</option>
              <option value="subject">Sort by Subject</option>
            </select>
          </div>

          {/* Sort Order */}
          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:border-blue-300 dark:hover:border-blue-400/40 hover:bg-blue-50 dark:hover:bg-blue-500/10 transition-all duration-200"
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
          <div className="bg-slate-50/40 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10 rounded-2xl p-12 text-center">
            <div className="bg-blue-50 dark:bg-blue-500/10 text-blue-600 p-6 rounded-full inline-block mb-4 shadow-sm dark:shadow-none">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
              {summaries.length === 0
                ? language === "ar"
                  ? "لا توجد ملخصات بعد"
                  : "No Summaries Yet"
                : language === "ar"
                ? "لا توجد نتائج"
                : "No Results"}
            </h3>
            <p className="text-sm text-slate-400 dark:text-slate-500 mb-4">
              {summaries.length === 0
                ? language === "ar"
                  ? "ابدأ بإضافة أول ملخص من هنا"
                  : "Start by adding your first summary here"
                : language === "ar"
                ? "لا توجد ملخصات تطابق معايير البحث المحددة"
                : "No summaries match the selected search criteria"}
            </p>
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700 px-5 py-2.5 text-sm font-medium rounded-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{language === "ar" ? "إضافة ملخص جديد" : "Add New Summary"}</span>
            </button>
          </div>
        ) : (
          currentSummaries.map((summary) => {
            const canEdit = user && (isAdmin || summary.user_id === user.id);
            const canDelete = user && (isAdmin || summary.user_id === user.id);

            return (
            <div
              key={summary.id}
              className="bg-white dark:bg-[#0B1530] rounded-2xl p-5 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none hover:shadow-md dark:hover:shadow-none hover:border-blue-200 dark:hover:border-blue-400/30 transition-all duration-200 group"
            >
              <div className="flex flex-col gap-2 md:flex-row md:justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                      Summary: {summary.title}
                    </h3>
                    {canEdit && onEditSummary && (
                      <button
                        onClick={() => onEditSummary(summary)}
                        className="text-slate-400 dark:text-slate-500 hover:text-blue-600 p-1 rounded transition-colors"
                        title="Edit Summary"
                      >
                        <Edit size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mb-3 text-sm leading-relaxed">
                    {summary.content.length > 200
                      ? `${summary.content.substring(0, 200)}...`
                      : summary.content}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 sm:gap-4 text-xs text-slate-400 dark:text-slate-500">
                    <span>
                      By: {summary.contributor_name || "Unknown User"}
                    </span>
                    <span>Subject: {summary.subject}</span>
                    {summary.avg_rating > 0 && (
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-300">
                        <Star className="w-3 h-3 fill-amber-400" />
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
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                        Approve
                      </button>
                      <button
                        onClick={() => onUpdateStatus(summary.id, "rejected")}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5 inline mr-1" />
                        Reject
                      </button>
                    </>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => onDeleteSummary(summary.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent my-2" />

              <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Submitted:{" "}
                  {formatDate(summary.created_at, language)}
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
              <div className="text-sm text-gray-400 dark:text-gray-500">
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
                  className="p-2 rounded-lg glass-premium border-white/[0.06] hover:border-gold/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-gray-400 dark:text-gray-500 hover:text-gold"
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
                  className="p-2 rounded-lg glass-premium border-white/[0.06] hover:border-gold/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300 text-gray-400 dark:text-gray-500 hover:text-gold"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Summary Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">
                {language === "ar" ? "إضافة ملخص جديد" : "Add New Summary"}
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSummary} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300">
                  {language === "ar" ? "عنوان الملخص" : "Summary Title"} *
                </label>
                <input
                  type="text"
                  value={addFormData.title}
                  onChange={(e) => setAddFormData({ ...addFormData, title: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                  placeholder={language === "ar" ? "مثال: ملخص الفصل الأول" : "e.g., Chapter 1 Summary"}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300">
                  {language === "ar" ? "اسم المادة" : "Subject Name"} *
                </label>
                <input
                  type="text"
                  value={addFormData.subject}
                  onChange={(e) => setAddFormData({ ...addFormData, subject: e.target.value })}
                  required
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                  placeholder={language === "ar" ? "مثال: الرياضيات" : "e.g., Mathematics"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1 text-zinc-300">
                    {language === "ar" ? "القسم" : "Department"} *
                  </label>
                  <select
                    value={addFormData.department}
                    onChange={(e) => setAddFormData({ ...addFormData, department: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                  >
                    <option value="">{language === "ar" ? "اختر القسم" : "Select Department"}</option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1 text-zinc-300">
                    {language === "ar" ? "المستوى الأكاديمي" : "Academic Level"} *
                  </label>
                  <select
                    value={addFormData.year}
                    onChange={(e) => setAddFormData({ ...addFormData, year: e.target.value })}
                    required
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                  >
                    <option value="">{language === "ar" ? "اختر المستوى" : "Select Level"}</option>
                    {levelOptions.map((level) => (
                      <option key={level.value} value={level.value}>
                        {language === "ar" ? level.ar : level.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300">
                  {language === "ar" ? "النظام الدراسي" : "Academic System"}
                </label>
                <select
                  value={addFormData.system}
                  onChange={(e) => {
                    const nextSystem = e.target.value;
                    const isDynamic = !!getSystemDef(nextSystem)?.isDynamic;
                    setAddFormData({
                      ...addFormData,
                      system: nextSystem,
                      // للمراحل الديناميكية الـ slug هو المستوى الأكاديمي
                      year: isDynamic ? nextSystem : addFormData.year,
                    });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                >
                  {systems.map((sys) => (
                    <option key={sys.id} value={sys.id}>
                      {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300">
                  {language === "ar" ? "محتوى الملخص" : "Summary Content"} *
                </label>
                <textarea
                  value={addFormData.content}
                  onChange={(e) => setAddFormData({ ...addFormData, content: e.target.value })}
                  required
                  rows={6}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                  placeholder={language === "ar" ? "أدخل محتوى الملخص هنا..." : "Enter summary content here..."}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 text-zinc-300">
                  {language === "ar" ? "ملف PDF (اختياري)" : "PDF File (optional)"}
                </label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setAddPdfFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  {language === "ar" ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={addLoading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {addLoading ? (language === "ar" ? "جاري الإضافة..." : "Adding...") : (language === "ar" ? "إضافة الملخص" : "Add Summary")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
