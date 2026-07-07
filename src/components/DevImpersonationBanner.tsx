import { useAuth } from "../contexts/AuthContext";

export const DevImpersonationBanner = () => {
  const { impersonatedUser, stopImpersonating } = useAuth();

  if (!import.meta.env.DEV || !impersonatedUser) return null;

  const name = (impersonatedUser.user_metadata?.full_name as string) || impersonatedUser.email || "Unknown";

  return (
    <div className="fixed top-0 left-0 right-0 z-[99999] bg-amber-500/10 backdrop-blur border-b border-amber-500 text-amber-400 text-xs py-2 px-4 flex justify-between items-center">
      <span className="font-mono">
        🎭 DEV GOD-MODE ACTIVE: Impersonating Student: {name} ({impersonatedUser.email})
      </span>
      <button
        onClick={stopImpersonating}
        className="px-3 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-mono text-[10px] transition-colors shrink-0"
      >
        🛑 Return to Admin Session
      </button>
    </div>
  );
};
