import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { ConfirmModal } from "./ui/ConfirmModal";
import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock3,
  Copy,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatEgyptianPhoneForDisplay, normalizeEgyptianPhone } from "../lib/egyptianPhone";

type Status = "pending" | "active" | "rejected" | "suspended";
type Tab = "all" | Status;

interface ActivationRow {
  id: string;
  email: string | null;
  full_name: string | null;
  academic_level: string | null;
  account_status: Status;
  student_phone: string | null;
  parent_phone: string | null;
  verification_code: string | null;
  student_phone_verified: boolean;
  parent_phone_verified: boolean;
  admin_notes: string | null;
  activated_at: string | null;
  activation_created_at: string | null;
  created_at: string;
}

interface ListResponse {
  rows: ActivationRow[];
  total: number;
  page: number;
  page_size: number;
  counts: Record<Tab, number>;
}

const TABS: { key: Tab; ar: string; en: string }[] = [
  { key: "pending", ar: "قيد المراجعة", en: "Pending" },
  { key: "active", ar: "مفعّل", en: "Active" },
  { key: "rejected", ar: "مرفوض", en: "Rejected" },
  { key: "suspended", ar: "موقوف", en: "Suspended" },
  { key: "all", ar: "الكل", en: "All" },
];

function waLink(phone: string | null) {
  const normalized = normalizeEgyptianPhone(phone);
  if (!normalized) return "";
  const international = normalized.startsWith("20") ? normalized : `20${normalized.replace(/^0+/, "")}`;
  return `https://wa.me/${international}`;
}

