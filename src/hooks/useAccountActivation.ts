import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { fetchMyActivationStatus } from "../lib/accountActivation";
import type { MyActivationStatus } from "../lib/accountActivation";

const UNKNOWN_STATUS: MyActivationStatus = {
  account_status: "unknown",
  student_phone: null,
  parent_phone: null,
  verification_code: null,
  student_phone_verified: false,
  parent_phone_verified: false,
  admin_notes: null,
  activated_at: null,
  has_activation_row: false,
  needs_setup: false,
  is_admin: false,
};

const ADMIN_STATUS: MyActivationStatus = {
  ...UNKNOWN_STATUS,
  account_status: "active",
  has_activation_row: true,
  is_admin: true,
};

export function useAccountActivation() {
  const { user, isAdmin, isAdminLoading } = useAuth();
  const location = useLocation();
  const [status, setStatus] = useState<MyActivationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const inFlight = useRef<Promise<MyActivationStatus | null> | null>(null);

  const refresh = useCallback(async (): Promise<MyActivationStatus | null> => {
    if (!user) {
      setStatus(null);
      return null;
    }
    if (isAdminLoading) return null;
    if (isAdmin) {
      setStatus(ADMIN_STATUS);
      return ADMIN_STATUS;
    }
    if (inFlight.current) return inFlight.current;

    setLoading(true);
    inFlight.current = (async () => {
      try {
        const next = await fetchMyActivationStatus();
        setStatus(next);
        return next;
      } catch {
        // Fail open for availability; the DB restrictive policies still enforce
        // protected tables even if this UI status check is temporarily down.
        setStatus((prev) => prev ?? UNKNOWN_STATUS);
        return null;
      } finally {
        setLoading(false);
        inFlight.current = null;
      }
    })();

    return inFlight.current;
  }, [user, isAdmin, isAdminLoading]);

  useEffect(() => {
    refresh();
  }, [refresh, location.pathname]);

  useEffect(() => {
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    const interval = window.setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  // Realtime: admin approve/reject releases or re-gates the student instantly
  // instead of waiting for the next 30s poll.
  useEffect(() => {
    if (!user?.id || isAdmin) return;
    let channel: RealtimeChannel | null = null;
    try {
      channel = supabase
        .channel(`account-activation-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "student_activation_profiles",
            filter: `user_id=eq.${user.id}`,
          },
          () => refresh()
        )
        .subscribe();
    } catch {
      // best-effort — polling above remains the fallback
    }
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [user?.id, isAdmin, refresh]);

  return { status, loading, refresh };
}
