import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState("Completing your sign-in...");

  useEffect(() => {
    const errorMessage =
      searchParams.get("error_description") || searchParams.get("error");

    if (errorMessage) {
      setStatus("Sign-in failed: " + errorMessage);
      const timer = window.setTimeout(
        () => navigate("/login", { replace: true }),
        3000
      );
      return () => window.clearTimeout(timer);
    }

    let isMounted = true;

    let authSubscription: { unsubscribe: () => void } | null = null;

    const checkSession = async () => {
      // First check if session already exists (auto-exchange may have completed)
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        if (!isMounted) return;
        setStatus("Sign-in complete. Redirecting...");
        navigate("/", { replace: true });
        return;
      }

      // Session not ready yet — wait for it via onAuthStateChange
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event, newSession) => {
        if (newSession && isMounted) {
          setStatus("Sign-in complete. Redirecting...");
          navigate("/", { replace: true });
        }
      });

      authSubscription = subscription;
    };

    checkSession();

    // Safety timeout: if no session after 10s, go to login with clear message
    const safetyTimer = window.setTimeout(() => {
      if (isMounted) {
        setStatus("Sign-in timed out. Redirecting to login...");
        setTimeout(() => {
          if (isMounted) {
            navigate("/login", { replace: true });
          }
        }, 1500);
      }
    }, 10000);

    return () => {
      isMounted = false;
      window.clearTimeout(safetyTimer);
      if (authSubscription) {
        authSubscription.unsubscribe();
      }
    };
  }, [navigate, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050505] text-blue-100">
      <div className="rounded-2xl border border-blue-500/30 bg-black/90 p-8 text-center shadow-[0_0_30px_rgba(59,130,246,0.25)]">
        <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-b-2 border-blue-400" />
        <p className="text-lg font-semibold text-blue-200">{status}</p>
        <p className="mt-2 text-sm text-blue-300/80">
          This page will redirect you automatically.
        </p>
      </div>
    </div>
  );
}
