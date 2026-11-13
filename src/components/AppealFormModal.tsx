import { useState } from "react";
import { Flag, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage, type TranslationKey } from "../contexts/LanguageContext";
import { useNotifications } from "../hooks/useNotifications";
import { AppealInsert } from "../types/database";
import { sanitizeTextInput, validateSafeText } from "../utils/sanitize";

interface AppealFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  contentId: string;
  contentType: "summary" | "news";
  contentTitle: string;
}

export function AppealFormModal({
  isOpen,
  onClose,
  contentId,
  contentType,
  contentTitle,
}: AppealFormModalProps) {
  const { displayName } = useAuth();
  const { t } = useLanguage();
  const { notifyAdmins } = useNotifications();
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const appealReasons: { value: string; labelKey: TranslationKey }[] = [
    { value: "inaccurate_content", labelKey: "appeal.reason.inaccurate" },
    { value: "copyright_violation", labelKey: "appeal.reason.copyright" },
    { value: "inappropriate_content", labelKey: "appeal.reason.inappropriate" },
    { value: "spam", labelKey: "appeal.reason.spam" },
    { value: "other", labelKey: "appeal.reason.other" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!reason.trim()) {
      console.warn("Please select an appeal reason");
      return;
    }

    // Validate description for safety
    if (description.trim()) {
      const error = validateSafeText(description, "Description");
      if (error) {
        setValidationError(error);
        return;
      }
    }

    setValidationError(null);
    setIsSubmitting(true);

    try {
      const { getCurrentUser } = await import('../hooks/useCurrentUser');
      const user = await getCurrentUser();

      if (!user) {
        console.warn("You must be logged in to submit an appeal");
        return;
      }

      const appealData: AppealInsert = {
        content_id: contentId,
        content_type: contentType,
        reason,
        description: sanitizeTextInput(description) || null,
        created_by: user.id,
      };

      const { error } = await supabase.from("appeals").insert(appealData);

      if (error) throw error;

      // Send notification to admins
      const appealReasonsMap: { [key: string]: TranslationKey } = {
        inaccurate_content: "appeal.reason.inaccurate",
        copyright_violation: "appeal.reason.copyright",
        inappropriate_content: "appeal.reason.inappropriate",
        spam: "appeal.reason.spam",
        other: "appeal.reason.other",
      };

      notifyAdmins(
        t("appeal.notifyTitle"),
        t("appeal.notifyBody")
          .replace("{type}", contentType === "summary" ? t("appeal.typeSummary") : t("appeal.typeNews"))
          .replace("{title}", contentTitle)
          .replace(
            "{reason}",
            appealReasonsMap[reason] ? t(appealReasonsMap[reason]) : reason
          ),
        "admin_submission",
        contentId,
        contentType
      );

      onClose();
      setReason("");
      setDescription("");
    } catch (error) {
      console.error("Error submitting appeal:", error);
      console.error("Error submitting appeal - please try again");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-card dark:bg-gray-800 rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-foreground dark:text-white flex items-center gap-2">
              <Flag className="w-6 h-6 text-orange-500 dark:text-orange-400" />
              {t("appeal.title")}
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground dark:hover:text-gray-200"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-900/20 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-300 dark:text-blue-200">
              <strong>{t("appeal.contentLabel")}</strong> {contentTitle}
            </p>
            <p className="text-xs text-blue-600 dark:text-blue-400 dark:text-blue-300 mt-1">
              {t("appeal.contentTypeLabel")}{" "}
              {contentType === "summary" ? t("appeal.typeSummary") : t("appeal.typeNews")}
            </p>
          </div>

          {displayName && (
            <div className="mb-4 p-4 bg-green-50 dark:bg-green-500/10 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-500/30 dark:border-green-800">
              <p className="text-sm text-green-800 dark:text-green-300 dark:text-green-200">
                <strong>{t("appeal.noteLabel")}</strong> {t("appeal.noteName")}{" "}
                <strong>{displayName}</strong>
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2">
                {t("appeal.reasonLabel")}
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100 dark:text-slate-200"
                required
              >
                <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">{t("appeal.reasonPlaceholder")}</option>
                {appealReasons.map((appealReason) => (
                  <option key={appealReason.value} value={appealReason.value} className="bg-zinc-900 text-zinc-100 dark:text-slate-200">
                    {t(appealReason.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-2">
                {t("appeal.descriptionLabel")}
              </label>
              <textarea
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setValidationError(null);
                }}
                rows={4}
                className="w-full px-4 py-3 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
                placeholder={t("appeal.descriptionPlaceholder")}
                maxLength={2000}
              />
              {validationError && (
                <p className="mt-1 text-sm text-red-400 dark:text-red-300">{validationError}</p>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white px-6 py-2 rounded-lg font-medium transition-colors"
              >
                {isSubmitting ? t("appeal.submitting") : t("appeal.submit")}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 bg-gray-300 dark:bg-white/15 dark:bg-gray-600 hover:bg-gray-400 dark:hover:bg-gray-500 text-gray-700 dark:text-muted-foreground dark:text-gray-300 rounded-lg font-medium transition-colors"
              >
                {t("common.cancel")}
              </button>
            </div>
          </form>

          <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-500/10 dark:bg-yellow-900/20 rounded-lg">
            <p className="text-xs text-yellow-800 dark:text-yellow-300 dark:text-yellow-200">
              <strong>{t("appeal.noteLabel")}</strong> {t("appeal.footerNote")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
