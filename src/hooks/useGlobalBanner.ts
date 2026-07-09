import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabase";
import { GlobalBanner } from "../types/database";

const CHANNEL_NAME = "global_banner_realtime";

export function useGlobalBanner() {
  const [banner, setBanner] = useState<GlobalBanner | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const fetchBanner = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from("global_banner")
        .select("id, message, is_active, updated_at")
        .eq("id", 1)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (mountedRef.current) {
        setBanner(data);
      }
    } catch (err: any) {
      console.error("Error fetching global banner:", err);
      if (mountedRef.current) {
        setError(err.message);
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const updateBanner = useCallback(
    async (updates: { message?: string; is_active?: boolean }) => {
      try {
        setError(null);

        const { data, error: updateError } = await supabase
          .from("global_banner")
          .upsert(
            {
              id: 1,
              ...updates,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
          )
          .select()
          .single();

        if (updateError) throw updateError;

        if (data && mountedRef.current) {
          setBanner(data);
        }

        return data;
      } catch (err: any) {
        console.error("Error updating global banner:", err);
        if (mountedRef.current) {
          setError(err.message);
        }
        throw err;
      }
    },
    []
  );

  // Realtime subscription — safe against StrictMode double-mount with fallback to polling
  useEffect(() => {
    mountedRef.current = true;

    // Remove any lingering channel with this name before creating a new one.
    // This handles React StrictMode where cleanup removes the channel but
    // Supabase may not have fully cleared it before the second mount.
    const existingChannel = supabase.getChannels().find((ch) => ch.topic === `realtime:${CHANNEL_NAME}`);
    if (existingChannel) {
      supabase.removeChannel(existingChannel);
    }

    let pollingInterval: NodeJS.Timeout | null = null;

    const channel = supabase
      .channel(CHANNEL_NAME)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "global_banner",
          filter: "id=eq.1",
        },
        (payload) => {
          if (mountedRef.current && payload.new) {
            setBanner(payload.new as GlobalBanner);
          }
        }
      )
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          console.log("Global banner realtime connected successfully");
        } else if (status === "CHANNEL_ERROR" || status === "CLOSED") {
          console.warn("Global banner realtime subscription failed, falling back to polling");
          // Fallback to polling every 30 seconds
          pollingInterval = setInterval(() => {
            fetchBanner();
          }, 30000);
        }
      });

    return () => {
      mountedRef.current = false;
      supabase.removeChannel(channel);
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [fetchBanner]);

  // Initial fetch
  useEffect(() => {
    fetchBanner();
  }, [fetchBanner]);

  return {
    banner,
    loading,
    error,
    fetchBanner,
    updateBanner,
  };
}