export function ActivationRequestsTab() {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [data, setData] = useState<ListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("pending");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [editRow, setEditRow] = useState<ActivationRow | null>(null);
  const [editStudentPhone, setEditStudentPhone] = useState("");
  const [editParentPhone, setEditParentPhone] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  const fetchList = useCallback(async () => {
    try {
      setLoading(true);
      const { data: res, error } = await supabase.rpc("admin_activation_list", {
        p_tab: tab,
        p_search: debouncedSearch,
        p_page: page,
        p_page_size: pageSize,
      });
      if (error) throw error;
      const parsed = (res ?? { rows: [], total: 0, page: 1, page_size: pageSize, counts: {} }) as ListResponse;
      setData(parsed);
      setSelected(new Set());
    } catch (err: any) {
      console.error(err);
      toast.error(ar ? "فشل تحميل طلبات التفعيل" : "Failed to load activation requests");
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedSearch, page, pageSize, ar]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(ok);
    } catch {
      toast.error(ar ? "تعذر النسخ" : "Copy failed");
    }
  };

  const runAction = async (id: string | null, fn: () => any, success: string) => {
    try {
      setBusyId(id);
      const res = await fn();
      const data = res?.data;
      if (res?.error) throw res.error;
      if (data && data.success === false) throw new Error(data.message || "Action failed");
      toast.success(success);
      await fetchList();
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("activation_requires_verified_phones")) {
        toast.error(ar ? "لازم تتأكد الأرقام الأول أو استخدم التفعيل الإجباري" : "Verify phones first or use forced activation");
      } else {
        toast.error(msg || (ar ? "فشلت العملية" : "Action failed"));
      }
    } finally {
      setBusyId(null);
      setConfirm(null);
    }
  };

  const toggleVerified = (row: ActivationRow, phoneType: "student" | "parent") => {
    const current = phoneType === "student" ? row.student_phone_verified : row.parent_phone_verified;
    const next = !current;
    void runAction(
      row.id,
      () => supabase.rpc("admin_activation_set_phone_verified", {
        p_student_id: row.id,
        p_phone_type: phoneType,
        p_verified: next,
      }),
      next ? (ar ? "تم تأكيد الرقم" : "Phone verified") : (ar ? "تم إلغاء تأكيد الرقم" : "Phone unverified")
    );
  };

  const setStatus = (row: ActivationRow, status: Status, notes: string | null = null, force = false) => {
    void runAction(
      row.id,
      () => supabase.rpc("admin_activation_set_status", {
        p_student_id: row.id,
        p_status: status,
        p_notes: notes,
        p_force: force,
      }),
      ar ? "تم تحديث الحالة" : "Status updated"
    );
  };

  const askNoteAndSetStatus = (row: ActivationRow, status: Exclude<Status, "active">) => {
    const note = window.prompt(ar ? "ملاحظة اختيارية:" : "Optional note:", "");
    if (note === null) return;
    setStatus(row, status, note.trim() || null);
  };

  const activateRow = (row: ActivationRow) => {
    const both = row.student_phone_verified && row.parent_phone_verified;
    if (both) {
      setStatus(row, "active");
      return;
    }
    setConfirm({
      title: ar ? "تفعيل إجباري" : "Force activation",
      message: ar ? "الأرقام مش كلها متأكدة. متأكد إنك عايز تفعيل الحساب؟" : "Not all phones are verified. Are you sure you want to activate anyway?",
      onConfirm: async () => {
        await runAction(row.id, () => supabase.rpc("admin_activation_set_status", {
          p_student_id: row.id,
          p_status: "active",
          p_notes: null,
          p_force: true,
        }), ar ? "تم تفعيل الحساب" : "Account activated");
      },
    });
  };

  const regenerate = (row: ActivationRow) => {
    void runAction(row.id, () => supabase.rpc("admin_activation_regenerate_code", { p_student_id: row.id }), ar ? "تم توليد كود جديد" : "New code generated");
  };

  const bulkActivate = () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setConfirm({
      title: ar ? "تفعيل جماعي" : "Bulk activate",
      message: ar ? `هيتم تفعيل ${ids.length} حساب اللي أرقامهم متأكدة. الباقي هيتخطى.` : `Verified accounts among ${ids.length} selected will be activated. Others will be skipped.`,
      onConfirm: async () => {
        try {
          setBulkBusy(true);
          const { data, error } = await supabase.rpc("admin_activation_bulk_activate", { p_student_ids: ids });
          if (error) throw error;
          const activated = Array.isArray(data?.activated) ? data.activated.length : 0;
          const skipped = Array.isArray(data?.skipped) ? data.skipped.length : 0;
          toast.success(ar ? `تم تفعيل ${activated} وتخطي ${skipped}` : `Activated ${activated}, skipped ${skipped}`);
          await fetchList();
        } catch (err: any) {
          toast.error(err?.message || (ar ? "فشل التفعيل الجماعي" : "Bulk activation failed"));
        } finally {
          setBulkBusy(false);
          setConfirm(null);
        }
      },
    });
  };

  const savePhones = async () => {
    if (!editRow) return;
    try {
      setSavingEdit(true);
      const { error } = await supabase.rpc("admin_activation_update_phones", {
        p_student_id: editRow.id,
        p_student_phone: editStudentPhone,
        p_parent_phone: editParentPhone,
      });
      if (error) throw error;
      toast.success(ar ? "تم تحديث الأرقام وإلغاء تأكيدها" : "Phones updated and verification reset");
      setEditRow(null);
      await fetchList();
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("invalid_student_phone") || msg.includes("invalid_parent_phone")) toast.error(ar ? "رقم غير صحيح" : "Invalid phone");
      else if (msg.includes("student_phone_taken")) toast.error(ar ? "رقم الطالب مستخدم" : "Student phone taken");
      else if (msg.includes("phones_must_differ")) toast.error(ar ? "الرقمين لازم يكونوا مختلفين" : "Phones must differ");
      else toast.error(msg || (ar ? "فشل تحديث الأرقام" : "Failed to update phones"));
    } finally {
      setSavingEdit(false);
    }
  };

  const rows = data?.rows ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const counts = data?.counts ?? { all: 0, pending: 0, active: 0, rejected: 0, suspended: 0 };

  const statusBadge = (status: Status) => {
    const map: Record<Status, { ar: string; en: string; cls: string }> = {
      pending: { ar: "قيد المراجعة", en: "Pending", cls: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30" },
      active: { ar: "مفعّل", en: "Active", cls: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30" },
      rejected: { ar: "مرفوض", en: "Rejected", cls: "bg-red-100 text-red-800 border-red-200 dark:bg-red-500/15 dark:text-red-200 dark:border-red-500/30" },
      suspended: { ar: "موقوف", en: "Suspended", cls: "bg-slate-200 text-slate-800 border-slate-300 dark:bg-white/10 dark:text-slate-200 dark:border-white/15" },
    };
    const s = map[status];
    return <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${s.cls}`}>{ar ? s.ar : s.en}</span>;
  };

  const phoneCell = (row: ActivationRow, type: "student" | "parent") => {
    const phone = type === "student" ? row.student_phone : row.parent_phone;
    const verified = type === "student" ? row.student_phone_verified : row.parent_phone_verified;
    const label = type === "student" ? (ar ? "طالب" : "Student") : (ar ? "ولي أمر" : "Parent");
    const link = waLink(phone);
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400">{label}</span>
          <button
            type="button"
            onClick={() => verified ? toggleVerified(row, type) : toggleVerified(row, type)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
              verified
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            }`}
            title={verified ? (ar ? "إلغاء التأكيد" : "Unverify") : (ar ? "تأكيد الرقم" : "Verify")}
          >
            {verified ? <CheckCircle2 className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
            {verified ? "✓" : "⏳"}
          </button>
        </div>
        <div className="flex items-center gap-1.5" dir="ltr">
          <span className="font-mono text-xs text-slate-700 dark:text-slate-200">{phone ? formatEgyptianPhoneForDisplay(phone) : "—"}</span>
          {phone && (
            <>
              <button type="button" onClick={() => copy(phone, ar ? "تم نسخ الرقم" : "Phone copied")} className="text-slate-400 hover:text-blue-600" title={ar ? "نسخ" : "Copy"}>
                <Copy className="h-3.5 w-3.5" />
              </button>
              <a href={link} target="_blank" rel="noreferrer" className="text-emerald-600 hover:text-emerald-700" title={ar ? "واتساب" : "WhatsApp"}>
                <MessageCircle className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">{ar ? "طلبات التفعيل" : "Activation Requests"}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">{ar ? "مراجعة أرقام الطلاب وأولياء الأمور وتفعيل الحسابات يدوياً" : "Review student/parent phones and activate accounts manually"}</p>
        </div>
        <button onClick={fetchList} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-300">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {ar ? "تحديث" : "Refresh"}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder={ar ? "ابحث بالاسم / رقم / كود..." : "Search name / phone / code..."}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] py-2.5 pl-4 pr-10 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); setPage(1); }}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                tab === t.key
                  ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400/50 dark:bg-blue-500/10 dark:text-blue-300"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 dark:border-white/10 dark:text-slate-400"
              }`}
            >
              {ar ? t.ar : t.en} <span className="opacity-70">({counts[t.key] ?? 0})</span>
            </button>
          ))}
          <button
            onClick={bulkActivate}
            disabled={bulkBusy || selected.size === 0}
            className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {bulkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
            {ar ? `تفعيل المحدد (${selected.size})` : `Activate selected (${selected.size})`}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e]">
        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="h-10 w-10 animate-spin text-amber-500" /></div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">{ar ? "لا توجد طلبات" : "No requests"}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-slate-50 dark:bg-white/[0.03] text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-3 text-start"><input type="checkbox" onChange={(e) => setSelected(e.target.checked ? new Set(rows.map(r => r.id)) : new Set())} /></th>
                  <th className="px-3 py-3 text-start">{ar ? "الطالب" : "Student"}</th>
                  <th className="px-3 py-3 text-start">{ar ? "رقم الطالب" : "Student phone"}</th>
                  <th className="px-3 py-3 text-start">{ar ? "رقم ولي الأمر" : "Parent phone"}</th>
                  <th className="px-3 py-3 text-start">{ar ? "الكود" : "Code"}</th>
                  <th className="px-3 py-3 text-start">{ar ? "الحالة" : "Status"}</th>
                  <th className="px-3 py-3 text-start">{ar ? "إجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {rows.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-3 py-3"><input type="checkbox" checked={selected.has(row.id)} onChange={(e) => { const next = new Set(selected); if (e.target.checked) { next.add(row.id); } else { next.delete(row.id); } setSelected(next); }} /></td>
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800 dark:text-slate-100">{row.full_name || row.email || "—"}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400" dir="ltr">{row.email}</div>
                      <div className="text-[11px] text-slate-400">{new Date(row.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}</div>
                    </td>
                    <td className="px-3 py-3">{phoneCell(row, "student")}</td>
                    <td className="px-3 py-3">{phoneCell(row, "parent")}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <span className="font-mono text-sm font-black tracking-widest text-slate-800 dark:text-slate-100">{row.verification_code || "—"}</span>
                        {row.verification_code && <button type="button" onClick={() => copy(row.verification_code || "", ar ? "تم نسخ الكود" : "Code copied")} className="text-slate-400 hover:text-blue-600"><Copy className="h-3.5 w-3.5" /></button>}
                      </div>
                    </td>
                    <td className="px-3 py-3">{statusBadge(row.account_status)}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button disabled={busyId === row.id} onClick={() => activateRow(row)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"><ShieldCheck className="h-3 w-3" />{ar ? "تفعيل" : "Activate"}</button>
                        {row.account_status !== "rejected" && <button disabled={busyId === row.id} onClick={() => askNoteAndSetStatus(row, "rejected")} className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"><XCircle className="h-3 w-3" />{ar ? "رفض" : "Reject"}</button>}
                        {row.account_status !== "suspended" && row.account_status !== "rejected" && <button disabled={busyId === row.id} onClick={() => askNoteAndSetStatus(row, "suspended")} className="inline-flex items-center gap-1 rounded-lg bg-slate-600 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"><Ban className="h-3 w-3" />{ar ? "إيقاف" : "Suspend"}</button>}
                        {(row.account_status === "rejected" || row.account_status === "suspended") && <button disabled={busyId === row.id} onClick={() => setStatus(row, "pending")} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"><Clock3 className="h-3 w-3" />{ar ? "إعادة مراجعة" : "Re-review"}</button>}
                        <button disabled={busyId === row.id} onClick={() => { setEditRow(row); setEditStudentPhone(row.student_phone || ""); setEditParentPhone(row.parent_phone || ""); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 disabled:opacity-50"><Pencil className="h-3 w-3" />{ar ? "أرقام" : "Phones"}</button>
                        <button disabled={busyId === row.id} onClick={() => regenerate(row)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 disabled:opacity-50"><BadgeCheck className="h-3 w-3" />{ar ? "كود" : "Code"}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 dark:border-white/[0.06] px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
          <span>{ar ? `إجمالي ${data?.total ?? 0}` : `${data?.total ?? 0} total`}</span>
          <div className="flex items-center gap-2">
            <button disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))} className="rounded-lg border border-slate-200 dark:border-white/10 px-3 py-1 disabled:opacity-40">{ar ? "السابق" : "Prev"}</button>
            <span>{page} / {totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="rounded-lg border border-slate-200 dark:border-white/10 px-3 py-1 disabled:opacity-40">{ar ? "التالي" : "Next"}</button>
          </div>
        </div>
      </div>

      {confirm && (
        <ConfirmModal
          isOpen={!!confirm}
          title={confirm.title}
          message={confirm.message}
          confirmLabel={ar ? "تأكيد" : "Confirm"}
          cancelLabel={ar ? "إلغاء" : "Cancel"}
          onConfirm={async () => { await confirm.onConfirm(); }}
          onCancel={() => setConfirm(null)}
          variant="warning"
        />
      )}

      {editRow && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 p-4" onClick={() => !savingEdit && setEditRow(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#131c2e] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{ar ? "تعديل الأرقام" : "Edit phones"}</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{ar ? "تعديل أي رقم هيلغي تأكيده تلقائياً." : "Editing any phone resets its verification."}</p>
            <div className="mt-4 space-y-3">
              <input value={editStudentPhone} onChange={(e) => setEditStudentPhone(e.target.value)} placeholder={ar ? "رقم الطالب" : "Student phone"} className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-3 py-2.5 text-sm" dir="ltr" />
              <input value={editParentPhone} onChange={(e) => setEditParentPhone(e.target.value)} placeholder={ar ? "رقم ولي الأمر" : "Parent phone"} className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-3 py-2.5 text-sm" dir="ltr" />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditRow(null)} disabled={savingEdit} className="rounded-xl border border-slate-200 dark:border-white/10 px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-300">{ar ? "إلغاء" : "Cancel"}</button>
              <button onClick={savePhones} disabled={savingEdit} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : (ar ? "حفظ" : "Save")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
