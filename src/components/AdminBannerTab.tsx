import { useState, useEffect } from "react";
import { Megaphone, Save, Eye, EyeOff, Loader2 } from "lucide-react";
import { useGlobalBanner } from "../hooks/useGlobalBanner";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

export function AdminBannerTab() {
  const { banner, loading, updateBanner } = useGlobalBanner();
  const { displayName } = useAuth();
  const [message, setMessage] = useState("");
  const [isActive, setIsActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  // Sync local state when banner data loads
  useEffect(() => {
    if (banner) {
      setMessage(banner.message || "");
      setIsActive(banner.is_active);
      setHasChanges(false);
    }
  }, [banner]);

  const handleMessageChange = (value: string) => {
    setMessage(value);
    setHasChanges(true);
  };

  const handleToggleActive = () => {
    setIsActive((prev) => !prev);
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!message.trim() && isActive) {
      toast.error("Banner message cannot be empty when active");
      return;
    }

    try {
      setSaving(true);
      await updateBanner({
        message: message.trim(),
        is_active: isActive,
        author_name: displayName || 'mr.mido',
      });
      setHasChanges(false);
      toast.success("Global banner updated successfully");
    } catch (err) {
      toast.error("Failed to update banner");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
          <Megaphone className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">
            Global Announcement Banner
          </h2>
          <p className="text-xs text-slate-400">
            Control the top banner visible across the entire application
          </p>
        </div>
      </div>

      {/* Preview */}
      {isActive && message.trim() && (
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
          <div className="text-xs text-slate-400 mb-2 font-medium uppercase tracking-wider">
            Live Preview
          </div>
          <div className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 border border-indigo-500/30 rounded-xl">
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="font-bold text-sm text-white shrink-0">
                {banner?.author_name || 'mr.mido'}
              </span>
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-white/20 shrink-0">
                <Megaphone className="w-4 h-4 text-white" />
              </div>
              <p className="text-sm font-semibold text-white truncate">
                {message}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm space-y-5">
        {/* Message Input */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Banner Message
          </label>
          <textarea
            value={message}
            onChange={(e) => handleMessageChange(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl text-sm min-h-[80px] resize-none border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition"
            placeholder="Enter announcement message (e.g. Exam schedule updated - check details NOW)"
          />
          <p className="text-xs text-slate-400 mt-1.5">
            Keep it short and impactful. This appears at the very top of every page.
          </p>
        </div>

        {/* Toggle */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex items-center gap-3">
            {isActive ? (
              <Eye className="w-5 h-5 text-purple-600" />
            ) : (
              <EyeOff className="w-5 h-5 text-slate-400" />
            )}
            <div>
              <p className="text-sm font-medium text-slate-700">
                {isActive ? "Banner Active" : "Banner Inactive"}
              </p>
              <p className="text-xs text-slate-400">
                {isActive
                  ? "Students can see the banner right now"
                  : "Banner is hidden from all users"}
              </p>
            </div>
          </div>
          <button
            onClick={handleToggleActive}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-purple-500/40 ${
              isActive
                ? "bg-purple-600"
                : "bg-slate-300"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform duration-300 ${
                isActive ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Save Button */}
        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-400">
            {hasChanges && (
              <span className="text-amber-600">Unsaved changes</span>
            )}
          </div>
          <button
            onClick={handleSave}
            disabled={saving || !hasChanges}
            className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-semibold px-5 py-2.5 rounded-xl shadow-md shadow-purple-100 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "Saving..." : "Save Banner"}
          </button>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-slate-50/40 rounded-2xl p-4 border border-slate-100">
        <div className="flex items-start gap-3">
          <div className="w-2 h-2 rounded-full bg-purple-500 mt-1.5 shrink-0" />
          <div className="text-xs text-slate-500 leading-relaxed">
            <p className="font-medium text-slate-600 mb-1">How it works</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>The banner appears at the very top of the screen across all pages</li>
              <li>Changes take effect in real-time for all connected users</li>
              <li>Students can dismiss the banner locally (it returns on next page load)</li>
              <li>Use for urgent announcements: exam changes, deadlines, emergencies</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
