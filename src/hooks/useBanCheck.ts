import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

interface BanStatus {
  isBanned: boolean;
  banReason: string | null;
  bannedUntil: Date | null;
  daysRemaining: number;
}

export function useBanCheck(userId: string | undefined) {
  const [banStatus, setBanStatus] = useState<BanStatus>({
    isBanned: false,
    banReason: null,
    bannedUntil: null,
    daysRemaining: 0,
  });
  const [loading, setLoading] = useState(true);

  const checkBanStatus = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc("is_student_banned", {
        p_student_id: userId,
      });

      if (error) {
        console.error("Error checking ban status:", error);
        setLoading(false);
        return;
      }

      if (data && data.length > 0) {
        const result = data[0];
        setBanStatus({
          isBanned: result.is_banned,
          banReason: result.ban_reason,
          bannedUntil: result.banned_until ? new Date(result.banned_until) : null,
          daysRemaining: result.days_remaining || 0,
        });
      }
    } catch (err) {
      console.error("Error in ban check:", err);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    checkBanStatus();

    // Set up interval to check ban status every 5 minutes
    const interval = setInterval(checkBanStatus, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [checkBanStatus]);

  return { banStatus, loading, refetch: checkBanStatus };
}
