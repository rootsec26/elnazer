import { useState, useEffect } from "react";
import { Trash } from "lucide-react";
import {
  Newspaper,
  Plus,
  AlertTriangle,
  Sparkles,
  Flag,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useNotifications } from "../hooks/useNotifications";
import { useNews } from "../hooks/useNews";
import { News, Database } from "../types/database";
import { formatDate } from "../lib/formatDate";
import { AppealFormModal } from "../components/AppealFormModal";
import { AddNewsModal } from "../components/AddNewsModal";

type NewsItem = News & { summary?: string };

interface NewsPageProps {
  onNavigate: (page: string, id?: string) => void;
}

function NewsPage({ onNavigate: _onNavigate }: NewsPageProps) {
  const { user, isAdmin, adminRole } = useAuth();
  const { language, t } = useLanguage();
  const { notifyAdmins, notifyAllUsers } = useNotifications();
  const {
    news,
    loading,
    showAddNews,
    setShowAddNews,
    newNews,
    setNewNews,
    deleteNews,
    addNews,
  } = useNews();
  const [filteredNews, setFilteredNews] = useState<NewsItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [appealModal, setAppealModal] = useState<{
    isOpen: boolean;
    contentId: string;
    contentTitle: string;
  }>({ isOpen: false, contentId: "", contentTitle: "" });
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">("latest");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const canAddNews = adminRole === "admin" || adminRole === "super_admin";

  const categories = [
    { id: "all", label: t("news.filterAll"), icon: Newspaper },
    {
      id: "announcement",
      label: t("news.filterImportant"),
      icon: AlertTriangle,
    },
    { id: "update", label: t("news.filterUpdates"), icon: Sparkles },
    {
      id: "important",
      label: t("news.filterVeryImportant"),
      icon: AlertTriangle,
    },
  ];

  const badgeStyles: Record<string, { bg: string; text: string; border: string }> = {
    announcement: { bg: "bg-amber-500/10", text: "text-amber-400 dark:text-amber-300", border: "border-amber-500/20" },
    update: { bg: "bg-emerald-500/10", text: "text-emerald-400 dark:text-emerald-300", border: "border-emerald-500/20" },
    important: { bg: "bg-red-500/10", text: "text-red-400 dark:text-red-300", border: "border-red-500/20" },
  };

  useEffect(() => {
    filterNews();
  }, [news, selectedCategory, searchTerm, sortOrder]);

  const filterNews = () => {
    let filtered = news;

    if (selectedCategory !== "all") {
      filtered = filtered.filter((item) => item.type === selectedCategory);
    }

    if (searchTerm) {
      filtered = filtered.filter(
        (item) =>
          item.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          item.content.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    const sorted = [...filtered].sort((a, b) => {
      const da = a.created_at ? new Date(a.created_at).getTime() : 0;
      const db = b.created_at ? new Date(b.created_at).getTime() : 0;
      return sortOrder === "latest" ? db - da : da - db;
    });

    setFilteredNews(sorted);
  };

  const handleAddNewsItem = async (
    newsData: Database["public"]["Tables"]["news"]["Insert"],
    fileUrl: string | null,
    imageUrls: string[] | null,
    customCategory: string | null
  ) => {
    if (!newsData.title.trim() || !newsData.content.trim()) {
      toast.error(t("news.fillFields"));
      return;
    }

    try {
      const createdNews = await addNews(newsData, fileUrl, imageUrls, customCategory);

      if (!createdNews || !createdNews.id) {
        throw new Error("Failed to create news row - no ID returned");
      }

      setShowAddNews(false);
      toast.success(t("news.addedSuccess"));

      // Fire notifications independently — errors here don't affect success
      Promise.all([
        notifyAdmins(
          t("news.newNewsNeedsReview"),
          t("news.newNewsAdminBody")
            .replace("{title}", createdNews.title)
            .replace(
              "{type}",
              createdNews.type === "announcement"
                ? t("news.typeAnnouncement")
                : createdNews.type === "update"
                ? t("news.typeUpdate")
                : t("news.typeVeryImportant")
            ),
          "admin_submission",
          createdNews.id,
          "news"
        ),
        notifyAllUsers(
          t("news.newNewsPublished"),
          t("news.publishedBody").replace("{title}", createdNews.title),
          "content_published",
          createdNews.id,
          "news"
        ),
      ]).catch((err) => console.error("Notification dispatch failed:", err));
    } catch (error: any) {
      console.error("Error adding news:", error);
      toast.error(error?.message || t("news.addError"));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-brand-gold/20 border-t-brand-gold rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-brand-gray font-bold">
            {t("common.loading")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* News Hero Banner - Optimized Image Focus & Framing */}
      <div className="w-full bg-[#F4F5F7] dark:bg-card rounded-3xl p-8 md:p-10 mb-10 relative overflow-hidden shadow-sm dark:shadow-none border border-slate-100 dark:border-border grid grid-cols-1 md:grid-cols-2 md:items-center gap-6">

        {/* Left Content Container */}
        <div className="max-w-xl z-20 space-y-3 order-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-500/15 px-4 py-1 rounded-full uppercase tracking-wider border border-amber-200 dark:border-amber-500/30">
            {"✦ " + t("news.badge")}
          </span>
          <h1 className="text-4xl md:text-5xl font-extrabold text-[#0F172A] dark:text-foreground tracking-tight">
            {t("news.headingLead")}{" "}
            <span className="text-blue-600 dark:text-blue-400">{t("news.headingAccent")}</span>{" "}
            {t("news.headingTail")}
          </h1>
          <p className="text-base font-medium text-slate-600 dark:text-muted-foreground max-w-lg leading-relaxed">
            {t("news.desc")} ✨
          </p>
          <div className="pt-3">
            {canAddNews && (
              <button
                onClick={() => setShowAddNews(true)}
                className="inline-flex items-center gap-2 bg-[#0F172A] hover:bg-black text-white font-semibold text-sm px-7 py-3.5 rounded-2xl shadow transition-all cursor-pointer hover:scale-105"
              >
                ✦ {t("news.addBtn").replace("+ ", "+ ")}
              </button>
            )}
          </div>
        </div>

        {/* Right Side Image - responsive (below text on mobile, right column on md+) */}
        <div
          className="relative z-10 w-full h-56 sm:h-72 md:h-[340px] overflow-hidden rounded-2xl md:rounded-none"
          style={{
            WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)',
            maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 55%, rgba(0,0,0,0) 100%)',
          }}
        >
          <img
            src="/ChatGPT Image Aug 3, 2026, 02_42_05 AM.png"
            alt={t("news.bannerAlt")}
            className="w-full h-full object-cover object-[70%_15%]"
          />
        </div>

        {/* Ambient Transition Overlay */}
        <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-[#F4F5F7] to-transparent dark:from-card z-10 pointer-events-none" />

      </div>

      {/* Search, Category Filters & Sorting Bar */}
      <div className="space-y-4 mb-8">
        <div className="relative w-full">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted-foreground text-sm">🔍</span>
          <input
            type="text"
            placeholder={t("news.searchPlaceholder")}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50/80 dark:bg-muted/80 border border-border/80 rounded-2xl pl-11 pr-10 py-3 text-xs font-medium text-slate-700 dark:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:bg-card transition-all shadow-2xs"
          />
          <button className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted-foreground hover:text-slate-600 dark:hover:text-muted-foreground">
            🎛️
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`font-bold text-xs px-4 py-2 rounded-full transition-all cursor-pointer border ${selectedCategory === "all" ? "bg-amber-100/80 dark:bg-amber-500/80 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/80" : "bg-slate-50 dark:bg-muted text-slate-600 dark:text-muted-foreground border-border/60 hover:bg-muted"}`}
            >
              📄 {t("news.filterAll")}
            </button>
            <button
              onClick={() => setSelectedCategory("announcement")}
              className={`font-bold text-xs px-4 py-2 rounded-full transition-all cursor-pointer border ${selectedCategory === "announcement" ? "bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-200/60 dark:border-blue-500/60" : "bg-slate-50 dark:bg-muted text-slate-600 dark:text-muted-foreground border-border/60 hover:bg-muted"}`}
            >
              ⚠️ {t("news.filterImportant")}
            </button>
            <button
              onClick={() => setSelectedCategory("update")}
              className={`font-bold text-xs px-4 py-2 rounded-full transition-all cursor-pointer border ${selectedCategory === "update" ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-200/60 dark:border-indigo-500/60" : "bg-slate-50 dark:bg-muted text-slate-600 dark:text-muted-foreground border-border/60 hover:bg-muted"}`}
            >
              ✨ {t("news.filterUpdates")}
            </button>
            <button
              onClick={() => setSelectedCategory("important")}
              className={`font-bold text-xs px-4 py-2 rounded-full transition-all cursor-pointer border ${selectedCategory === "important" ? "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-200/60 dark:border-rose-500/60" : "bg-slate-50 dark:bg-muted text-slate-600 dark:text-muted-foreground border-border/60 hover:bg-muted"}`}
            >
              <span className="inline-block w-2 h-2 rounded-full bg-rose-500 mr-1"></span>
              {t("news.filterVeryImportant")}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as "latest" | "oldest")}
              className="bg-slate-50 dark:bg-muted border border-border text-slate-700 dark:text-muted-foreground font-bold text-xs px-3.5 py-2 rounded-xl focus:outline-none cursor-pointer"
            >
              <option value="latest">{t("news.sortLatest")}</option>
              <option value="oldest">{t("news.sortOldest")}</option>
            </select>
            <div className="flex items-center bg-muted p-1 rounded-xl border border-border/60">
              <button
                onClick={() => setViewMode("grid")}
                aria-label={t("news.gridView")}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-card text-blue-700 dark:text-blue-400 shadow-2xs font-bold"
                    : "text-slate-400 dark:text-muted-foreground hover:text-slate-700 dark:hover:text-muted-foreground"
                }`}
              >
                ≡
              </button>
              <button
                onClick={() => setViewMode("list")}
                aria-label={t("news.listView")}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  viewMode === "list"
                    ? "bg-card text-blue-700 dark:text-blue-400 shadow-2xs font-bold"
                    : "text-slate-400 dark:text-muted-foreground hover:text-slate-700 dark:hover:text-muted-foreground"
                }`}
              >
                :::
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add News Modal */}
      <AddNewsModal
        showAddNews={showAddNews}
        newNews={newNews}
        onSetShowAddNews={setShowAddNews}
        onSetNewNews={setNewNews}
        onAddNews={handleAddNewsItem}
      />

      {/* Empty State */}
      {filteredNews.length === 0 ? (
        <div className="w-full bg-slate-50/40 dark:bg-muted/40 border border-border/60 rounded-3xl p-12 flex flex-col items-center justify-center text-center space-y-4 shadow-2xs">
          <div className="w-20 h-20 rounded-3xl bg-blue-100/60 dark:bg-blue-500/60 border border-blue-200/60 dark:border-blue-500/60 flex items-center justify-center text-4xl shadow-inner mb-2">
            📰
          </div>
          <h3 className="text-lg font-extrabold text-[#1E1B4B] dark:text-slate-100">
            {t("news.noNews")}
          </h3>
          <p className="text-xs font-medium text-muted-foreground max-w-sm">
            {t("news.noNewsDesc")}
          </p>
          {canAddNews && (
            <button
              onClick={() => setShowAddNews(true)}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs px-6 py-3 rounded-full shadow-md dark:shadow-none shadow-blue-500/20 transition-all cursor-pointer mt-2"
            >
              {t("news.addBtn")}
            </button>
          )}
        </div>
      ) : (
        <div className={viewMode === "grid" ? "grid gap-6 md:grid-cols-2 lg:grid-cols-3" : "flex flex-col gap-4"}>
          {filteredNews.map((item) => {
            const style = badgeStyles[item.type] || { bg: "bg-brand-gold/10", text: "text-brand-gold", border: "border-brand-gold/20" };
            return (
              <div
                key={item.id}
                className="bg-card border border-border/60 rounded-2xl p-6 group hover:border-blue-200/60 dark:hover:border-blue-500/60 hover:shadow-lg dark:hover:shadow-none hover:shadow-blue-500/5 transition-all duration-300 flex flex-col"
              >
                {/* Category Badge */}
                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium mb-4 ${style.bg} ${style.text} ${style.border} border w-fit`}>
                  {(() => {
                    const category = categories.find(
                      (cat) => cat.id === item.type
                    );
                    const IconComponent = category?.icon;
                    return IconComponent && <IconComponent className="w-3.5 h-3.5" />;
                  })()}
                  <span>
                    {item.custom_category ||
                      categories.find((cat) => cat.id === item.type)?.label}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-[#1E1B4B] dark:text-slate-100 mb-3 leading-snug group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                  {item.title}
                </h2>

                <p className="text-sm text-muted-foreground leading-relaxed mb-4 flex-1 line-clamp-3">
                  {item.content}
                </p>

                {/* AI Summary */}
                {item.summary && (
                  <div className="bg-blue-50/60 dark:bg-blue-500/60 border border-blue-100/60 rounded-xl p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                      <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                        {t("news.summary")}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {item.summary}
                    </p>
                  </div>
                )}

                {/* Card Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-border mt-auto">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        setAppealModal({
                          isOpen: true,
                          contentId: item.id,
                          contentTitle: item.title,
                        })
                      }
                      className="flex items-center gap-1.5 text-slate-400 dark:text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 text-xs font-medium transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{t("news.appeal")}</span>
                    </button>

                    {(adminRole === "admin" || adminRole === "super_admin") && (
                      <button
                        onClick={() => deleteNews(item.id)}
                        className="flex items-center gap-1.5 text-slate-400 dark:text-muted-foreground hover:text-red-400 dark:hover:text-red-300 text-xs font-medium transition-colors"
                      >
                        <Trash className="w-3.5 h-3.5" />
                        <span>{t("news.delete")}</span>
                      </button>
                    )}
                  </div>

                  <span className="text-xs text-slate-400 dark:text-muted-foreground">
                    {item.created_at
                      ? formatDate(item.created_at, language)
                      : t("news.unknown")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AppealFormModal
        isOpen={appealModal.isOpen}
        onClose={() =>
          setAppealModal({ isOpen: false, contentId: "", contentTitle: "" })
        }
        contentId={appealModal.contentId}
        contentType="news"
        contentTitle={appealModal.contentTitle}
      />
    </div>
  );
}

export default NewsPage;
