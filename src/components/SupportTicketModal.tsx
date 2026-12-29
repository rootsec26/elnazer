import { useCallback, useEffect, useRef, useState } from "react";
import {
  X,
  LifeBuoy,
  PlusCircle,
  Inbox,
  Loader2,
  Paperclip,
  Trash2,
  ExternalLink,
  CheckCircle2,
  FileText,
  CreditCard,
  BookOpen,
  Wrench,
  UserCircle,
  MessageCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import {
  SUPPORT_CATEGORIES,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_TYPES,
  categoryLabel,
  createSupportTicket,
  fetchMySupportTickets,
  getSupportAttachmentUrl,
  statusLabel,
  uploadSupportAttachment,
  type SupportTicket,
  type SupportTicketCategory,
} from "../lib/supportTickets";

interface SupportTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_ICONS = {
  payment: CreditCard,
  course: BookOpen,
  technical: Wrench,
  account: UserCircle,
  other: MessageCircle,
} as const;

const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-emerald-400/50 focus:ring-2 focus:ring-emerald-400/20";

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

export function SupportTicketModal({ isOpen, onClose }: SupportTicketModalProps) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const [tab, setTab] = useState<"new" | "mine">("new");
  const [category, setCategory] = useState<SupportTicketCategory | null>(null);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successTicket, setSuccessTicket] = useState<SupportTicket | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[] | null>(null);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadTickets = useCallback(async () => {
    if (!user) return;
    setTicketsLoading(true);
    try {
      setTickets(await fetchMySupportTickets(user.id));
    } catch {
      toast.error(ar ? "فشل تحميل بلاغاتك" : "Failed to load your tickets");
    } finally {
      setTicketsLoading(false);
    }
  }, [user, ar]);

  useEffect(() => {
    if (isOpen && tab === "mine") void loadTickets();
  }, [isOpen, tab, loadTickets]);

  // Resolve signed URLs for attachments lazily per open ticket.
  useEffect(() => {
    if (!openTicketId) return;
    const ticket = tickets?.find((t) => t.id === openTicketId);
    if (!ticket?.attachment_url || attachmentUrls[ticket.id]) return;
    void getSupportAttachmentUrl(ticket.attachment_url).then((url) => {
      if (url) setAttachmentUrls((prev) => ({ ...prev, [ticket.id]: url }));
    });
  }, [openTicketId, tickets, attachmentUrls]);

  const resetForm = () => {
    setCategory(null);
    setSubject("");
    setDescription("");
    setFile(null);
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setSuccessTicket(null);
  };

  const handleClose = () => {
    resetForm();
    setTab("new");
    onClose();
  };

  const pickFile = (f: File | null) => {
    if (!f) return;
    if (f.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
      toast.error(ar ? "حجم الملف أكبر من 5 ميجا" : "File exceeds 5 MB");
      return;
    }
    if (!SUPPORT_ATTACHMENT_TYPES.includes(f.type)) {
      toast.error(ar ? "نوع الملف غير مدعوم (صورة أو PDF فقط)" : "Unsupported file type (image or PDF only)");
      return;
    }
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(f);
    setFilePreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
  };

  const handleSubmit = async () => {
    if (!user || !category) return;
    if (subject.trim().length < 3) {
      toast.error(ar ? "اكتب عنواناً مختصراً (3 أحرف على الأقل)" : "Enter a short subject (min 3 chars)");
      return;
    }
    if (description.trim().length < 10) {
      toast.error(ar ? "اكتب تفاصيل المشكلة (10 أحرف على الأقل)" : "Describe the issue (min 10 chars)");
      return;
    }
    setSubmitting(true);
    try {
      let attachmentPath: string | null = null;
      if (file) attachmentPath = await uploadSupportAttachment(user.id, file);
      const ticket = await createSupportTicket({
        userId: user.id,
        category,
        subject,
        description,
        attachmentPath,
        pageUrl: window.location.href,
      });
      setSuccessTicket(ticket);
      toast.success(ar ? "تم إرسال البلاغ بنجاح" : "Ticket submitted");
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("support_ticket_rate_limit")) {
        toast.error(ar ? "أرسلت بلاغات كثيرة lately — جرب بكرة" : "Too many tickets recently — try again tomorrow");
      } else {
        toast.error(msg || (ar ? "فشل إرسال البلاغ" : "Failed to submit ticket"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={handleClose}>
      <div
        className="flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0E1424] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{ar ? "الدعم الفني" : "Support"}</h2>
              <p className="text-xs text-slate-400">{ar ? "بلاغات ومشاكل المنصة" : "Platform issues & tickets"}</p>
            </div>
          </div>
          <button onClick={handleClose} className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-white/10 px-5 py-3">
          {(
            [
              { key: "new", ar: "بلاغ جديد", en: "New ticket", icon: PlusCircle },
              { key: "mine", ar: "بلاغاتي", en: "My tickets", icon: Inbox },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                tab === t.key
                  ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
                  : "border-white/10 text-slate-400 hover:border-white/20 hover:text-slate-200"
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {ar ? t.ar : t.en}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "new" ? (
            successTicket ? (
              <div className="flex flex-col items-center gap-4 py-8 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div>
                  <p className="text-lg font-bold text-white">{ar ? "تم استلام بلاغك" : "Ticket received"}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {ar ? "رقم التذكرة الخاص بك:" : "Your ticket number:"}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.08] px-6 py-3" dir="ltr">
                  <span className="font-mono text-2xl font-black tracking-widest text-emerald-300">
                    {successTicket.ticket_number}
                  </span>
                </div>
                <p className="max-w-xs text-xs leading-5 text-slate-400">
                  {ar
                    ? "فريق الدعم هيراجع بلاغك ويرد عليك من صفحة «بلاغاتي» — هيوصلك إشعار عند الرد."
                    : "Our team will review it and reply from the My tickets tab — you'll be notified."}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => { setSuccessTicket(null); setTab("mine"); void loadTickets(); }}
                    className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-bold text-slate-200 transition hover:bg-white/10"
                  >
                    {ar ? "عرض بلاغاتي" : "View my tickets"}
                  </button>
                  <button
                    onClick={resetForm}
                    className="rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 px-4 py-2 text-sm font-bold text-[#1a1206] transition hover:brightness-110"
                  >
                    {ar ? "بلاغ جديد" : "New ticket"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    {ar ? "نوع المشكلة" : "Issue type"}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SUPPORT_CATEGORIES.map((c) => {
                      const CatIcon = CATEGORY_ICONS[c.icon];
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() => setCategory(c.value)}
                          className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-center transition ${
                            category === c.value
                              ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-200"
                              : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]"
                          }`}
                        >
                          <CatIcon className="h-5 w-5" />
                          <span className="text-[11px] font-bold leading-4">{ar ? c.ar : c.en}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-400">{ar ? "عنوان مختصر" : "Subject"}</label>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    maxLength={160}
                    placeholder={ar ? "مثال: لم أستطع الدفع بالكارت" : "e.g. Payment failed on card"}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-400">{ar ? "تفاصيل المشكلة" : "Details"}</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={5}
                    maxLength={4000}
                    placeholder={ar ? "اشرح المشكلة بالتفصيل — متى حصلت، وماذا كنت تفعل..." : "Describe what happened, when, and what you were doing..."}
                    className={`${inputCls} resize-none`}
                  />
                  <p className="mt-1 text-end text-[10px] text-slate-500" dir="ltr">{description.length}/4000</p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-400">
                    {ar ? "مرفق (صورة / PDF — اختياري)" : "Attachment (image / PDF — optional)"}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={SUPPORT_ATTACHMENT_TYPES.join(",")}
                    className="hidden"
                    onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  />
                  {file ? (
                    <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3">
                      {filePreview ? (
                        <img src={filePreview} alt="" className="h-14 w-14 rounded-lg border border-white/10 object-cover" />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06]">
                          <FileText className="h-6 w-6 text-slate-400" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-200">{file.name}</p>
                        <p className="text-xs text-slate-500" dir="ltr">{(file.size / 1024).toFixed(0)} KB</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setFile(null); setFilePreview(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/15 hover:text-red-300"
                        aria-label={ar ? "حذف المرفق" : "Remove attachment"}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-4 text-sm font-semibold text-slate-400 transition hover:border-emerald-400/40 hover:text-emerald-300"
                    >
                      <Paperclip className="h-4 w-4" />
                      {ar ? "اضغط لرفع سكرين شوت أو إيصال" : "Click to upload screenshot or receipt"}
                    </button>
                  )}
                </div>

                <button
                  onClick={handleSubmit}
                  disabled={submitting || !category}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-amber-400 to-orange-500 px-4 py-3 text-sm font-black text-[#1a1206] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LifeBuoy className="h-4 w-4" />}
                  {ar ? "إرسال البلاغ" : "Submit ticket"}
                </button>
              </div>
            )
          ) : (
            <div className="space-y-3">
              {ticketsLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-emerald-400" /></div>
              ) : !tickets || tickets.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  <Inbox className="mx-auto mb-3 h-10 w-10 text-slate-600" />
                  {ar ? "لسه مفيش بلاغات — لو عندك مشكلة ابعتها من تاب «بلاغ جديد»" : "No tickets yet — report an issue from the New ticket tab"}
                </div>
              ) : (
                tickets.map((t) => {
                  const isOpen = openTicketId === t.id;
                  return (
                    <div key={t.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                      <button
                        onClick={() => setOpenTicketId(isOpen ? null : t.id)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-start transition hover:bg-white/[0.04]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-black text-emerald-300" dir="ltr">{t.ticket_number}</span>
                            {statusBadge(t.status, ar)}
                          </div>
                          <p className="mt-1 truncate text-sm font-bold text-slate-100">{t.subject}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {categoryLabel(t.category, ar)} · {new Date(t.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}
                          </p>
                        </div>
                        <ExternalLink className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                      </button>
                      {isOpen && (
                        <div className="border-t border-white/10 px-4 py-3">
                          <p className="text-sm leading-6 text-slate-300">{t.description}</p>
                          {t.page_url && (
                            <p className="mt-2 truncate text-[11px] text-slate-500" dir="ltr">{t.page_url}</p>
                          )}
                          {t.attachment_url && (
                            <div className="mt-3">
                              {attachmentUrls[t.id] ? (
                                t.attachment_url.toLowerCase().endsWith(".pdf") ? (
                                  <a href={attachmentUrls[t.id]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300 hover:underline">
                                    <FileText className="h-3.5 w-3.5" /> {ar ? "فتح المرفق (PDF)" : "Open attachment (PDF)"}
                                  </a>
                                ) : (
                                  <a href={attachmentUrls[t.id]} target="_blank" rel="noreferrer">
                                    <img src={attachmentUrls[t.id]} alt="" className="max-h-48 rounded-xl border border-white/10 object-cover" />
                                  </a>
                                )
                              ) : (
                                <div className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> {ar ? "جاري تحميل المرفق..." : "Loading attachment..."}</div>
                              )}
                            </div>
                          )}
                          {t.admin_reply && (
                            <div className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.07] p-3">
                              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {ar ? "رد فريق الدعم" : "Support reply"}
                              </p>
                              <p className="text-sm leading-6 text-slate-200">{t.admin_reply}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
