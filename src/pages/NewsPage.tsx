import { useState, useEffect } from "react";
import { Trash } from "lucide-react";
import {
  Newspaper,
  Plus,
  AlertTriangle,
  Sparkles,
  Search,
  Flag,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";
import { useNotifications } from "../hooks/useNotifications";
import { useNews } from "../hooks/useNews";
import { News, Database } from "../types/database";
import { AppealFormModal } from "../components/AppealFormModal";
import { AddNewsModal } from "../components/AddNewsModal";

type NewsItem = News & { summary?: string };

interface NewsPageProps {
  onNavigate: (page: string, id?: string) => void;
}

function NewsPage({ onNavigate: _onNavigate }: NewsPageProps) {
  const { user, isAdmin } = useAuth();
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

  const categories = [
    { id: "all", label: "All", icon: Newspaper },
    {
      id: "announcement",
      label: "Important Announcements",
      icon: AlertTriangle,
    },
    { id: "update", label: "Updates", icon: Sparkles },
    {
      id: "important",
      label: "Very Important",
      icon: AlertTriangle,
    },
  ];

  const badgeStyles: Record<string, { bg: string; text: string; border: string }> = {
    announcement: { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/20" },
    update: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/20" },
    important: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/20" },
  };

  useEffect(() => {
    filterNews();
  }, [news, selectedCategory, searchTerm]);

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

    setFilteredNews(filtered);
  };

  const handleAddNewsItem = async (
    newsData: Database["public"]["Tables"]["news"]["Insert"],
    fileUrl: string | null,
    imageUrls: string[] | null,
    customCategory: string | null
  ) => {
    if (!newsData.title.trim() || !newsData.content.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      const createdNews = await addNews(newsData, fileUrl, imageUrls, customCategory);

      if (!createdNews || !createdNews.id) {
        throw new Error("Failed to create news row - no ID returned");
      }

      setShowAddNews(false);
      toast.success("News added successfully!");

      // Fire notifications independently — errors here don't affect success
      Promise.all([
        notifyAdmins(
          "New news needs review",
          `New news "${createdNews.title}" added of type ${
            createdNews.type === "announcement"
              ? "announcement"
              : createdNews.type === "update"
              ? "update"
              : "very important"
          }`,
          "admin_submission",
          createdNews.id,
          "news"
        ),
        notifyAllUsers(
          "New news!",
          `New news published: "${createdNews.title}"`,
          "content_published",
          createdNews.id,
          "news"
        ),
      ]).catch((err) => console.error("Notification dispatch failed:", err));
    } catch (error: any) {
      console.error("Error adding news:", error);
      toast.error(error?.message || "An error occurred while adding news");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-brand-gold/20 border-t-brand-gold rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-brand-gray font-bold">
            Loading news...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Premium News Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-brand-navy via-[#0a0a0a] to-brand-dark rounded-2xl p-6 sm:p-8 border border-brand-gold/10 shadow-[0_0_60px_rgba(245,158,11,0.08)]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-brand-gold/10 via-transparent to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-brand-gold/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(circle, rgba(245,158,11,1) 1px, transparent 1px)', backgroundSize: '20px 20px' }} />

        <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-4 mb-4 text-center sm:text-right">
          <div className="p-3 rounded-xl bg-brand-gold/10 border border-brand-gold/20">
            <Newspaper className="w-6 h-6 text-brand-gold" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2 text-white">
              News & Important Announcements
            </h1>
            <p className="text-brand-gray text-sm sm:text-base">
              Stay up to date with everything that matters in your academic journey
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 mt-6 relative z-10">
          {user ? (
            <button
              onClick={() => setShowAddNews(true)}
              className="flex items-center gap-2 backdrop-blur-xl bg-white/5 border border-white/10 hover:bg-brand-gold/20 hover:border-brand-gold/40 px-4 py-2.5 rounded-xl text-sm font-medium text-white hover:text-brand-gold transition-all duration-300 shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add important news</span>
            </button>
          ) : (
            <button
              onClick={() => _onNavigate("login")}
              className="flex items-center gap-2 backdrop-blur-xl bg-white/5 border border-white/10 hover:bg-brand-gold/20 hover:border-brand-gold/40 px-4 py-2.5 rounded-xl text-sm font-medium text-white hover:text-brand-gold transition-all duration-300 shadow-lg"
            >
              Login to add news
            </button>
          )}
        </div>
      </div>

      {/* Modern Search & Category Filter bar */}
      <div className="backdrop-blur-xl bg-white/5 dark:bg-gray-800/40 rounded-2xl border border-white/5 dark:border-gray-700/30 p-6 shadow-lg">
        <div className="relative">
          <label htmlFor="news-search" className="sr-only">
            Search news
          </label>
          <Search className="absolute right-4 top-1/2 transform -translate-y-1/2 text-brand-gray w-5 h-5" />
          <input
            id="news-search"
            name="newsSearch"
            type="text"
            placeholder="Search news..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pr-12 pl-5 py-3.5 rounded-2xl bg-white/5 dark:bg-gray-900/50 border border-white/10 dark:border-gray-700/30 focus:ring-1 focus:ring-brand-gold/50 focus:border-brand-gold/40 text-white placeholder-brand-gray outline-none transition-all duration-300 backdrop-blur-xl"
          />
        </div>

        {/* Category Filter Tags */}
        <div className="flex flex-wrap gap-2 mt-6">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => setSelectedCategory(category.id)}
              className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
                selectedCategory === category.id
                  ? "bg-brand-gold/10 text-brand-gold border border-brand-gold/30 shadow-[0_0_20px_rgba(245,158,11,0.1)]"
                  : "bg-gray-800/30 text-gray-300 border border-transparent hover:bg-gray-700/50 hover:text-white hover:border-gray-600"
              }`}
            >
              {(category.id === "important" || category.id === "announcement") && (
                <span className="relative flex h-2 w-2">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    category.id === "important" ? "bg-red-400" : "bg-amber-400"
                  }`} />
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${
                    category.id === "important" ? "bg-red-500" : "bg-amber-500"
                  }`} />
                </span>
              )}
              <category.icon className="w-4 h-4" />
              <span>{category.label}</span>
            </button>
          ))}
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

      {/* News Feed Grid */}
      {filteredNews.length === 0 ? (
        <div className="backdrop-blur-xl bg-white/5 dark:bg-gray-800/40 rounded-2xl border border-white/5 dark:border-gray-700/30 p-12 text-center shadow-lg">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center">
            <Newspaper className="w-8 h-8 text-brand-gold" />
          </div>
          <h2 className="text-lg font-semibold text-white mb-2">No news</h2>
          <p className="text-brand-gray">
            Try changing your search criteria or be the first to add important news
          </p>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredNews.map((item) => {
            const style = badgeStyles[item.type] || { bg: "bg-brand-gold/10", text: "text-brand-gold", border: "border-brand-gold/20" };
            return (
              <div
                key={item.id}
                className="modern-card p-6 group hover:border-brand-gold/40 hover:shadow-[0_0_40px_rgba(245,158,11,0.1)] transition-all duration-500 flex flex-col"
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

                <h2 className="text-lg font-bold text-white mb-3 leading-snug group-hover:text-brand-gold transition-colors">
                  {item.title}
                </h2>

                <p className="text-sm text-brand-gray leading-relaxed mb-4 flex-1 line-clamp-3">
                  {item.content}
                </p>

                {/* AI Summary */}
                {item.summary && (
                  <div className="bg-brand-gold/5 border border-brand-gold/10 rounded-xl p-4 mb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-brand-gold" />
                      <span className="text-sm font-medium text-brand-gold">
                        Summary:
                      </span>
                    </div>
                    <p className="text-sm text-brand-gray">
                      {item.summary}
                    </p>
                  </div>
                )}

                {/* Card Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-white/5 dark:border-gray-700/30 mt-auto">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        setAppealModal({
                          isOpen: true,
                          contentId: item.id,
                          contentTitle: item.title,
                        })
                      }
                      className="flex items-center gap-1.5 text-brand-gray hover:text-brand-gold text-xs font-medium transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Appeal</span>
                    </button>

                    {isAdmin && (
                      <button
                        onClick={() => deleteNews(item.id)}
                        className="flex items-center gap-1.5 text-brand-gray hover:text-red-400 text-xs font-medium transition-colors"
                      >
                        <Trash className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>

                  <span className="text-xs text-brand-gray-dark">
                    {item.created_at
                      ? new Date(item.created_at).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : "Unknown"}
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
