import { AlertTriangle } from "lucide-react";
interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: "danger" | "warning";
}
export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  variant = "danger",
}: ConfirmModalProps) {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div
        className="bg-card rounded-2xl shadow-2xl w-full max-w-md p-6 border border-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-3">
          <div
            className={`p-2 rounded-xl ${
              variant === "danger"
                ? "bg-red-100 dark:bg-red-500/15 dark:bg-red-900/30"
                : "bg-amber-100 dark:bg-amber-500/15 dark:bg-amber-900/30"
            }`}
          >
            <AlertTriangle
              className={`w-5 h-5 ${
                variant === "danger"
                  ? "text-red-600 dark:text-red-400 dark:text-red-400"
                  : "text-amber-600 dark:text-amber-400 dark:text-amber-400"
              }`}
            />
          </div>
          <h2
            id="confirm-modal-title"
            className="text-lg font-bold text-gray-900 dark:text-foreground dark:text-white"
          >
            {title}
          </h2>
        </div>
        <p className="text-sm text-gray-600 dark:text-muted-foreground dark:text-gray-400 mb-6 leading-relaxed">
          {message}
        </p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-semibold rounded-lg border border-gray-300 dark:border-white/15 dark:border-gray-600 text-gray-700 dark:text-muted-foreground dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-gray-700 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold rounded-lg text-white transition-colors ${
              variant === "danger"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-amber-500 hover:bg-amber-600"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
