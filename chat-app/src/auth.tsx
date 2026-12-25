import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./shared";

interface ChatAuthValue {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const ChatAuthContext = createContext<ChatAuthValue | null>(null);

// Same OAuth flow as the platform (Google only), but the redirect lands back
// on /chat/ — same origin, so the PKCE verifier cookie and the resulting
// session cookie are shared with the main app automatically.
export function ChatAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = `${window.location.origin}/chat/`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: false,
        queryParams: { access_type: "offline", prompt: "select_account" },
      },
    });
    if (error) throw error;
    if (data?.url) window.location.assign(data.url);
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  return (
    <ChatAuthContext.Provider value={{ user, loading, signInWithGoogle, signOut }}>
      {children}
    </ChatAuthContext.Provider>
  );
}

export function useChatAuth(): ChatAuthValue {
  const ctx = useContext(ChatAuthContext);
  if (!ctx) throw new Error("useChatAuth must be used inside ChatAuthProvider");
  return ctx;
}
