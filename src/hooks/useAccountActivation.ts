import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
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

  return { status, loading, refresh };
}
