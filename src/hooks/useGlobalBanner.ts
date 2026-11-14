import { useState, useEffect, useCallback, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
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
        .select("id, message, is_active, updated_at, author_name")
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
    async (updates: { message?: string; is_active?: boolean; author_name?: string | null }) => {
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

  // Realtime subscription — unique channel name prevents StrictMode double-mount conflicts
  useEffect(() => {
    mountedRef.current = true;
    // Unique name per effect run: supabase.channel() reuses an existing channel
    // with the same topic, so Date.now() can collide on StrictMode double-mount.
    const channelId = `${CHANNEL_NAME}-${crypto.randomUUID()}`;
    let channel: RealtimeChannel | null = null;
    let pollingInterval: ReturnType<typeof setInterval> | null = null;

    try {
      channel = supabase
      .channel(channelId)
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
        if (status === "CHANNEL_ERROR" || status === "CLOSED") {
          pollingInterval = setInterval(() => {
            fetchBanner();
          }, 30000);
        }
      });
    } catch (error) {
      console.error("Failed to set up global banner realtime subscription:", error);
    }

    return () => {
      mountedRef.current = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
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
