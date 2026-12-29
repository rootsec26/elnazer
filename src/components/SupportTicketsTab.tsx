import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LifeBuoy,
  Loader2,
  RefreshCw,
  Search,
  Inbox,
  AlertTriangle,
  CreditCard,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Paperclip,
  Send,
  User,
  GraduationCap,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { useLanguage } from "../contexts/LanguageContext";
import {
  adminUpdateSupportTicket,
  categoryLabel,
  fetchAdminSupportTickets,
  getSupportAttachmentUrl,
  statusLabel,
  type AdminSupportTicket,
  type SupportTicketStatus,
} from "../lib/supportTickets";
import { formatEgyptianPhoneForDisplay } from "../lib/egyptianPhone";

type StatusFilter = "all" | SupportTicketStatus;
type CategoryFilter = "all" | string;

const STATUS_FILTERS: { key: StatusFilter; ar: string; en: string }[] = [
  { key: "all", ar: "الكل", en: "All" },
  { key: "open", ar: "مفتوحة", en: "Open" },
  { key: "in_progress", ar: "قيد المراجعة", en: "In progress" },
  { key: "resolved", ar: "تم الحل", en: "Resolved" },
  { key: "closed", ar: "مغلقة", en: "Closed" },
];

const CATEGORY_OPTIONS = [
  { value: "payment", ar: "دفع", en: "Payment" },
  { value: "course", ar: "كورس", en: "Course" },
  { value: "technical", ar: "تقنية", en: "Technical" },
  { value: "account", ar: "حساب", en: "Account" },
  { value: "other", ar: "أخرى", en: "Other" },
];

