import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { Appeal } from "../types/database";
import { useNotifications } from "./useNotifications";
import { useAuth } from "../contexts/AuthContext";
import { queryCache, cacheKeys, cacheTTL } from "../lib/queryCache";

// Keep track of the inflight request to deduplicate simultaneous calls
let inflightRequest: Promise<Appeal[]> | null = null;

export function useAppeals() {
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [loading, setLoading] = useState(true);

  const { notifyUser } = useNotifications();
  const { user } = useAuth();

  const fetchAppeals = useCallback(async (skipCache = false) => {
    try {
      setLoading(true);

      const cacheKey = cacheKeys.appeals();

      // Check cache first
      if (!skipCache) {
        const cached = queryCache.get<Appeal[]>(cacheKey);
        if (cached) {
          setAppeals(cached);
          setLoading(false);
          return;
        }
      }

      // If there's an inflight request, wait for it instead of starting a new one
      if (inflightRequest) {
        const data = await inflightRequest;
        setAppeals(data);
        setLoading(false);
        return;
      }

      // Start a new request
      inflightRequest = (async () => {
        const { data, error } = await supabase
          .from("appeals")
          .select("id,created_by,content_id,content_type,reason,status,reviewed_by,created_at")
          .order("created_at", { ascending: false })
          .limit(30);

        if (error) throw error;
        return data || [];
      })();

      const appealsData = await inflightRequest;
      setAppeals(appealsData);

      // Cache the result
      queryCache.set(cacheKey, appealsData, cacheTTL.appeals);
    } catch (error) {
      console.error("Error fetching appeals:", error);
    } finally {
      inflightRequest = null;
      setLoading(false);
    }
  }, []);
  const deleteAppeal = useCallback(async (id: string) => {
    try {
      if (!confirm("Are you sure you want to delete this appeal?")) return;

      const { error } = await supabase.from("appeals").delete().eq("id", id);

      if (error) throw error;

      setAppeals((prev) => prev.filter((appeal) => appeal.id !== id));
    } catch (error) {
      console.error("Error deleting appeal:", error);
      alert("An error occurred while deleting the appeal.");
    }
  }, [setAppeals]);

  const acceptAppeal = useCallback(async (id: string, userId: string, contentTitle: string) => {
    try {
      if (!confirm("Are you sure you want to accept this appeal?")) return;

      const { error } = await supabase
        .from("appeals")
        .update({ status: "accepted", reviewed_by: user?.id })
        .eq("id", id);

      if (error) throw error;

      setAppeals((prev) =>
        prev.map((appeal) =>
          appeal.id === id ? { ...appeal, status: "accepted" } : appeal
        )
      );
      notifyUser(
        userId,
        "Your appeal has been accepted!",
        `Your appeal for ${contentTitle} has been accepted. Thank you for your contribution.`,
        "appeal_status_update",
        id,
        "appeal"
      );
    } catch (error) {
      console.error("Error accepting appeal:", error);
      alert("An error occurred while accepting the appeal.");
    }
  }, [user?.id, setAppeals, notifyUser]);

  const rejectAppeal = useCallback(async (id: string, userId: string, contentTitle: string) => {
    try {
      if (!confirm("Are you sure you want to reject this appeal?")) return;

      const { error } = await supabase
        .from("appeals")
        .update({ status: "rejected", reviewed_by: user?.id })
        .eq("id", id);

      if (error) throw error;

      setAppeals((prev) =>
        prev.map((appeal) =>
          appeal.id === id ? { ...appeal, status: "rejected" } : appeal
        )
      );
      notifyUser(
        userId,
        "Your appeal has been rejected.",
        `Your appeal for ${contentTitle} has been rejected. You can review the reason if provided.`,
        "appeal_status_update",
        id,
        "appeal"
      );
    } catch (error) {
      console.error("Error rejecting appeal:", error);
      alert("An error occurred while rejecting the appeal.");
    }
  }, [user?.id, notifyUser]);

  useEffect(() => {
    fetchAppeals();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    appeals,
    loading,
    fetchAppeals,
    deleteAppeal,
    acceptAppeal,
    rejectAppeal,
  };
}
