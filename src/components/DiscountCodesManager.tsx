import React, { useCallback, useEffect, useState } from "react";
import {
  Tag,
  Plus,
  Copy,
  Check,
  Trash2,
  X,
  Loader2,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { showToast } from "./ui/Toast";
import { ConfirmModal } from "./ui/ConfirmModal";

interface DiscountCode {
  id: string;
  code: string;
  course_id: string | null;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  courses?: { title: string } | { title: string }[] | null;
}

interface CourseOption {
  id: string;
  title: string;
}

interface DiscountCodesManagerProps {
  open: boolean;
  onClose: () => void;
  courses: CourseOption[];
}

const inputCls =
  "w-full p-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 rounded-lg text-slate-900 dark:text-slate-100 text-sm placeholder-slate-400 dark:placeholder-slate-500 focus:ring-2 focus:ring-amber-500 dark:focus:ring-amber-400/40 focus:border-amber-500 outline-none transition-all";
const labelCls =
  "block text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5";

const courseTitle = (c: DiscountCode): string => {
  const rel = c.courses;
  if (!rel) return "All courses";
  if (Array.isArray(rel)) return rel[0]?.title || "All courses";
  return rel.title || "All courses";
};

export const DiscountCodesManager: React.FC<DiscountCodesManagerProps> = ({
  open,
  onClose,
  courses,
}) => {
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DiscountCode | null>(null);

  // create form
  const [fCode, setFCode] = useState("");
  const [fCourseId, setFCourseId] = useState("");
  const [fType, setFType] = useState<"percent" | "fixed">("percent");
  const [fValue, setFValue] = useState("");
  const [fMaxUses, setFMaxUses] = useState("");
  const [fExpiresAt, setFExpiresAt] = useState("");

  const loadCodes = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("discount_codes")
      .select("*, courses(title)")
      .order("created_at", { ascending: false });
    if (error) {
      showToast(error.message, "error");
    } else {
      setCodes((data as DiscountCode[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) loadCodes();
  }, [open, loadCodes]);

  const resetForm = () => {
    setFCode("");
    setFCourseId("");
    setFType("percent");
    setFValue("");
    setFMaxUses("");
    setFExpiresAt("");
  };

  const handleCreate = async () => {
    const code = fCode.trim().toUpperCase();
    const value = parseFloat(fValue);
    if (!code) {
      showToast("Enter a discount code", "error");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      showToast("Enter a valid discount value", "error");
      return;
    }
    if (fType === "percent" && value > 100) {
      showToast("Percent discount cannot exceed 100%", "error");
      return;
    }
    const maxUses = fMaxUses.trim() ? parseInt(fMaxUses, 10) : null;
    if (maxUses !== null && (!Number.isFinite(maxUses) || maxUses <= 0)) {
      showToast("Max uses must be a positive number or empty", "error");
      return;
    }

    setCreating(true);
    const { error } = await supabase.from("discount_codes").insert({
      code,
      course_id: fCourseId || null,
      discount_type: fType,
      discount_value: value,
      max_uses: maxUses,
      expires_at: fExpiresAt ? new Date(fExpiresAt).toISOString() : null,
      is_active: true,
    });
    setCreating(false);

    if (error) {
      showToast(
        error.code === "23505"
          ? "This code already exists"
          : `Failed to create code: ${error.message}`,
        "error"
      );
      return;
    }
    showToast(`Code ${code} created`, "success");
    resetForm();
    loadCodes();
  };

  const handleToggle = async (c: DiscountCode) => {
    const { error } = await supabase
      .from("discount_codes")
      .update({ is_active: !c.is_active })
      .eq("id", c.id);
    if (error) {
      showToast(error.message, "error");
      return;
    }
    setCodes((prev) =>
      prev.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x))
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase
      .from("discount_codes")
      .delete()
      .eq("id", deleteTarget.id);
    if (error) {
      showToast(error.message, "error");
      return;
    }
    showToast(`Code ${deleteTarget.code} deleted`, "success");
    setDeleteTarget(null);
    loadCodes();
  };

  const copyCode = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      showToast("Copy failed", "error");
    }
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <div className="bg-white dark:bg-[#131c2e] rounded-2xl shadow-2xl dark:shadow-none max-w-3xl w-full border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="p-6 pb-0">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-sm dark:shadow-none">
                  <Tag className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    Discount Codes
                  </h3>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-300">
                    Coupons students apply at checkout
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all duration-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />
          </div>

          <div className="px-6 pb-6 space-y-6">
            {/* Create form */}
            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.03] p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                New code
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="col-span-2 md:col-span-1">
                  <label className={labelCls}>Code</label>
                  <input
                    value={fCode}
                    onChange={(e) => setFCode(e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono uppercase`}
                    placeholder="RAMADAN30"
                    maxLength={40}
                  />
                </div>
                <div className="col-span-2 md:col-span-1">
                  <label className={labelCls}>Course</label>
                  <select
                    value={fCourseId}
                    onChange={(e) => setFCourseId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">All courses</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Type</label>
                  <select
                    value={fType}
                    onChange={(e) => setFType(e.target.value as "percent" | "fixed")}
                    className={inputCls}
                  >
                    <option value="percent">Percent %</option>
                    <option value="fixed">Fixed EGP</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>
                    Value ({fType === "percent" ? "%" : "EGP"})
                  </label>
                  <input
                    type="number"
                    value={fValue}
                    onChange={(e) => setFValue(e.target.value)}
                    className={inputCls}
                    placeholder={fType === "percent" ? "30" : "100"}
                    min="0"
                    step="0.01"
                  />
                </div>
                <div>
                  <label className={labelCls}>Max uses</label>
                  <input
                    type="number"
                    value={fMaxUses}
                    onChange={(e) => setFMaxUses(e.target.value)}
                    className={inputCls}
                    placeholder="Unlimited"
                    min="1"
                  />
                </div>
                <div className="col-span-2">
                  <label className={labelCls}>Expires at (optional)</label>
                  <input
                    type="datetime-local"
                    value={fExpiresAt}
                    onChange={(e) => setFExpiresAt(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
              <button
                onClick={handleCreate}
                disabled={creating}
                className="w-full py-2.5 rounded-xl text-sm font-black flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm dark:shadow-none transition-all duration-200 disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Create Code
                  </>
                )}
              </button>
            </div>

            {/* Codes list */}
            {loading ? (
              <div className="flex items-center justify-center py-10 gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  Loading codes...
                </span>
              </div>
            ) : codes.length === 0 ? (
              <div className="text-center py-10 border border-dashed border-slate-200 dark:border-white/10 rounded-xl">
                <Tag className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No discount codes yet — create one above
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {codes.map((c) => {
                  const expired =
                    c.expires_at && new Date(c.expires_at).getTime() <= Date.now();
                  const exhausted =
                    c.max_uses != null && c.used_count >= c.max_uses;
                  return (
                    <div
                      key={c.id}
                      className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 transition-colors ${
                        c.is_active && !expired && !exhausted
                          ? "border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.02]"
                          : "border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.01] opacity-70"
                      }`}
                    >
                      <button
                        onClick={() => copyCode(c.code, c.id)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 font-mono text-sm font-black tracking-wider text-slate-800 dark:text-slate-100 hover:border-amber-400 dark:hover:border-amber-400/50 transition-colors"
                        title="Copy code"
                      >
                        {c.code}
                        {copiedId === c.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>

                      <span className="text-xs font-bold px-2 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                        {c.discount_type === "percent"
                          ? `${c.discount_value}% OFF`
                          : `${c.discount_value} EGP OFF`}
                      </span>

                      <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                        {courseTitle(c)}
                      </span>

                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Used: {c.used_count}
                        {c.max_uses != null ? ` / ${c.max_uses}` : ""}
                      </span>

                      {c.expires_at && (
                        <span
                          className={`text-[11px] font-semibold ${
                            expired
                              ? "text-red-500 dark:text-red-400"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {expired ? "Expired " : "Ends "}
                          {new Date(c.expires_at).toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                      )}

                      <div className="flex-1" />

                      <button
                        onClick={() => handleToggle(c)}
                        className={`p-1 rounded-lg transition-colors ${
                          c.is_active
                            ? "text-emerald-500 hover:bg-emerald-500/10"
                            : "text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                        }`}
                        title={c.is_active ? "Deactivate" : "Activate"}
                      >
                        {c.is_active ? (
                          <ToggleRight className="w-5 h-5" />
                        ) : (
                          <ToggleLeft className="w-5 h-5" />
                        )}
                      </button>
                      <button
                        onClick={() => setDeleteTarget(c)}
                        className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                        title="Delete code"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        title="Delete Discount Code"
        message={`Delete code "${deleteTarget?.code}"? Students will no longer be able to use it.`}
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
};
