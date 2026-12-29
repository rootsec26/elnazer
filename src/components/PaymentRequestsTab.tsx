import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import {
  Card,
  CardContent,
  Button,
  Badge,
} from "./ui";
import {
  CreditCard,
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Ban,
  X,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { ConfirmModal } from "./ui/ConfirmModal";

type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";

interface PaymentRequest {
  id: string;
  user_id: string;
  course_id: string;
  amount: number;
  proof_image_path: string;
  sender_phone: string | null;
  notes: string | null;
  discount_code: string | null;
  status: RequestStatus;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  student_name: string;
  student_email: string;
  course_title: string;
  signed_url: string | null;
}

const STATUS_FILTERS: { key: RequestStatus | "all"; ar: string; en: string }[] = [
  { key: "pending", ar: "قيد المراجعة", en: "Pending" },
  { key: "approved", ar: "مقبول", en: "Approved" },
  { key: "rejected", ar: "مرفوض", en: "Rejected" },
  { key: "cancelled", ar: "ملغي", en: "Cancelled" },
  { key: "all", ar: "الكل", en: "All" },
];

export function PaymentRequestsTab() {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<RequestStatus | "all">("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);

  const [selected, setSelected] = useState<PaymentRequest | null>(null);
  const [note, setNote] = useState("");
  const [pendingAction, setPendingAction] = useState<"approved" | "rejected" | "cancelled" | null>(null);
  const [processing, setProcessing] = useState(false);

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("payment_requests")
        .select("*, courses(title)")
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) throw error;

      const rows = (data || []) as any[];
      const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];

      // Fetch student profiles separately (FK points to auth.users, not profiles)
      let profilesMap: Record<string, { full_name: string | null; email: string | null }> = {};
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", userIds);
        if (profilesData) {
          profilesMap = Object.fromEntries(profilesData.map((p: any) => [p.id, p]));
        }
      }

      // Generate signed URLs for proof thumbnails (private bucket)
      const withUrls = await Promise.all(
        rows.map(async (r) => {
          let signed_url: string | null = null;
          try {
            const { data: signed } = await supabase.storage
              .from("payment-proofs")
              .createSignedUrl(r.proof_image_path, 3600);
            signed_url = signed?.signedUrl || null;
          } catch {
            signed_url = null;
          }
          const profile = profilesMap[r.user_id];
          return {
            ...r,
            student_name: profile?.full_name || profile?.email || "Student",
            student_email: profile?.email || "",
            course_title: r.courses?.title || "—",
            signed_url,
          } as PaymentRequest;
        })
      );

      setRequests(withUrls);

      const courseList = [...new Map(withUrls.map((r) => [r.course_id, r.course_title])).entries()]
        .map(([id, title]) => ({ id, title }))
        .sort((a, b) => a.title.localeCompare(b.title));
      setCourses(courseList);
    } catch (err) {
      console.error("Error fetching payment requests:", err);
      toast.error(ar ? "خطأ في تحميل طلبات الدفع" : "Failed to load payment requests");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const filtered = requests.filter((r) => {
    const matchesStatus = activeFilter === "all" || r.status === activeFilter;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      r.student_name.toLowerCase().includes(q) ||
      r.student_email.toLowerCase().includes(q) ||
      r.course_title.toLowerCase().includes(q);
    const matchesCourse = !courseFilter || r.course_id === courseFilter;
    return matchesStatus && matchesSearch && matchesCourse;
  });

  const statusBadge = (status: RequestStatus) => {
    const map: Record<RequestStatus, { ar: string; en: string; cls: string }> = {
      pending: { ar: "قيد المراجعة", en: "Pending", cls: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/30" },
      approved: { ar: "مقبول", en: "Approved", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
      rejected: { ar: "مرفوض", en: "Rejected", cls: "bg-red-100 text-red-800 border-red-200" },
      cancelled: { ar: "ملغي", en: "Cancelled", cls: "bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10" },
    };
    const s = map[status];
    return <Badge className={`${s.cls} border`}>{ar ? s.ar : s.en}</Badge>;
  };

  const openReview = (req: PaymentRequest) => {
    setSelected(req);
    setNote(req.admin_note || "");
    setPendingAction(null);
  };

  const handleReview = async () => {
    if (!selected || !pendingAction) return;
    if (pendingAction === "rejected" && !note.trim()) {
      toast.error(ar ? "يرجى كتابة سبب الرفض" : "Please enter a rejection reason");
      return;
    }
    setProcessing(true);
    try {
      const { data, error } = await supabase.rpc("review_payment_request", {
        p_request_id: selected.id,
        p_new_status: pendingAction,
        p_note: note.trim() || null,
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || "Review failed");

      toast.success(
        pendingAction === "approved"
          ? ar ? "تمت الموافقة على الطلب وتفعيل الوصول" : "Request approved — access granted"
          : pendingAction === "rejected"
          ? ar ? "تم رفض الطلب" : "Request rejected"
          : ar ? "تم إلغاء الطلب" : "Request cancelled"
      );
      setSelected(null);
      setPendingAction(null);
      setNote("");
      fetchRequests();
    } catch (err: any) {
      console.error("Error reviewing payment request:", err);
      toast.error(err?.message || (ar ? "فشلت مراجعة الطلب" : "Failed to review request"));
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="w-10 h-10 text-amber-500 dark:text-amber-300 animate-spin mx-auto mb-4" />
        <p className="text-slate-500 dark:text-slate-400">{ar ? "جاري تحميل طلبات الدفع..." : "Loading payment requests..."}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
          <CreditCard className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-tight">
            {ar ? "طلبات الدفع" : "Payment Requests"}
          </h2>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-0.5">
            {ar ? "مراجعة إثباتات تحويل فودافون كاش وتفعيل الوصول للكورسات" : "Review Vodafone Cash transfer proofs and grant course access"}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 w-4 h-4" />
          <input
            type="text"
            placeholder={ar ? "بحث باسم الطالب أو البريد أو الكورس..." : "Search by student name, email, or course..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pr-10 pl-4 py-2 border border-slate-200 dark:border-white/10 rounded-lg bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-amber-300 dark:hover:border-amber-500/40 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          {STATUS_FILTERS.map((f) => (
            <Button
              key={f.key}
              variant={activeFilter === f.key ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveFilter(f.key)}
              className="whitespace-nowrap relative"
            >
              {ar ? f.ar : f.en}
              {f.key === "pending" && pendingCount > 0 && (
                <span className="ms-1.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
                  {pendingCount}
                </span>
              )}
            </Button>
          ))}
        </div>
      </div>

      {/* Course filter */}
      <div className="flex items-center gap-3">
        <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">{ar ? "الكورس:" : "Course:"}</span>
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 text-sm px-3 py-2 rounded-xl hover:border-amber-300 dark:hover:border-amber-500/40 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition"
        >
          <option value="">{ar ? "كل الكورسات" : "All courses"}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <CreditCard className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 dark:text-slate-400">
                {ar ? "لا توجد طلبات مطابقة" : "No matching payment requests"}
              </p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((req) => (
            <Card key={req.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col md:flex-row items-center p-4 gap-4">
                  {/* Thumbnail */}
                  <button
                    onClick={() => openReview(req)}
                    className="shrink-0 w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.07] flex items-center justify-center hover:border-amber-400 transition-colors"
                  >
                    {req.signed_url ? (
                      <img src={req.signed_url} alt="Proof" className="w-full h-full object-cover" />
                    ) : (
                      <Eye className="w-6 h-6 text-slate-300" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex justify-between items-start mb-2 gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 truncate">
                          {req.student_name}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">{req.student_email}</p>
                      </div>
                      {statusBadge(req.status)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-amber-700 dark:text-amber-200">{req.course_title}</span>
                      <span>•</span>
                      <span>{req.amount} {ar ? "ج.م" : "EGP"}</span>
                      {req.sender_phone && (
                        <>
                          <span>•</span>
                          <span dir="ltr">{req.sender_phone}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{new Date(req.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}</span>
                    </div>
                  </div>

                  <div className="flex gap-2 w-full md:w-auto justify-end">
                    <Button size="sm" variant="outline" onClick={() => openReview(req)}>
                      <Eye className="w-4 h-4 ml-1" />
                      {ar ? "مراجعة" : "Review"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Review Modal */}
      {selected && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => { setSelected(null); setPendingAction(null); setNote(""); }}>
          <div
            className="bg-white dark:bg-[#131c2e] rounded-2xl shadow-2xl dark:shadow-none max-w-2xl w-full border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {ar ? "مراجعة طلب الدفع" : "Review Payment Request"}
                  </h3>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-300">{selected.course_title}</p>
                </div>
                <button
                  onClick={() => { setSelected(null); setPendingAction(null); setNote(""); }}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />

              {/* Proof image */}
              <div className="mb-4">
                {selected.signed_url ? (
                  <a href={selected.signed_url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={selected.signed_url}
                      alt="Payment proof"
                      className="w-full max-h-96 object-contain rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] cursor-zoom-in"
                    />
                  </a>
                ) : (
                  <div className="w-full h-48 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] flex items-center justify-center text-slate-400 dark:text-slate-500 text-sm">
                    {ar ? "تعذر تحميل الصورة" : "Could not load image"}
                  </div>
                )}
                {selected.signed_url && (
                  <a
                    href={selected.signed_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-300 hover:text-amber-700 dark:hover:text-amber-200 mt-2"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {ar ? "فتح الصورة في تبويب جديد" : "Open image in new tab"}
                  </a>
                )}
              </div>

              {/* Details */}
              <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "الطالب" : "Student"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{selected.student_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400" dir="ltr">{selected.student_email}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "المبلغ" : "Amount"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{selected.amount} {ar ? "ج.م" : "EGP"}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "رقم المرسل" : "Sender phone"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">{selected.sender_phone || "—"}</p>
                </div>
                {selected.discount_code && (
                  <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-3">
                    <p className="text-xs text-emerald-600 dark:text-emerald-300 mb-1">{ar ? "كود الخصم المستخدم" : "Discount code used"}</p>
                    <p className="font-bold font-mono text-emerald-700 dark:text-emerald-300" dir="ltr">{selected.discount_code}</p>
                  </div>
                )}
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "تاريخ الطلب" : "Submitted"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {new Date(selected.created_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                  </p>
                </div>
                {selected.notes && (
                  <div className="col-span-2 bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                    <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "ملاحظات الطالب" : "Student notes"}</p>
                    <p className="text-sm text-slate-700 dark:text-slate-200">{selected.notes}</p>
                  </div>
                )}
                {selected.admin_note && (
                  <div className="col-span-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3">
                    <p className="text-xs text-amber-600 dark:text-amber-300 mb-1">{ar ? "ملاحظة سابقة" : "Previous note"}</p>
                    <p className="text-sm text-amber-800 dark:text-amber-200">{selected.admin_note}</p>
                  </div>
                )}
              </div>

              {/* Status + actions */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>{statusBadge(selected.status)}</div>
                {(selected.status === "pending" || selected.status === "approved") && (
                  <div className="flex gap-2 flex-wrap">
                    {selected.status === "pending" && (
                      <>
                        <button
                          onClick={() => setPendingAction("approved")}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all"
                        >
                          <CheckCircle className="w-4 h-4" />
                          {ar ? "قبول" : "Approve"}
                        </button>
                        <button
                          onClick={() => setPendingAction("rejected")}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition-all"
                        >
                          <XCircle className="w-4 h-4" />
                          {ar ? "رفض" : "Reject"}
                        </button>
                      </>
                    )}
                    {selected.status === "approved" && (
                      <button
                        onClick={() => setPendingAction("cancelled")}
                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-slate-600 hover:bg-slate-700 text-white transition-all"
                      >
                        <Ban className="w-4 h-4" />
                        {ar ? "إلغاء الوصول" : "Cancel access"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Note (required for reject, optional otherwise) */}
              <div className="mt-4">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  {ar ? "ملاحظة / سبب الإجراء" : "Note / reason"}
                  {pendingAction === "rejected" && <span className="text-red-500"> *</span>}
                </label>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder={ar ? "اكتب سبب الرفض أو ملاحظة للطالب..." : "Write a rejection reason or note for the student..."}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-white/15 rounded-xl text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm action */}
      <ConfirmModal
        isOpen={!!pendingAction}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleReview}
        title={pendingAction === "approved"
          ? (ar ? "قبول طلب الدفع" : "Approve payment request")
          : pendingAction === "rejected"
          ? (ar ? "رفض طلب الدفع" : "Reject payment request")
          : (ar ? "إلغاء الوصول" : "Cancel access")}
        message={pendingAction === "approved"
          ? (ar
              ? `سيتم الموافقة على طلب ${selected?.student_name} وتفعيل وصوله إلى كورس "${selected?.course_title}" فوراً.`
              : `This will approve ${selected?.student_name}'s request and immediately grant access to "${selected?.course_title}".`)
          : pendingAction === "rejected"
          ? (ar
              ? `سيتم رفض طلب ${selected?.student_name}. ${note.trim() ? `السبب: ${note.trim()}` : ""}`
              : `${selected?.student_name}'s request will be rejected. ${note.trim() ? `Reason: ${note.trim()}` : ""}`)
          : (ar
              ? `سيتم إلغاء وصول ${selected?.student_name} إلى الكورس (سيتم سحب الصلاحية).`
              : `${selected?.student_name}'s course access will be revoked.`)}
        confirmLabel={pendingAction === "approved" ? (ar ? "قبول" : "Approve")
          : pendingAction === "rejected" ? (ar ? "رفض" : "Reject")
          : (ar ? "إلغاء الوصول" : "Cancel access")}
        cancelLabel={ar ? "تراجع" : "Go back"}
        variant={pendingAction === "approved" ? "warning" : "danger"}
      />
    </div>
  );
}

export default PaymentRequestsTab;
