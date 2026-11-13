import { useState, useEffect, useRef } from "react";
import { AlertTriangle, X, Shield } from "lucide-react";

export interface ConfirmActionConfig {
  actionType: string;
  actionLabel: string;
  description: string;
  confirmWord?: string;
  riskLevel?: "medium" | "high" | "critical";
  targetIdentifier?: string;
}

export interface ConfirmActionLabels {
  riskSuffix?: string;
  manualConfirm?: string;
  typeToConfirm?: string;
  mismatch?: (word: string) => string;
  matches?: string;
  cancel?: string;
  executing?: string;
}

interface ConfirmActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  config: ConfirmActionConfig;
  isLoading?: boolean;
  labels?: ConfirmActionLabels;
}

const DEFAULT_LABELS: Required<ConfirmActionLabels> = {
  riskSuffix: "RISK ACTION",
  manualConfirm: "This action requires manual confirmation",
  typeToConfirm: "to confirm",
  mismatch: (word: string) => `Text does not match. Please type exactly: ${word}`,
  matches: "Confirmation text matches",
  cancel: "Cancel",
  executing: "Executing...",
};

export function ConfirmActionModal({
  isOpen,
  onClose,
  onConfirm,
  config,
  isLoading = false,
  labels,
}: ConfirmActionModalProps) {
  const L: Required<ConfirmActionLabels> = { ...DEFAULT_LABELS, ...labels };
  const [inputText, setInputText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const confirmWord = config.confirmWord || "CONFIRM";
  const riskLevel = config.riskLevel || "high";
  const isConfirmed = inputText.toUpperCase().trim() === confirmWord;

  useEffect(() => {
    if (isOpen) {
      setInputText("");
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleConfirm = async () => {
    if (!isConfirmed) {
      setError(`Type "${confirmWord}" to proceed`);
      return;
    }
    try {
      await onConfirm();
    } catch (err: any) {
      setError(err?.message || "Action failed");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && isConfirmed && !isLoading) {
      handleConfirm();
    }
  };

  const getRiskStyles = () => {
    switch (riskLevel) {
      case "critical":
        return {
          header: "text-red-600 dark:text-red-400 dark:text-red-400 bg-red-50 dark:bg-red-500/10 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 dark:border-red-500/30",
          icon: "bg-red-100 dark:bg-red-500/15 dark:bg-red-500/20 text-red-600 dark:text-red-400 dark:text-red-400",
          button: "bg-red-600 hover:bg-red-700",
        };
      case "high":
        return {
          header: "text-orange-600 dark:text-orange-400 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/30 dark:border-orange-500/30",
          icon: "bg-orange-100 dark:bg-orange-500/15 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 dark:text-orange-400",
          button: "bg-orange-600 hover:bg-orange-700",
        };
      default:
        return {
          header: "text-yellow-600 dark:text-yellow-400 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-500/10 dark:bg-yellow-500/10 border-yellow-200 dark:border-yellow-500/30 dark:border-yellow-500/30",
          icon: "bg-yellow-100 dark:bg-yellow-500/15 dark:bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 dark:text-yellow-400",
          button: "bg-yellow-600 hover:bg-yellow-700",
        };
    }
  };

  if (!isOpen) return null;

  const styles = getRiskStyles();

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card rounded-2xl shadow-2xl border border-border w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className={`px-6 py-4 border-b ${styles.header}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${styles.icon}`}>
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900 dark:text-foreground dark:text-white">
                  {config.actionLabel}
                </h3>
                <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400">
                  {riskLevel.toUpperCase()} {L.riskSuffix}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isLoading}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-white/5 transition-colors"
            >
              <X className="w-5 h-5 text-gray-500 dark:text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-4">
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-500/10 dark:bg-amber-500/10 rounded-lg border border-amber-200 dark:border-amber-500/30 dark:border-amber-500/30">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 dark:text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="text-sm">
              <p className="font-medium text-amber-800 dark:text-amber-300 dark:text-amber-300">
                {L.manualConfirm}
              </p>
              <p className="text-amber-700 dark:text-amber-400 dark:text-amber-400 mt-1">
                {config.description}
              </p>
            </div>
          </div>

          {config.targetIdentifier && (
            <div className="p-3 bg-gray-50 dark:bg-muted dark:bg-card/[0.03] rounded-lg border border-gray-200 dark:border-border dark:border-white/[0.06]">
              <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400">
                Target:{" "}
                <span className="font-medium text-gray-900 dark:text-foreground dark:text-white">
                  {config.targetIdentifier}
                </span>
              </p>
            </div>
          )}

          {/* Confirmation Input */}
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-muted-foreground dark:text-gray-300">
              Type{" "}
              <span className="font-mono font-bold text-red-600 dark:text-red-400 dark:text-red-400">
                {confirmWord}
              </span>{" "}
              {L.typeToConfirm}
            </label>
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                setError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder={confirmWord}
              disabled={isLoading}
              className={`w-full px-4 py-3 rounded-lg border font-mono text-sm transition-colors
                ${
                  inputText && !isConfirmed
                    ? "border-red-300 dark:border-red-500/40 dark:border-red-500/50 focus:ring-red-500"
                    : isConfirmed
                    ? "border-green-300 dark:border-green-500/40 dark:border-green-500/50 focus:ring-green-500"
                    : "border-gray-300 dark:border-white/15 dark:border-white/[0.06] focus:ring-blue-500"
                }
                bg-card dark:bg-card/[0.03] text-gray-900 dark:text-foreground dark:text-white
                placeholder-gray-400 dark:placeholder-gray-500
                focus:outline-none focus:ring-2`}
            />
            {inputText && !isConfirmed && (
              <p className="text-xs text-red-600 dark:text-red-400 dark:text-red-400">
                {L.mismatch(confirmWord)}
              </p>
            )}
            {isConfirmed && (
              <p className="text-xs text-green-600 dark:text-green-400 dark:text-green-400">
                {L.matches}
              </p>
            )}
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-500/10 dark:bg-red-500/10 rounded-lg border border-red-200 dark:border-red-500/30 dark:border-red-500/30">
              <p className="text-sm text-red-600 dark:text-red-400 dark:text-red-400">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 dark:bg-muted dark:bg-card/[0.02] border-t border-gray-200 dark:border-border dark:border-white/[0.06]">
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-muted-foreground dark:text-gray-300 bg-card dark:bg-card/[0.05] border border-gray-300 dark:border-white/15 dark:border-white/[0.06] rounded-lg hover:bg-gray-50 dark:hover:bg-muted dark:hover:bg-card/[0.08] transition-colors disabled:opacity-50"
            >
              {L.cancel}
            </button>
            <button
              onClick={handleConfirm}
              disabled={!isConfirmed || isLoading}
              className={`px-4 py-2 text-sm font-medium rounded-lg text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${styles.button}`}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {L.executing}
                </span>
              ) : (
                config.actionLabel
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// Predefined critical action configs
export const CRITICAL_ACTIONS = {
  deleteQuiz: {
    actionType: "delete_quiz",
    actionLabel: "Delete Quiz",
    description: "This will permanently delete the quiz and all its questions. This action cannot be undone.",
    confirmWord: "CONFIRM",
    riskLevel: "critical" as const,
  },
  banStudent: {
    actionType: "ban_user",
    actionLabel: "Ban Student",
    description: "This will ban the student from accessing the platform. They will not be able to log in until unbanned.",
    confirmWord: "CONFIRM",
    riskLevel: "critical" as const,
  },
  rejectPayment: {
    actionType: "modify_payment",
    actionLabel: "Reject Payment",
    description: "This will reject the enrollment payment. The student will lose access to the course.",
    confirmWord: "CONFIRM",
    riskLevel: "high" as const,
  },
  removeAccess: {
    actionType: "modify_access",
    actionLabel: "Remove Access Requirement",
    description: "This will remove the access code requirement for this content. All students will have free access.",
    confirmWord: "CONFIRM",
    riskLevel: "high" as const,
  },
} as const;
