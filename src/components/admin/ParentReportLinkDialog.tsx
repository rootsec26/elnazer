import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  X, Copy, Check, MessageCircle, Loader2, AlertTriangle,
  Link2, Trash2, ExternalLink,
} from "lucide-react";

export interface ParentReportLinkRow {
  id: string;
  student_id: string;
  label: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  last_viewed_at: string | null;
  view_count: number;
}

interface Props {
  open: boolean;
  onClose: () => void;
  studentId: string;
  studentDisplayName: string;
  activeLink: ParentReportLinkRow | null;
  onChanged: () => void;
}

interface CreatedLink {
  token: string;
  linkId: string;
  expiresAt: string;
}

function getReportBaseUrl(): { base: string; devFallback: boolean; missing: boolean } {
  const envBase = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)
    ?.trim()
    .replace(/\/+$/, "");
  if (envBase) return { base: envBase, devFallback: false, missing: false };
  if (import.meta.env.DEV) {
    return { base: window.location.origin, devFallback: true, missing: false };
  }
  return { base: "", devFallback: false, missing: true };
}

function normalizeEgyptianPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (/^01[0-9]{9}$/.test(digits)) return "20" + digits.slice(1);
  if (/^20[0-9]{10}$/.test(digits)) return digits;
  return null;
}