function statusBadge(status: string, ar: boolean) {
  const map: Record<string, string> = {
    open: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    in_progress: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    resolved: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    closed: "border-white/15 bg-white/[0.05] text-slate-400",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${map[status] ?? map.open}`}>
      {statusLabel(status, ar)}
    </span>
  );
}

function priorityBadge(priority: string, ar: boolean) {
  if (priority !== "high") return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-400/10 px-2 py-0.5 text-[11px] font-bold text-red-300">
      <AlertTriangle className="h-3 w-3" />
      {ar ? "عاجل" : "Urgent"}
    </span>
  );
}

export function SupportTicketsTab() {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [tickets, setTickets] = useState<AdminSupportTicket[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminSupportTicket | null>(null);
  const [reply, setReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null);

  const fetchList = useCallback(async () => {
    try {
      setLoading(true);
      setTickets(await fetchAdminSupportTickets());
    } catch (err: any) {
      console.error(err);
      toast.error(ar ? "فشل تحميل البلاغات" : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const stats = useMemo(() => {
    const all = tickets ?? [];
    return {
      open: all.filter((t) => t.status === "open").length,
      inProgress: all.filter((t) => t.status === "in_progress").length,
      urgentPayments: all.filter((t) => t.priority === "high" && t.status !== "resolved" && t.status !== "closed").length,
      resolved: all.filter((t) => t.status === "resolved" || t.status === "closed").length,
    };
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (tickets ?? []).filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.ticket_number.toLowerCase().includes(q) ||
        (t.student_name ?? "").toLowerCase().includes(q) ||
        (t.student_email ?? "").toLowerCase().includes(q) ||
        (t.student_phone ?? "").includes(q) ||
        t.subject.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, categoryFilter, search]);

  const openDetail = (t: AdminSupportTicket) => {
    setSelected(t);
    setReply(t.admin_reply ?? "");
    setAttachmentUrl(null);
    if (t.attachment_url) {
      void getSupportAttachmentUrl(t.attachment_url).then(setAttachmentUrl);
    }
  };

  const saveTicket = async (newStatus: SupportTicketStatus | null) => {
    if (!selected) return;
    try {
      setSaving(true);
      await adminUpdateSupportTicket(selected.id, newStatus, reply.trim() || null);
      toast.success(ar ? "تم حفظ التذكرة" : "Ticket updated");
      setSelected(null);
      await fetchList();
    } catch (err: any) {
      toast.error(err?.message || (ar ? "فشل الحفظ" : "Save failed"));
    } finally {
      setSaving(false);
    }
  };

  const statCards = [
    { label: ar ? "مفتوحة" : "Open", value: stats.open, icon: Inbox, cls: "text-sky-300 bg-sky-400/10 border-sky-400/20" },
    { label: ar ? "قيد المراجعة" : "In progress", value: stats.inProgress, icon: Clock3, cls: "text-amber-300 bg-amber-400/10 border-amber-400/20" },
    { label: ar ? "مدفوعات عاجلة" : "Urgent payments", value: stats.urgentPayments, icon: CreditCard, cls: "text-red-300 bg-red-400/10 border-red-400/20" },
    { label: ar ? "تم حلها" : "Resolved", value: stats.resolved, icon: CheckCircle2, cls: "text-emerald-300 bg-emerald-400/10 border-emerald-400/20" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-800 dark:text-slate-100">
            <LifeBuoy className="h-5 w-5 text-emerald-500" />
            {ar ? "البلاغات والدعم الفني" : "Support Tickets"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {ar ? "متابعة بلاغات الطلاب والرد عليها" : "Review and reply to student tickets"}
          </p>
        </div>
        <button
          onClick={() => void fetchList()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {ar ? "تحديث" : "Refresh"}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className={`rounded-2xl border p-4 ${s.cls}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold opacity-80">{s.label}</span>
              <s.icon className="h-4 w-4" />
            </div>
            <div className="mt-1 text-2xl font-black">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#131c2e]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ar ? "ابحث برقم التذكرة / اسم الطالب / التليفون..." : "Search ticket # / student / phone..."}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-4 pr-10 text-sm text-slate-800 outline-none transition focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20 dark:border-white/10 dark:bg-[#0E1424] dark:text-slate-100"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 outline-none transition focus:border-emerald-400/50 dark:border-white/10 dark:bg-[#0E1424] dark:text-slate-200"
          >
            <option value="all">{ar ? "كل الأنواع" : "All categories"}</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>{ar ? c.ar : c.en}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setStatusFilter(f.key)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === f.key
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-slate-200 text-slate-500 hover:border-slate-300 dark:border-white/10 dark:text-slate-400"
              }`}
            >
              {ar ? f.ar : f.en}
            </button>
          ))}
        </div>
      </div>

      {/* Tickets */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131c2e]">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-10 w-10 animate-spin text-emerald-500" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            {ar ? "لا توجد بلاغات" : "No tickets"}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {filtered.map((t) => (
              <button
                key={t.id}
                onClick={() => openDetail(t)}
                className="flex w-full flex-col gap-2 px-4 py-3.5 text-start transition hover:bg-slate-50 dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-emerald-600 dark:text-emerald-300" dir="ltr">{t.ticket_number}</span>
                      {statusBadge(t.status, ar)}
                      {priorityBadge(t.priority, ar)}
                    </div>
                    <p className="mt-1 truncate text-sm font-bold text-slate-800 dark:text-slate-100">{t.subject}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {categoryLabel(t.category, ar)} · {new Date(t.created_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 sm:w-56 sm:shrink-0 sm:flex-col sm:items-end sm:gap-0.5">
                  <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                    <User className="h-3.5 w-3.5" />
                    {t.student_name || t.student_email || "—"}
                  </span>
                  {t.student_phone && (
                    <span dir="ltr" className="font-mono">{formatEgyptianPhoneForDisplay(t.student_phone)}</span>
                  )}
                  {t.academic_level && (
                    <span className="flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5" />
                      {t.academic_level}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div
            className="flex max-h-[90vh] w-full max-w-[600px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0E1424] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-black text-emerald-300" dir="ltr">{selected.ticket_number}</span>
                  {statusBadge(selected.status, ar)}
                  {priorityBadge(selected.priority, ar)}
                </div>
                <h3 className="mt-1 text-base font-bold text-white">{selected.subject}</h3>
              </div>
              <button onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Student info */}
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{ar ? "الطالب" : "Student"}</p>
                  <p className="mt-0.5 font-bold text-slate-100">{selected.student_name || "—"}</p>
                  <p className="text-xs text-slate-400" dir="ltr">{selected.student_email}</p>
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{ar ? "التواصل" : "Contact"}</p>
                  <p className="mt-0.5 font-mono text-xs text-slate-200" dir="ltr">
                    {selected.student_phone ? formatEgyptianPhoneForDisplay(selected.student_phone) : "—"}
                  </p>
                  {selected.academic_level && <p className="text-xs text-slate-400">{selected.academic_level}</p>}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {categoryLabel(selected.category, ar)} · {new Date(selected.created_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                </p>
                <p className="text-sm leading-6 text-slate-200">{selected.description}</p>
                {selected.page_url && (
                  <a
                    href={selected.page_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sky-300 hover:underline"
                    dir="ltr"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {selected.page_url}
                  </a>
                )}
                {selected.attachment_url && (
                  <div className="mt-3">
                    {attachmentUrl ? (
                      selected.attachment_url.toLowerCase().endsWith(".pdf") ? (
                        <a href={attachmentUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300 hover:underline">
                          <Paperclip className="h-3.5 w-3.5" /> {ar ? "فتح المرفق (PDF)" : "Open attachment (PDF)"}
                        </a>
                      ) : (
                        <a href={attachmentUrl} target="_blank" rel="noreferrer">
                          <img src={attachmentUrl} alt="" className="max-h-56 rounded-xl border border-white/10 object-cover" />
                        </a>
                      )
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {ar ? "جاري تحميل المرفق..." : "Loading attachment..."}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Reply */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-400">{ar ? "رد الإدارة (يظهر للطالب فوراً)" : "Admin reply (shown to student instantly)"}</label>
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder={ar ? "اكتب ردك على بلاغ الطالب..." : "Write your reply to the student..."}
                  className="w-full resize-none rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 px-5 py-4">
              {selected.status !== "in_progress" && selected.status !== "closed" && (
                <button
                  onClick={() => void saveTicket("in_progress")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-400/20 disabled:opacity-50"
                >
                  <Clock3 className="h-3.5 w-3.5" />
                  {ar ? "قيد المراجعة" : "In progress"}
                </button>
              )}
              {selected.status !== "resolved" && selected.status !== "closed" && (
                <button
                  onClick={() => void saveTicket("resolved")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {ar ? "تم الحل" : "Resolve"}
                </button>
              )}
              {selected.status !== "closed" && (
                <button
                  onClick={() => void saveTicket("closed")}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/10 disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  {ar ? "إغلاق" : "Close"}
                </button>
              )}
              <button
                onClick={() => void saveTicket(null)}
                disabled={saving || (!reply.trim() && !selected.admin_reply)}
                className="ms-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 px-4 py-2 text-xs font-black text-[#1a1206] transition hover:brightness-110 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {ar ? "حفظ الرد" : "Save reply"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
