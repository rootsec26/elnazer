import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";

interface SignUpPageProps {
  onNavigate: (page: string) => void;
}

function SignUpPage({ onNavigate }: SignUpPageProps) {
  const { signInWithGoogle } = useAuth();
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleSignIn = async () => {
    try {
      setError("");
      setGoogleLoading(true);
      await signInWithGoogle();
    } catch (err) {
      console.error("Google sign-in failed:", err);
      setError("Unable to start Google sign-in. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[linear-gradient(180deg,#050505_0%,#111827_45%,#172554_100%)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-blue-500/30 bg-black/90 p-8 shadow-[0_0_40px_rgba(59,130,246,0.25)]">
        <h1 className="text-3xl font-bold text-blue-400 text-center drop-shadow-[0_0_10px_rgba(59,130,246,0.8)]">Create your account</h1>
        <p className="mt-2 text-center text-blue-100/60 text-sm">Join Al-Nazer for your English learning journey</p>

        {error && (
          <div className="mt-5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-center text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Google Sign-In */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleLoading}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {googleLoading ? (
            <span className="flex items-center gap-2">
              <span className="h-5 w-5 animate-spin rounded-full border-b-2 border-white" />
              Connecting...
            </span>
          ) : (
            <>
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#fff" d="M21.805 10.023H12v4.042h5.45c-.23 1.17-.89 2.16-1.89 2.82v2.34h3.05c1.79-1.65 2.82-4.08 2.82-6.99 0-.67-.06-1.32-.19-1.94z" />
                <path fill="#fff" d="M12 22c2.56 0 4.71-.85 6.28-2.29l-3.05-2.34c-.85.57-1.94.9-3.23.9-2.47 0-4.56-1.67-5.31-3.91H3.56v2.45C5.12 19.66 8.35 22 12 22z" />
                <path fill="#fff" d="M6.69 13.36A5.98 5.98 0 0 1 6.69 8.64V6.19H3.56a10 10 0 0 0 0 7.45l3.13-2.28z" />
                <path fill="#fff" d="M12 6.14c1.39 0 2.64.48 3.62 1.42l2.71-2.71C16.71 3.27 14.56 2.2 12 2.2 8.35 2.2 5.12 4.54 3.56 6.19l3.13 2.45C7.44 7.81 9.53 6.14 12 6.14z" />
              </svg>
              Continue with Google
            </>
          )}
        </button>

        <p className="mt-5 text-center text-sm text-blue-300/60">
          Already have an account?{" "}
          <button type="button" onClick={() => onNavigate("login")} className="font-semibold text-blue-400 hover:text-blue-300 transition-colors">
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}

export default SignUpPage;