export function ParentReportLinkDialog({
  open, onClose, studentId, studentDisplayName, activeLink, onChanged,
}: Props) {
  const { t } = useLanguage();
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState<"create" | "force" | "revoke" | null>(null);
  const [created, setCreated] = useState<CreatedLink | null>(null);
  const [needsForce, setNeedsForce] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { base, devFallback, missing } = useMemo(getReportBaseUrl, []);

  const studentFirstName = useMemo(() => {
    const fromLabel = label.trim().split(/\s+/)[0];
    if (fromLabel) return fromLabel;
    return studentDisplayName.trim().split(/\s+/)[0] || t("parentReport.studentFallback");
  }, [label, studentDisplayName, t]);

  useEffect(() => {
    if (open) {
      setLabel(studentDisplayName.trim().split(/\s+/)[0] || "");
      setCreated(null);
      setNeedsForce(false);
      setConfirmRevoke(false);
      setPhone("");
      setCopied(false);
      setError(null);
      setNotice(null);
    }
  }, [open, studentDisplayName]);

  if (!open) return null;

  const reportUrl = created ? `${base}/parent-report/${created.token}` : null;

  const handleCreate = async (force: boolean) => {
    setBusy(force ? "force" : "create");
    setError(null);
    setNotice(null);
    try {
      const { data, error: rpcError } = await supabase.rpc("create_parent_report_link", {
        p_student_id: studentId,
        p_label: label.trim() || null,
        p_force: force,
      });
      if (rpcError) throw rpcError;

      if (data?.ok === false) {
        if (data.error === "active_link_exists") {
          setNeedsForce(true);
          return;
        }
        setError(t("parentReportAdmin.errorGeneric"));
        return;
      }

      setCreated({
        token: data.token,
        linkId: data.link_id,
        expiresAt: data.expires_at,
      });
      onChanged();
    } catch {
      setError(t("parentReportAdmin.errorGeneric"));
    } finally {
      setBusy(null);
    }
  };

  const handleRevoke = async () => {
    const linkId = created?.linkId ?? activeLink?.id;
    if (!linkId) return;
    setBusy("revoke");
    setError(null);
    try {
      const { data, error: rpcError } = await supabase.rpc("revoke_parent_report_link", {
        p_link_id: linkId,
      });
      if (rpcError) throw rpcError;
      if (data?.ok !== true) {
        setError(t("parentReportAdmin.revokeFailed"));
        return;
      }
      setNotice(t("parentReportAdmin.revoked"));
      setConfirmRevoke(false);
      setCreated(null);
      onChanged();
    } catch {
      setError(t("parentReportAdmin.errorGeneric"));
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    if (!reportUrl) return;
    try {
      await navigator.clipboard.writeText(reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t("parentReportAdmin.errorGeneric"));
    }
  };

  const normalizedPhone = normalizeEgyptianPhone(phone);
  const waMessage = reportUrl
    ? `تقرير تقدم ${studentFirstName} على منصة الناظر: ${reportUrl}`
    : "";
  const waUrl = normalizedPhone && reportUrl
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(waMessage)}`
    : null;

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat("ar-EG", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "short",
      day: "numeric",
    }),
    []
  );
  const fmtDate = (d: string | null) => (d ? dateFmt.format(new Date(d)) : "—");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white rounded-t-2xl">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-amber-600" />
            <h3 className="text-lg font-bold text-slate-900">{t("parentReportAdmin.dialogTitle")}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {missing && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              {t("parentReportAdmin.noUrlError")}
            </div>
          )}
          {devFallback && !missing && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("parentReportAdmin.devUrlWarning")}</span>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">{notice}</div>
          )}

          {created && reportUrl ? (
            /* ── Success: link shown ONCE ─────────────────────────── */
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t("parentReportAdmin.onceWarning")}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                  {t("parentReportAdmin.linkLabel")}
                </label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={reportUrl}
                    dir="ltr"
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm font-mono text-slate-800"
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? t("parentReportAdmin.copied") : t("parentReportAdmin.copy")}
                  </button>
                </div>
                <p className="text-xs text-slate-500 mt-1.5">
                  {t("parentReportAdmin.expiresOn")}: {fmtDate(created.expiresAt)}
                </p>
              </div>

              {/* WhatsApp */}
              <div className="border-t border-slate-200 pt-5">
                <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-3">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  {t("parentReportAdmin.whatsappTitle")}
                </h4>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  {t("parentReportAdmin.phoneLabel")}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  placeholder="01xxxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                />
                {phone.trim() && !normalizedPhone && (
                  <p className="text-xs text-red-600 mt-1">{t("parentReportAdmin.phoneInvalid")}</p>
                )}
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {t("parentReportAdmin.sendWhatsApp")}
                  </a>
                )}
              </div>

              {/* Revoke the just-created link */}
              <div className="border-t border-slate-200 pt-4">
                {confirmRevoke ? (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-red-700 flex-1">{t("parentReportAdmin.revokeConfirm")}</span>
                    <button
                      onClick={handleRevoke}
                      disabled={busy === "revoke"}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {busy === "revoke" ? <Loader2 className="w-4 h-4 animate-spin" /> : t("parentReportAdmin.revoke")}
                    </button>
                    <button
                      onClick={() => setConfirmRevoke(false)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold"
                    >
                      {t("parentReportAdmin.cancel")}
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmRevoke(true)}
                    className="inline-flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700 font-medium"
                  >
                    <Trash2 className="w-4 h-4" />
                    {t("parentReportAdmin.revoke")}
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* ── Manage: status + create ──────────────────────────── */
            <div className="space-y-5">
              {activeLink && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-1.5">
                  <div className="font-semibold text-emerald-700">{t("parentReportAdmin.badgeActive")}</div>
                  <div className="text-slate-600">
                    {t("parentReportAdmin.expiresOn")}: {fmtDate(activeLink.expires_at)}
                  </div>
                  <div className="text-slate-600">
                    {t("parentReportAdmin.lastViewed")}: {fmtDate(activeLink.last_viewed_at)}
                  </div>
                  <div className="text-slate-600">
                    {t("parentReportAdmin.views")}: {activeLink.view_count}
                  </div>
                  <div className="pt-2">
                    {confirmRevoke ? (
                      <div className="flex items-center gap-2">
                        <span className="text-red-700 flex-1">{t("parentReportAdmin.revokeConfirm")}</span>
                        <button
                          onClick={handleRevoke}
                          disabled={busy === "revoke"}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-60"
                        >
                          {busy === "revoke" ? <Loader2 className="w-4 h-4 animate-spin" /> : t("parentReportAdmin.revoke")}
                        </button>
                        <button
                          onClick={() => setConfirmRevoke(false)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold"
                        >
                          {t("parentReportAdmin.cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmRevoke(true)}
                        className="inline-flex items-center gap-1.5 text-red-600 hover:text-red-700 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t("parentReportAdmin.revoke")}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                  {t("parentReportAdmin.labelField")}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={t("parentReportAdmin.labelPlaceholder")}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                />
                <p className="text-xs text-slate-500 mt-1">{t("parentReportAdmin.labelHint")}</p>
              </div>

              {needsForce && (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-3">
                  <p>{t("parentReportAdmin.forceWarning")}</p>
                  <button
                    onClick={() => handleCreate(true)}
                    disabled={busy !== null}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-60 transition-colors"
                  >
                    {busy === "force" && <Loader2 className="w-4 h-4 animate-spin" />}
                    {t("parentReportAdmin.confirmForce")}
                  </button>
                </div>
              )}

              <button
                onClick={() => handleCreate(false)}
                disabled={busy !== null || missing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-50 transition-colors"
              >
                {busy === "create" && <Loader2 className="w-4 h-4 animate-spin" />}
                {activeLink ? t("parentReportAdmin.createNewBtn") : t("parentReportAdmin.createBtn")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
