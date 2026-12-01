import { useEffect, useState } from "react";
import { AtSign, UserRound } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { checkUsernameAvailability } from "../lib/usernameApi";
import {
  isUsernameInputValid,
  isValidUsernameFormat,
  isReservedUsername,
  sanitizeUsernameInput,
} from "../lib/username";

interface UsernameOnboardingModalProps {
  isOpen: boolean;
}

type AvailabilityStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

export function UsernameOnboardingModal({ isOpen }: UsernameOnboardingModalProps) {
  const { updateUsername } = useAuth();
  const { t, dir } = useLanguage();

  const [username, setUsername] = useState("");
  const [status, setStatus] = useState<AvailabilityStatus>("idle");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setUsername("");
      setStatus("idle");
      setError("");
      setSaving(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const normalized = username.trim().toLowerCase();
    if (!normalized) {
      setStatus("idle");
      return;
    }
    if (!isValidUsernameFormat(normalized) || isReservedUsername(normalized)) {
      setStatus("invalid");
      return;
    }

    let cancelled = false;
    setStatus("checking");
    const timer = window.setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(normalized);
        if (!cancelled) setStatus(available ? "available" : "taken");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, username]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = sanitizeUsernameInput(username);
    setUsername(normalized);
    setError("");

    if (!isUsernameInputValid(normalized)) {
      setStatus("invalid");
      setError(t("username.invalid"));
      return;
    }

    setSaving(true);
    try {
      await updateUsername(normalized);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "username_taken") {
        setStatus("taken");
        setError(t("username.taken"));
      } else if (code === "reserved_username") {
        setStatus("invalid");
        setError(t("username.reserved"));
      } else {
        setError(t("username.updateError"));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const statusText =
    status === "checking"
      ? t("username.checking")
      : status === "available"
        ? t("username.available")
        : status === "taken"
          ? t("username.taken")
          : status === "invalid"
            ? t("username.invalid")
            : status === "error"
              ? t("username.checkUnavailable")
              : "";

  const statusClass =
    status === "available"
      ? "text-emerald-600 dark:text-emerald-300"
      : status === "taken" || status === "invalid" || status === "error"
        ? "text-red-600 dark:text-red-300"
        : "text-muted-foreground";

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-border/70 bg-card shadow-2xl dark:shadow-none">
        <div className="border-b border-slate-100 bg-slate-50/70 p-6 text-center dark:border-border dark:bg-muted/50">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-500/40 dark:bg-blue-500/10 dark:text-blue-300">
            <UserRound className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 dark:text-foreground">
            {t("username.modalTitle")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t("username.modalDesc")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="username-onboarding"
              className="mb-2 block text-xs font-bold tracking-wide text-slate-500 dark:text-slate-300"
            >
              {t("username.label")}
            </label>
            <div className="relative">
              <AtSign className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="username-onboarding"
                type="text"
                dir="ltr"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(sanitizeUsernameInput(event.target.value))}
                placeholder={t("username.placeholder")}
                className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-left font-mono text-sm font-bold text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100"
              />
            </div>
            <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-xs">
              <span className={statusClass}>{statusText || t("username.hint")}</span>
              <span className="text-muted-foreground" dir="ltr">
                {username.length}/30
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || status !== "available"}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 font-bold text-white shadow-lg transition hover:from-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 dark:shadow-none"
          >
            {saving ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              t("username.modalSubmit")
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
