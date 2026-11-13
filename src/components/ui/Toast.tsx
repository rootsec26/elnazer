import { useState, useEffect, useCallback } from "react";
import { CheckCircle, XCircle, AlertTriangle, X } from "lucide-react";
export type ToastType = "success" | "error" | "warning";
interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}
let toastIdCounter = 0;
let externalSetToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>> | null = null;
export function showToast(message: string, type: ToastType = "success") {
  if (externalSetToasts) {
    const id = ++toastIdCounter;
    externalSetToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      externalSetToasts?.((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }
}
export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  useEffect(() => {
    externalSetToasts = setToasts;
    return () => {
      externalSetToasts = null;
    };
  }, []);
  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            toast.type === "success"
              ? "bg-green-50 dark:bg-green-500/10 dark:bg-green-900/30 border-green-200 dark:border-green-500/30 dark:border-green-800 text-green-800 dark:text-green-300 dark:text-green-300"
              : toast.type === "error"
                ? "bg-red-50 dark:bg-red-500/10 dark:bg-red-900/30 border-red-200 dark:border-red-500/30 dark:border-red-800 text-red-800 dark:text-red-300 dark:text-red-300"
                : "bg-amber-50 dark:bg-amber-500/10 dark:bg-amber-900/30 border-amber-200 dark:border-amber-500/30 dark:border-amber-800 text-amber-800 dark:text-amber-300 dark:text-amber-300"
          }`}
        >
          {toast.type === "success" && (
            <CheckCircle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          {toast.type === "error" && (
            <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          {toast.type === "warning" && (
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => removeToast(toast.id)}
            className="shrink-0 opacity-60 hover:opacity-100 transition-opacity"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
