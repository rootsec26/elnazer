import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { supabase } from "../../lib/supabase";
import { toast } from "react-hot-toast";
import {
  X,
  Upload,
  Send,
  Clock,
  CheckCircle,
  XCircle,
  Ban,
  Loader2,
  Smartphone,
  Copy,
  Check,
  Download,
} from "lucide-react";
import {
  BOOK_PAYMENT_PROOFS_BUCKET,
  VODAFONE_CASH_COPY,
  VODAFONE_CASH_NUMBER,
  canPurchaseBook,
  canReserveBook,
  formatBookPrice,
  modeAllows,
  type BookStoreItem,
  type BookStoreRequest,
  type BookStoreRequestType,
} from "../../lib/bookStore";

const MAX_PROOF_SIZE = 5 * 1024 * 1024;
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface BookRequestModalProps {
  book: BookStoreItem;
  user: { id: string; email?: string | null } | null;
  language: string;
  initialType?: BookStoreRequestType;
  onClose: () => void;
  onSubmitted: () => void;
  onDownload?: () => void;
}

function safeProofName(file: File) {
  const extMatch = file.name.match(/\.([a-zA-Z0-9]{1,5})$/);
  const extFromName = extMatch ? `.${extMatch[1].toLowerCase()}` : "";
  const extFromType =
    file.type === "image/png" ? ".png" : file.type === "image/webp" ? ".webp" : ".jpg";
  const ext = [".jpg", ".jpeg", ".png", ".webp"].includes(extFromName)
    ? extFromName === ".jpeg" ? ".jpg" : extFromName
    : extFromType;
  const base = file.name
    .replace(/\.[a-zA-Z0-9]{1,5}$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "receipt";
  return `${base}${ext}`;
}

export function BookRequestModal({ book, user, language, initialType, onClose, onSubmitted, onDownload }: BookRequestModalProps) {
  const ar = language === "ar";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableTypes: BookStoreRequestType[] = [
    ...(canReserveBook(book) ? (["reserve"] as BookStoreRequestType[]) : []),
    ...(canPurchaseBook(book) ? (["purchase"] as BookStoreRequestType[]) : []),
  ];

  const [requestType, setRequestType] = useState<BookStoreRequestType>(() =>
    initialType && modeAllows(book.fulfillment_mode, initialType) && (initialType !== "purchase" || canPurchaseBook(book))
      ? initialType
      : availableTypes[0] || "reserve"
  );
  const [requests, setRequests] = useState<BookStoreRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [senderPhone, setSenderPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    if (!user?.id) {
      setRequests([]);
      setLoadingRequests(false);
      return;
    }
    setLoadingRequests(true);
    try {
      const { data, error } = await supabase
        .from("book_store_requests")
        .select("*")
        .eq("book_id", book.id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      setRequests((data || []) as BookStoreRequest[]);
    } catch (err) {
      console.error("Error fetching book requests:", err);
    } finally {
      setLoadingRequests(false);
    }
  }, [book.id, user?.id]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const latestByType = requests.reduce<Record<BookStoreRequestType, BookStoreRequest | null>>(
    (acc, req) => {
      if (!acc[req.request_type]) acc[req.request_type] = req;
      return acc;
    },
    { reserve: null, purchase: null }
  );

  const currentRequest = latestByType[requestType];
  const blockingRequest = currentRequest && ["pending", "approved"].includes(currentRequest.status)
    ? currentRequest
    : null;
  const canSubmitType = blockingRequest
    ? false
    : modeAllows(book.fulfillment_mode, requestType) &&
      (requestType !== "purchase" || canPurchaseBook(book));

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    setFileError(null);
    if (!selected) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    const ext = selected.name.split(".").pop()?.toLowerCase() || "";
    const extType =
      ext === "jpg" || ext === "jpeg" ? "image/jpeg"
      : ext === "png" ? "image/png"
      : ext === "webp" ? "image/webp"
      : "";
    const effectiveType = selected.type || extType;
    if (!PROOF_TYPES.includes(effectiveType)) {
      setFileError(ar ? "صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP." : "Unsupported image type. Use JPG, PNG, or WebP.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (selected.size > MAX_PROOF_SIZE) {
      setFileError(ar ? "حجم الصورة أكبر من 5 ميجابايت." : "Image is larger than 5MB.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    setFile(selected);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(selected);
    });
  };

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(VODAFONE_CASH_COPY);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(ar ? "مش قادر على نسخ الرقم" : "Could not copy the number");
    }
  };

  const handleSubmit = async () => {
    if (!user) {
      toast.error(ar ? "لازم تسجيل الدخول أولاً." : "You must be logged in first.");
      return;
    }
    if (!canSubmitType) {
      toast.error(ar ? "عندك طلب نشط أو مقبول للكتاب ده بالفعل." : "You already have an active request for this book.");
      return;
    }

    let proofPath: string | null = null;
    if (requestType === "purchase") {
      if (!file) {
        toast.error(ar ? "ارفع صورة إيصال التحويل أولاً." : "Upload the transfer receipt first.");
        return;
      }
      setSubmitting(true);
      try {
        const safeName = safeProofName(file);
        proofPath = `${user.id}/${Date.now()}-${safeName}`;
        const uploadType =
          file.type ||
          (proofPath.endsWith(".png") ? "image/png" : proofPath.endsWith(".webp") ? "image/webp" : "image/jpeg");
        const { error: uploadError } = await supabase.storage
          .from(BOOK_PAYMENT_PROOFS_BUCKET)
          .upload(proofPath, file, { contentType: uploadType });
        if (uploadError) throw uploadError;
      } catch (err: any) {
        console.error("Book proof upload failed:", err);
        toast.error(ar ? "فشل رفع صورة التحويل." : "Failed to upload receipt image.");
        setSubmitting(false);
        return;
      }
    }

    try {
      const { error } = await supabase.from("book_store_requests").insert({
        book_id: book.id,
        user_id: user.id,
        request_type: requestType,
        status: "pending",
        proof_image_path: proofPath,
        sender_phone: senderPhone.trim() || null,
        notes: notes.trim() || null,
      });

      if (error) {
        if (proofPath) {
          await supabase.storage.from(BOOK_PAYMENT_PROOFS_BUCKET).remove([proofPath]);
        }
        if (error.code === "23505") {
          toast.error(ar ? "عندك طلب قيد المراجعة للكتاب ده بالفعل." : "You already have a pending request for this book.");
        } else {
          toast.error(error.message || (ar ? "فشل إرسال الطلب." : "Failed to submit request."));
        }
        return;
      }

      toast.success(
        requestType === "purchase"
          ? ar ? "اتبعت طلب الشراء بنجاح!" : "Purchase request submitted!"
          : ar ? "اتبعت طلب الحجز بنجاح!" : "Reservation request submitted!"
      );
      setFile(null);
      setPreviewUrl(null);
      setSenderPhone("");
      setNotes("");
      onSubmitted();
      onClose();
    } catch (err: any) {
      console.error("Book request submit failed:", err);
      toast.error(ar ? "حصلت مشكلة أثناء إرسال الطلب." : "Something went wrong while submitting.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (request: BookStoreRequest) => {
    setCancellingId(request.id);
    try {
      const { data, error } = await supabase.rpc("cancel_book_store_request", {
        p_request_id: request.id,
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || "Cancel failed");
      toast.success(ar ? "تم إلغاء الطلب" : "Request cancelled");
      await fetchRequests();
      onSubmitted();
    } catch (err: any) {
      toast.error(err?.message || (ar ? "فشل إلغاء الطلب" : "Failed to cancel request"));
    } finally {
      setCancellingId(null);
    }
  };

  const statusConfig = (req: BookStoreRequest) => {
    const map = {
      pending: {
        icon: <Clock className="w-7 h-7 text-amber-500" />,
        title: ar ? "طلبك قيد المراجعة" : "Request under review",
        body: ar ? "هنراجع طلبك في أقرب وقت." : "We will review your request shortly.",
        cls: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
      },
      approved: {
        icon: <CheckCircle className="w-7 h-7 text-emerald-500" />,
        title: req.request_type === "purchase" ? (ar ? "تمت الموافقة على الشراء" : "Purchase approved") : (ar ? "تمت الموافقة على الحجز" : "Reservation approved"),
        body: req.request_type === "purchase"
          ? (req.delivered_at ? (ar ? "تم إرسال الكتاب." : "The book has been sent.") : (ar ? "هتقدر تحمل الكتاب من هنا." : "You can download the book here."))
          : (ar ? "حجزك مؤكد — تواصل مع المتجر للاستلام." : "Your reservation is confirmed — contact the store for pickup."),
        cls: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
      },
      rejected: {
        icon: <XCircle className="w-7 h-7 text-red-500" />,
        title: ar ? "تم رفض الطلب" : "Request rejected",
        body: req.admin_note || (ar ? "راجع البيانات وحاول تاني." : "Check the details and try again."),
        cls: "border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
      },
      cancelled: {
        icon: <Ban className="w-7 h-7 text-slate-500" />,
        title: ar ? "تم إلغاء الطلب" : "Request cancelled",
        body: req.admin_note || (ar ? "الطلب ده ملغي." : "This request was cancelled."),
        cls: "border-slate-200 bg-slate-50 text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300",
      },
    }[req.status];

    return (
      <div className={`rounded-2xl border p-5 text-center ${map.cls}`}>
        <div className="flex justify-center mb-3">{map.icon}</div>
        <h3 className="font-bold mb-1">{map.title}</h3>
        <p className="text-sm opacity-80 mb-4">{map.body}</p>
        {req.status === "pending" && (
          <button
            onClick={() => handleCancel(req)}
            disabled={cancellingId === req.id}
            className="px-4 py-2 rounded-xl text-sm font-bold bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 transition disabled:opacity-50"
          >
            {cancellingId === req.id ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : (ar ? "إلغاء الطلب" : "Cancel request")}
          </button>
        )}
        {req.status === "approved" && req.request_type === "purchase" && book.file_path && onDownload && (
          <button
            onClick={onDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            <Download className="w-4 h-4" />
            {ar ? "تحميل الكتاب" : "Download book"}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-[#131c2e] rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">{book.title}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {formatBookPrice(book.price, ar)}
              </p>
            </div>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-400">
              <X className="w-5 h-5" />
            </button>
          </div>

          {availableTypes.length === 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-6 text-center text-slate-500 dark:text-slate-400">
              {ar ? "الكتاب ده مش متاح للحجز أو الشراء حاليًا." : "This book is not available for reservation or purchase right now."}
            </div>
          )}

          {availableTypes.length > 0 && (
            <div className="space-y-5">
              {availableTypes.length > 1 && (
                <div className="grid grid-cols-2 gap-2">
                  {availableTypes.map((type) => (
                    <button
                      key={type}
                      onClick={() => setRequestType(type)}
                      className={`rounded-xl px-4 py-3 text-sm font-bold border transition ${
                        requestType === type
                          ? "border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-200"
                          : "border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-300"
                      }`}
                    >
                      {type === "reserve" ? (ar ? "حجز الكتاب" : "Reserve book") : (ar ? "شراء الكتاب" : "Buy book")}
                    </button>
                  ))}
                </div>
              )}

              {loadingRequests ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
                </div>
              ) : blockingRequest ? (
                statusConfig(blockingRequest)
              ) : (
                <>
                {currentRequest && (
                  <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    {currentRequest.status === "rejected" ? <XCircle className="w-4 h-4 text-red-400" /> : <Ban className="w-4 h-4 text-slate-400" />}
                    {ar
                      ? `طلبك السابق ${currentRequest.request_type === "purchase" ? "للشراء" : "للحجز"} كان ${currentRequest.status === "rejected" ? "مرفوض" : "ملغي"} — تقدر تبعت طلب جديد.`
                      : `Your previous ${currentRequest.request_type} request was ${currentRequest.status}. You can submit a new one.`}
                  </div>
                )}
                {requestType === "purchase" ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-5">
                    <h4 className="font-bold text-amber-900 dark:text-amber-200 mb-3 flex items-center gap-2">
                      <Smartphone className="w-5 h-5" />
                      {ar ? "خطوات الدفع" : "Payment steps"}
                    </h4>
                    <ol className="space-y-3 text-sm text-amber-900/80 dark:text-amber-100/80">
                      <li className="flex gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-amber-200 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center">1</span>
                        <span>
                          {ar ? "حوّل سعر الكتاب عبر فودافون كاش على الرقم:" : "Transfer the book price via Vodafone Cash to:"}
                          <span dir="ltr" className="inline-block font-bold bg-white/70 dark:bg-white/10 rounded-lg px-2 py-0.5 mx-1">{VODAFONE_CASH_NUMBER}</span>
                          <button onClick={copyNumber} className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 ms-1">
                            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copied ? (ar ? "اتنسخ" : "Copied") : (ar ? "نسخ" : "Copy")}
                          </button>
                        </span>
                      </li>
                      <li className="flex gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-amber-200 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center">2</span>
                        <span>{ar ? "التقط صورة شاشة لإيصال التحويل." : "Take a screenshot of the transfer confirmation."}</span>
                      </li>
                      <li className="flex gap-3">
                        <span className="shrink-0 w-6 h-6 rounded-full bg-amber-200 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center">3</span>
                        <span>{ar ? "ارفع الصورة هنا وأرسل الطلب." : "Upload it here and submit."}</span>
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-5 space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                        {ar ? "صورة إيصال التحويل" : "Transfer receipt image"} <span className="text-red-500">*</span>
                      </label>
                      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
                      {!previewUrl ? (
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-amber-400 rounded-xl p-6 flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400 transition">
                          <Upload className="w-8 h-8" />
                          <span className="text-sm font-semibold">{ar ? "اضغط لاختيار الصورة (JPG / PNG / WebP — 5MB)" : "Choose image (JPG / PNG / WebP — 5MB)"}</span>
                        </button>
                      ) : (
                        <div className="relative">
                          <img src={previewUrl} alt="Receipt" className="w-full max-h-64 object-contain rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04]" />
                          <button type="button" onClick={() => { setFile(null); setPreviewUrl(null); if (fileInputRef.current) fileInputRef.current.value = ""; }} className="absolute top-2 end-2 p-1.5 bg-white/90 dark:bg-black/50 rounded-lg">
                            <XCircle className="w-4 h-4 text-red-500" />
                          </button>
                        </div>
                      )}
                      {fileError && <p className="text-xs text-red-500 mt-2 font-semibold">{fileError}</p>}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-5">
                  <h4 className="font-bold text-slate-800 dark:text-slate-100 mb-2">{ar ? "طلب حجز" : "Reservation request"}</h4>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                    {ar ? "ابعت طلب حجز والمالك هيوافق عليك. مفيش دفع في الحجز." : "Send a reservation request. The owner will approve it. No payment is required."}
                  </p>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "رقم الهاتف (اختياري)" : "Phone number (optional)"}
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="01xxxxxxxxx"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "ملاحظات (اختياري)" : "Notes (optional)"}
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    maxLength={500}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 resize-none"
                  />
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={submitting || !canSubmitType || !user || (requestType === "purchase" && !file)}
                className="w-full py-3.5 rounded-xl font-extrabold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {requestType === "purchase" ? (ar ? "إرسال طلب الشراء" : "Submit purchase request") : (ar ? "إرسال طلب الحجز" : "Submit reservation request")}
              </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
