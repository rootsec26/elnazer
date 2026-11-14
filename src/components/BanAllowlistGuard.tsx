import { ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase, BAN_POLICY_VIOLATION_EVENT } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

/**
 * ALLOWLIST ban guard — the ONLY paths a banned student may visit.
 * Everything else redirects to /banned. New routes are blocked by
 * default because they are not in this set.
 */
const BAN_ALLOWED_PATHS = new Set([
  "/",
  "/banned",
  "/auth/callback",
  "/auth/v1/callback",
]);

interface BanRestrictionContextValue {
  /** True when the current logged-in user is actively banned. */
  isBanned: boolean;
  /** True once the first server-side ban check for this user has completed. */
  checked: boolean;
}

const BanRestrictionContext = createContext<BanRestrictionContextValue>({
  isBanned: false,
  checked: false,
});

export function useBanRestriction() {
  return useContext(BanRestrictionContext);
}

export function BanAllowlistGuard({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const location = useLocation();
  const [isBanned, setIsBanned] = useState(false);
  const [checked, setChecked] = useState(false);
  const checkingRef = useRef(false);
  const lastUserIdRef = useRef<string | null>(null);

  // Source of truth: public.is_user_banned(uid) — boolean, SECURITY DEFINER,
  // returns false automatically once the ban expires or is lifted.
  const checkBan = useCallback(async () => {
    if (!user || isAdmin || checkingRef.current) {
      if (!user) setChecked(true);
      return;
    }
    checkingRef.current = true;
    try {
      const { data, error } = await supabase.rpc("is_user_banned", { uid: user.id });
      if (!error) setIsBanned(data === true);
    } catch {
      // fail open — RLS policies still enforce server-side
    } finally {
      checkingRef.current = false;
      setChecked(true);
    }
  }, [user, isAdmin]);

  // Re-check on: app load / user change / every route change
  useEffect(() => {
    if (lastUserIdRef.current !== (user?.id ?? null)) {
      lastUserIdRef.current = user?.id ?? null;
      setIsBanned(false);
      setChecked(false);
    }
    checkBan();
  }, [checkBan, location.pathname]);

  // Re-check when the tab regains focus / becomes visible
  useEffect(() => {
    if (!user || authLoading) return;
    const onFocus = () => checkBan();
    const onVisible = () => {
      if (document.visibilityState === "visible") checkBan();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, authLoading, checkBan]);

  // Mid-session ban: the fetch interceptor in lib/supabase.ts dispatches
  // BAN_POLICY_VIOLATION_EVENT only after confirming is_user_banned() —
  // re-verify here (cheap) and the allowlist redirect below does the rest.
  useEffect(() => {
    if (!user) return;
    const onViolation = () => checkBan();
    window.addEventListener(BAN_POLICY_VIOLATION_EVENT, onViolation);
    return () => window.removeEventListener(BAN_POLICY_VIOLATION_EVENT, onViolation);
  }, [user, checkBan]);

  const banned = !!user && !isAdmin && isBanned;

  // Banned user on a non-allowed path -> /banned
  // /parent-report/* is exempt: it's a public read-only report link that
  // must work even for a banned student's parent.
  if (
    banned &&
    !BAN_ALLOWED_PATHS.has(location.pathname) &&
    !location.pathname.startsWith("/parent-report/")
  ) {
    return <Navigate to="/banned" replace />;
  }

  // Ban lifted (or never banned) while sitting on /banned -> home
  if (user && checked && !banned && location.pathname === "/banned") {
    return <Navigate to="/" replace />;
  }

  return (
    <BanRestrictionContext.Provider value={{ isBanned: banned, checked }}>
      {children}
    </BanRestrictionContext.Provider>
  );
}
