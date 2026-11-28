import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { News, Database } from "../types/database";
import { queryCache, cacheKeys, cacheTTL } from "../lib/queryCache";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

// Keep track of the inflight request to deduplicate simultaneous calls
let inflightRequest: Promise<News[]> | null = null;

export function useNews() {
  const { user, session } = useAuth();
  const [news, setNews] = useState<News[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddNews, setShowAddNews] = useState(false);
  const [newNews, setNewNews] = useState<
    Database["public"]["Tables"]["news"]["Insert"]
  >({
    title: "",
    content: "",
    type: "announcement",
    priority: 0,
    created_by: null,
  });

  const fetchNews = useCallback(async (skipCache = false) => {
    try {
      setLoading(true);

      const cacheKey = cacheKeys.news();

      // Check cache first
      if (!skipCache) {
        const cached = queryCache.get<News[]>(cacheKey);
        if (cached) {
          setNews(cached);
          setLoading(false);
          return;
        }
      }

      // If there's an inflight request, wait for it instead of starting a new one
      if (inflightRequest) {
        const data = await inflightRequest;
        setNews(data);
        setLoading(false);
        return;
      }

      // Start a new request
      inflightRequest = (async (): Promise<News[]> => {
        const { data, error } = await supabase
          .from("news")
          .select("id,title,content,type,priority,is_active,created_by,created_at,updated_at,subject,department,year,custom_category,file_url,image_urls")
          .order("created_at", { ascending: false })
          .limit(30);

        if (error) throw error;
        return data || [];
      })();

      const newsData = await inflightRequest;
      setNews(newsData);

      // Cache the result
      queryCache.set(cacheKey, newsData, cacheTTL.news);
    } catch (error) {
      console.error("Error fetching news:", error);
    } finally {
      inflightRequest = null;
      setLoading(false);
    }
  }, []); // Empty dependency array means this function is stable

  const addNews = async (
    newsData: Database["public"]["Tables"]["news"]["Insert"],
    fileUrl: string | null,
    imageUrls: string[] | null,
    customCategory: string | null,
    subject: string | null = null,
    department: string | null = null,
    year: string | null = null
  ) => {
    try {
      const allowedTypes = ["announcement", "update", "important"];
      if (!allowedTypes.includes(newsData.type)) {
        console.warn(`Unknown news type "${newsData.type}", defaulting to "announcement"`);
      }
      const newsType = allowedTypes.includes(newsData.type) ? newsData.type : "announcement";

      const newsToInsert = {
        ...newsData,
        type: newsType,
        file_url: fileUrl,
        image_urls: imageUrls,
        custom_category: customCategory,
        subject: subject ?? newsData.subject,
        department: department ?? newsData.department,
        year: year ?? newsData.year,
      };

      const { data, error } = await supabase
        .from("news")
        .insert([newsToInsert])
        .select()
        .single();

      if (error) throw error;

      // Update local state directly
      if (data) {
        setNews(prev => [data, ...prev]);
      } else {
        await fetchNews(true);
      }

      queryCache.delete(cacheKeys.news());
      return data;
    } catch (error) {
      console.error("Error adding news:", error);
      throw error;
    }
  };

  const toggleNewsStatus = async (id: string, is_active: boolean) => {
    try {
      const { error } = await supabase
        .from("news")
        .update({ is_active })
        .eq("id", id);

      if (error) throw error;

      // Update local state directly
      setNews(prev => prev.map(n => n.id === id ? { ...n, is_active } : n));

      // Invalidate cache
      queryCache.delete(cacheKeys.news());
    } catch (error) {
      console.error("Error toggling news status:", error);
    }
  };

  const deleteNews = async (id: string) => {
    try {
      const { data, error } = await supabase
        .from("news")
        .delete()
        .eq("id", id)
        .select();

      if (error) throw error;

      if (!data || data.length === 0) {
        console.error(
          "[useNews] Delete blocked by RLS: No rows were deleted. " +
          "Check Supabase RLS policies for the 'news' table — " +
          "the authenticated user may lack DELETE permission or the policy is filtering out the row."
        );
        toast.error("Permission denied: Could not delete this news item. Contact an administrator.");
        return;
      }

      // Update local state directly
      setNews(prev => prev.filter(n => n.id !== id));

      // Invalidate cache
      queryCache.delete(cacheKeys.news());

      toast.success("News deleted successfully");
    } catch (error: any) {
      console.error("Error deleting news:", error);

      if (error?.code === "42501" || error?.message?.includes("permission") || error?.message?.includes("violates row-level security")) {
        console.error(
          "[useNews] RLS POLICY BLOCKED DELETE. Fix: Add a DELETE policy to the 'news' table " +
          "that allows the authenticated user's role to delete rows. " +
          "See supabase/migrations or Supabase Dashboard > SQL Editor > RLS policies."
        );
        toast.error("Permission denied: News deletion blocked by server policy.");
      } else if (error?.code === "PGRST116") {
        console.warn("[useNews] Resource not found — news item may have already been deleted.");
        setNews(prev => prev.filter(n => n.id !== id));
        queryCache.delete(cacheKeys.news());
      } else {
        toast.error(`Failed to delete news: ${error?.message || "Unknown error"}`);
      }
    }
  };

  useEffect(() => {
    // News is publicly readable (RLS "Active news viewable by everyone"),
    // so we always fetch immediately instead of waiting for a session.
    // A session/user change simply refetches fresh rows (skip stale cache).
    fetchNews(!!user);
  }, [session, user, fetchNews]);

  return {
    news,
    loading,
    showAddNews,
    setShowAddNews,
    newNews,
    setNewNews,
    fetchNews,
    addNews,
    toggleNewsStatus,
    deleteNews,
  };
}
