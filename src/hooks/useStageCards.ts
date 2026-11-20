import { useState, useEffect, useCallback, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { setDynamicSystems, stageRowsToDynamicDefs } from "../constants/systems";
import type { StageCardRow } from "../data/levels";

const CHANNEL_NAME = "stage_cards_realtime";

/**
 * يجلب كروت المراحل الدراسية من جدول stage_cards.
 * - الاشتراك في Realtime بيحدّث الكروت فوراً لأي زائر مفتوح الصفحة.
 * - لو الجدول مش موجود أو حصل خطأ، بيرجع rows=[] والواجهة بتستخدم
 *   القيم الافتراضية من LEVEL_CARDS.
 */
export function useStageCards() {
  const [rows, setRows] = useState<StageCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const hasLoadedRef = useRef(false);

  const fetchCards = useCallback(async () => {
    try {
      // أول تحميل بس — تحديثات الـ realtime متعملش skeleton flash
      if (!hasLoadedRef.current) setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from("stage_cards")
        .select("id, sort_order, name_ar, name_en, description_ar, description_en, badge_text_ar, badge_text_en, image_url, image_object_position, image_alt_ar, image_alt_en, is_active")
        .order("sort_order", { ascending: true });

      if (fetchError) throw fetchError;

      if (mountedRef.current) {
        const rowsData = (data as StageCardRow[]) ?? [];
        setRows(rowsData);
        // Keep the dynamic academic-system registry in sync so routes,
        // filters and forms see new stages immediately.
        setDynamicSystems(stageRowsToDynamicDefs(rowsData));
        hasLoadedRef.current = true;
      }
    } catch (err: any) {
      console.error("Error fetching stage cards:", err);
      if (mountedRef.current) {
        setError(err?.message ?? "Failed to load stage cards");
        setRows([]);
        hasLoadedRef.current = true;
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // Realtime subscription — unique channel name prevents StrictMode double-mount conflicts
  useEffect(() => {
    mountedRef.current = true;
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
            table: "stage_cards",
          },
          () => {
            fetchCards();
          }
        )
        .subscribe((status: string) => {
          if (status === "CHANNEL_ERROR" || status === "CLOSED") {
            pollingInterval = setInterval(() => {
              fetchCards();
            }, 30000);
          }
        });
    } catch (error) {
      console.error("Failed to set up stage cards realtime subscription:", error);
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
  }, [fetchCards]);

  // Initial fetch
  useEffect(() => {
    fetchCards();
  }, [fetchCards]);

  return {
    rows,
    loading,
    error,
    refresh: fetchCards,
  };
}
