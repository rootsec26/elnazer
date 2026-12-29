import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { toast } from "react-hot-toast";
import { useLanguage } from "../contexts/LanguageContext";
import { WHATSAPP_MIDO_URL } from "./Footer";
import {
  isCourseDiscountActive,
  effectiveCoursePrice,
  formatPrice,
} from "../lib/coursePricing";
import {
  Lock,
  Upload,
  Copy,
  Check,
  Send,
  Clock,
  XCircle,
  Ban,
  Loader2,
  Smartphone,
} from "lucide-react";

const VODAFONE_CASH_NUMBER = "+20 10 03157008";
const VODAFONE_CASH_COPY = "01003157008";
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface PaymentRequest {
  id: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  amount: number;
  admin_note: string | null;
  created_at: string;
}

interface PaymentRequestFormProps {
  course: {
    id: string;
    title?: string;
    price?: number | string | null;
    discount_price?: number | string | null;
    discount_label?: string | null;
    discount_ends_at?: string | null;
  };
  user: { id: string; email?: string | null } | null;
  language: string;
  dir: string;
  onAccessGranted?: () => void;
}

export function PaymentRequestForm({ course, user, language, dir, onAccessGranted }: PaymentRequestFormProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const ar = language === "ar";

  // Same WhatsApp link the footer uses — single source via WHATSAPP_MIDO_URL.
  const supportMessage = encodeURIComponent(
    t("footer.whatsappMsg") || "Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!"
  );
  const whatsappMido = `${WHATSAPP_MIDO_URL}?text=${supportMessage}`;

  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [loadingRequest, setLoadingRequest] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [senderPhone, setSenderPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Discount coupon state
  const [couponInput, setCouponInput] = useState("");
  const [couponChecking, setCouponChecking] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    final_price: number;
  } | null>(null);

  useEffect(() => {
    setCouponInput("");
    setCouponError(null);
    setAppliedCoupon(null);
  }, [course?.id]);

  const fetchLatestRequest = useCallback(async () => {
    if (!user?.id || !course?.id) {
      setLoadingRequest(false);
      return;
    }
    setLoadingRequest(true);
    try {
      const { data, error } = await supabase
        .from("payment_requests")
        .select("id, status, amount, admin_note, created_at")
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      setRequest(data as PaymentRequest | null);
    } catch (err) {
      console.error("Error fetching payment request:", err);
    } finally {
      setLoadingRequest(false);
    }
  }, [user?.id, course?.id]);

  useEffect(() => {
    fetchLatestRequest();
  }, [fetchLatestRequest]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    if (!ALLOWED_TYPES.includes(effectiveType)) {
      setFileError(ar ? "صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP بس." : "Unsupported image type. Please use JPG, PNG, or WebP only.");
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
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
      console.warn("[PaymentRequestForm] early return: no user");
      toast.error(ar ? "لازم تسجيل الدخول لإرسال طلب الدفع." : "You must be logged in to submit a payment request.");
      return;
    }
    if (!course?.id) {
      console.warn("[PaymentRequestForm] early return: no course");
      toast.error(ar ? "مش قادر على تحديد الكورس. حاول تحديث الصفحة." : "Could not identify the course. Please refresh the page.");
      return;
    }
    if (!file) {
      console.warn("[PaymentRequestForm] early return: no file selected");
      toast.error(ar ? "اختار صورة إيصال التحويل أولاً." : "Please choose a transfer receipt image first.");
      return;
    }
    setUploading(true);
    setSubmitting(true);
    let uploadedPath: string | null = null;
    try {
      // Sanitize filename: ASCII only, safe extension derived from the real file type
      const extMatch = file.name.match(/\.([a-zA-Z0-9]{1,5})$/);
      const extFromName = extMatch ? `.${extMatch[1].toLowerCase()}` : "";
      const extFromType =
        file.type === "image/png" ? ".png"
        : file.type === "image/webp" ? ".webp"
        : ".jpg";
      const safeExt = extFromName && [".jpg", ".jpeg", ".png", ".webp"].includes(extFromName)
        ? (extFromName === ".jpeg" ? ".jpg" : extFromName)
        : extFromType;
      const baseName = file.name
        .replace(/\.[a-zA-Z0-9]{1,5}$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 60) || "receipt";
      const safeName = `${baseName}${safeExt}`;
      const path = `${user.id}/${Date.now()}-${safeName}`;

      const uploadExt = safeName.split(".").pop()?.toLowerCase() || "jpg";
      const inferredType =
        file.type ||
        (uploadExt === "png" ? "image/png" : uploadExt === "webp" ? "image/webp" : "image/jpeg");
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(path, file, { contentType: inferredType });
      if (uploadError) {
        console.error("[PaymentRequestForm] storage upload failed:", {
          message: uploadError.message,
          details: (uploadError as { details?: string }).details,
          hint: (uploadError as { hint?: string }).hint,
          code: (uploadError as { code?: string }).code,
        });
        throw uploadError;
      }
      uploadedPath = uploadData?.path || path;

      const { data: insertData, error: insertError } = await supabase
        .from("payment_requests")
        .insert({
          user_id: user.id,
          course_id: course.id,
          proof_image_path: uploadedPath,
          sender_phone: senderPhone.trim() || null,
          notes: notes.trim() || null,
          discount_code: appliedCoupon?.code ?? null,
        })
        .select("id")
        .single();

      if (insertError) {
        console.error("[PaymentRequestForm] insert failed:", {
          message: insertError.message,
          details: insertError.details,
          hint: insertError.hint,
          code: insertError.code,
        });
        // Clean up the uploaded file if the row insert failed
        try {
          await supabase.storage.from("payment-proofs").remove([uploadedPath]);
        } catch (cleanupErr) {
          console.error("[PaymentRequestForm] cleanup of uploaded file failed:", cleanupErr);
        }
        if (insertError.code === "23505") {
          toast.error(ar ? "لديك طلب قيد المراجعة لالكورس ده بالفعل." : "You already have a pending request for this course.");
        } else if (insertError.message?.includes("discount_code")) {
          const dcAr: Record<string, string> = {
            discount_code_invalid: "كود الخصم غير صحيح",
            discount_code_expired: "انتهت صلاحية كود الخصم",
            discount_code_exhausted: "كود الخصم استخدم أقصى عدد مرات",
            discount_code_wrong_course: "كود الخصم مش صالح للكورس ده",
          };
          const dcEn: Record<string, string> = {
            discount_code_invalid: "Invalid discount code",
            discount_code_expired: "Discount code has expired",
            discount_code_exhausted: "Discount code usage limit reached",
            discount_code_wrong_course: "Discount code isn't valid for this course",
          };
          toast.error(
            (ar ? dcAr : dcEn)[insertError.message] ||
              (ar ? "كود الخصم مش صالح" : "Invalid discount code")
          );
        } else {
          toast.error(ar ? `معرفناش نحفظ الطلب: ${insertError.message}` : `Failed to save request: ${insertError.message}`);
        }
        return;
      }

      toast.success(ar ? "اتبعت طلب الدفع بنجاح!" : "Payment request submitted successfully!");
      setFile(null);
      setPreviewUrl(null);
      setSenderPhone("");
      setNotes("");
      setShowForm(false);
      await fetchLatestRequest();
    } catch (err: any) {
      console.error("[PaymentRequestForm] submit error:", {
        message: err?.message,
        details: err?.details,
        hint: err?.hint,
        code: err?.code,
        error: err,
      });
      toast.error(ar ? "حصلت مشكلة أثناء إرسال الطلب. جرّب تاني." : "Something went wrong while submitting. Please try again.");
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  };

  const originalPrice = Number(course.price) || 0;
  const courseDiscountActive = isCourseDiscountActive(course);
  const basePrice = effectiveCoursePrice(course);
  const displayPrice = appliedCoupon ? appliedCoupon.final_price : basePrice;
  const hasDiscount = originalPrice > 0 && displayPrice < originalPrice - 0.001;
  const priceLabel = ar ? "ج.م" : "EGP";

  const applyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) {
      setCouponError(ar ? "اكتب الكود الأول" : "Enter a code first");
      return;
    }
    setCouponChecking(true);
    setCouponError(null);
    try {
      const { data, error } = await supabase.rpc("validate_discount_code", {
        p_code: code,
        p_course_id: course.id,
      });
      if (error) throw error;
      const res = data as {
        valid?: boolean;
        code?: string;
        final_price?: number;
        reason?: string;
      } | null;
      if (res?.valid && res.code && res.final_price != null) {
        setAppliedCoupon({ code: res.code, final_price: Number(res.final_price) });
        setCouponInput("");
      } else {
        const msgsAr: Record<string, string> = {
          invalid: "كود الخصم غير صحيح",
          expired: "انتهت صلاحية كود الخصم",
          exhausted: "كود الخصم استخدم أقصى عدد مرات",
          wrong_course: "كود الخصم مش صالح للكورس ده",
          empty: "اكتب الكود الأول",
          course_not_found: "مش قادر على التحقق من الكورس",
        };
        const msgsEn: Record<string, string> = {
          invalid: "Invalid discount code",
          expired: "This discount code has expired",
          exhausted: "This discount code reached its usage limit",
          wrong_course: "This code isn't valid for this course",
          empty: "Enter a code first",
          course_not_found: "Could not verify the course",
        };
        setCouponError(
          (ar ? msgsAr : msgsEn)[res?.reason || ""] ||
            (ar ? "كود الخصم غير صالح" : "Invalid discount code")
        );
      }
    } catch {
      setCouponError(
        ar ? "مش قادر على التحقق من الكود، حاول تاني" : "Could not validate the code, please try again"
      );
    } finally {
      setCouponChecking(false);
    }
  };

  // ---- Status card for an existing request ----
  const renderStatusCard = (req: PaymentRequest) => {
    const config = {
      pending: {
        icon: <Clock className="w-8 h-8 text-amber-500 dark:text-amber-400" />,
        title: ar ? "طلبك قيد المراجعة" : "Your request is under review",
        body: ar
          ? "استلمنا إثبات التحويل وسنقوم بمراجعته في أقرب وقت. هيت إشعارك فور الموافقة."
          : "We received your transfer proof and will review it shortly. You'll be notified once it's approved.",
        cardClass: "border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10",
        canResubmit: false,
      },
      approved: {
        icon: <Check className="w-8 h-8 text-emerald-500 dark:text-emerald-400" />,
        title: ar ? "تمت الموافقة على طلبك" : "Your request was approved",
        body: ar ? "تم تفعيل وصولك للكورس." : "Your course access has been activated.",
        cardClass: "border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10",
        canResubmit: false,
      },
      rejected: {
        icon: <XCircle className="w-8 h-8 text-red-500 dark:text-red-400" />,
        title: ar ? "تم رفض الطلب" : "Request rejected",
        body: req.admin_note || (ar ? "تأكد من بيانات التحويل وإعادة إرسال طلب جديد." : "Please check your transfer details and submit a new request."),
        cardClass: "border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10",
        canResubmit: true,
      },
      cancelled: {
        icon: <Ban className="w-8 h-8 text-muted-foreground" />,
        title: ar ? "تم إلغاء الطلب" : "Request cancelled",
        body: req.admin_note || (ar ? "تم إلغاء طلب الدفع ده." : "This payment request was cancelled."),
        cardClass: "border-border bg-slate-50 dark:bg-muted",
        canResubmit: true,
      },
    }[req.status];

    return (
      <div className={`rounded-2xl border p-6 text-center ${config.cardClass}`}>
        <div className="flex justify-center mb-3">{config.icon}</div>
        <h3 className="text-lg font-bold text-slate-800 dark:text-foreground mb-2">{config.title}</h3>
        <p className="text-sm text-slate-600 dark:text-muted-foreground leading-relaxed mb-1">{config.body}</p>
        <p className="text-xs text-slate-400 dark:text-muted-foreground mb-5">
          {ar ? "المبلغ:" : "Amount:"} {req.amount} {priceLabel} — {new Date(req.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}
        </p>
        {config.canResubmit && !showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="px-5 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 dark:text-foreground shadow transition-all"
          >
            {ar ? "إرسال طلب جديد" : "Submit a new request"}
          </button>
        )}
      </div>
    );
  };

  // ---- Payment instructions + form ----
  const renderForm = () => (
    <div className="space-y-5">
      {/* Price */}
      <div className="bg-card rounded-2xl border border-amber-200/70 dark:border-amber-500/70 shadow-sm dark:shadow-none px-6 py-4 text-center">
        <p className="text-sm text-muted-foreground mb-1">{ar ? "سعر الكورس" : "Course Price"}</p>
        {hasDiscount ? (
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <span className="text-lg font-bold text-slate-400 dark:text-slate-500 line-through">
              {formatPrice(originalPrice)} {priceLabel}
            </span>
            <span className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {formatPrice(displayPrice)} <span className="text-base font-bold text-muted-foreground">{priceLabel}</span>
            </span>
          </div>
        ) : (
          <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400">
            {formatPrice(displayPrice)} <span className="text-base font-bold text-muted-foreground">{priceLabel}</span>
          </p>
        )}
        {courseDiscountActive && course.discount_label && (
          <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">{course.discount_label}</p>
        )}
        {courseDiscountActive && course.discount_ends_at && (
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {ar ? "ينتهي العرض في" : "Offer ends"}{" "}
            {new Date(course.discount_ends_at).toLocaleString(ar ? "ar-EG" : "en-GB", {
              day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
            })}
          </p>
        )}
      </div>

      {/* Discount code */}
      {appliedCoupon ? (
        <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {ar ? "كود الخصم:" : "Discount code:"}{" "}
              <span dir="ltr" className="font-mono">{appliedCoupon.code}</span>
            </p>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
              {ar ? "اتطبّق بنجاح — السعر النهائي اتحدّث فوق" : "Applied — the final price above was updated"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setAppliedCoupon(null); setCouponInput(""); setCouponError(null); }}
            className="text-xs font-bold text-red-500 dark:text-red-400 hover:text-red-600 dark:hover:text-red-300 shrink-0"
          >
            {ar ? "إزالة" : "Remove"}
          </button>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border shadow-sm dark:shadow-none p-4">
          <p className="text-sm font-bold text-slate-700 dark:text-muted-foreground mb-2">
            {ar ? "هل لديك كود خصم؟" : "Have a discount code?"}
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              dir="ltr"
              value={couponInput}
              onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") applyCoupon(); }}
              placeholder="CODE"
              maxLength={40}
              className="flex-1 px-4 py-2.5 border border-slate-300 dark:border-white/15 rounded-xl text-slate-800 dark:text-foreground text-sm font-mono tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
            />
            <button
              type="button"
              onClick={applyCoupon}
              disabled={couponChecking || !couponInput.trim()}
              className="px-5 py-2.5 rounded-xl text-sm font-bold bg-slate-800 dark:bg-white/10 hover:bg-slate-900 dark:hover:bg-white/15 text-white dark:text-foreground transition-all disabled:opacity-50 flex items-center gap-2"
            >
              {couponChecking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : null}
              {ar ? "تطبيق" : "Apply"}
            </button>
          </div>
          {couponError && (
            <p className="text-xs text-red-500 dark:text-red-400 mt-2 font-semibold">{couponError}</p>
          )}
        </div>
      )}

      {/* Instructions */}
      <div className="bg-card rounded-2xl border border-border shadow-sm dark:shadow-none p-5">
        <h3 className="font-bold text-slate-800 dark:text-foreground mb-3 flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-amber-500 dark:text-amber-400" />
          {ar ? "خطوات الدفع" : "Payment steps"}
        </h3>
        <ol className="space-y-3 text-sm text-slate-600 dark:text-muted-foreground">
          <li className="flex gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center justify-center">1</span>
            <span>
              {ar ? "حوّل سعر الكورس عبر فودافون كاش على الرقم:" : "Transfer the course price via Vodafone Cash to:"}
              <span dir="ltr" className="inline-block font-bold text-slate-800 dark:text-foreground bg-muted rounded-lg px-2 py-0.5 mx-1 tracking-wide">
                {VODAFONE_CASH_NUMBER}
              </span>
              <button
                onClick={copyNumber}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400 align-middle ms-1"
                title={ar ? "نسخ الرقم" : "Copy number"}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? (ar ? "اتنسخ" : "Copied") : (ar ? "نسخ" : "Copy")}
              </button>
            </span>
          </li>
          <li className="flex gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center justify-center">2</span>
            <span>{ar ? "التقط صورة شاشة لإيصال التحويل." : "Take a screenshot of the transfer confirmation."}</span>
          </li>
          <li className="flex gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400 text-xs font-bold flex items-center justify-center">3</span>
            <span>{ar ? "ارفع الصورة هنا وأرسل الطلب." : "Upload it here and submit."}</span>
          </li>
        </ol>
      </div>

      {/* Upload */}
      <div className="bg-card rounded-2xl border border-border shadow-sm dark:shadow-none p-5 space-y-4">
        <div>
          <label className="block text-sm font-bold text-slate-700 dark:text-muted-foreground mb-2">
            {ar ? "صورة إيصال التحويل" : "Transfer receipt image"} <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          {!previewUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-amber-400 rounded-xl p-6 flex flex-col items-center gap-2 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
            >
              <Upload className="w-8 h-8" />
              <span className="text-sm font-semibold">
                {ar ? "اضغط لاختيار الصورة (JPG / PNG / WebP — حد أقصى 5MB)" : "Click to choose image (JPG / PNG / WebP — max 5MB)"}
              </span>
            </button>
          ) : (
            <div className="relative">
              <img src={previewUrl} alt="Receipt preview" className="w-full max-h-64 object-contain rounded-xl border border-border bg-slate-50 dark:bg-muted" />
              <button
                type="button"
                onClick={() => { setFile(null); setPreviewUrl(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                className="absolute top-2 end-2 p-1.5 bg-card/90 border border-border rounded-lg text-muted-foreground hover:text-red-500 dark:hover:text-red-400 shadow-sm dark:shadow-none"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          )}
          {fileError && <p className="text-xs text-red-500 dark:text-red-400 mt-2 font-semibold">{fileError}</p>}
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 dark:text-muted-foreground mb-2">
            {ar ? "رقم فودافون كاش اللي دفعت منه (اختياري)" : "Vodafone Cash number you paid from (optional)"}
          </label>
          <input
            type="tel"
            dir="ltr"
            value={senderPhone}
            onChange={(e) => setSenderPhone(e.target.value)}
            placeholder="01xxxxxxxxx"
            className="w-full px-4 py-2.5 border border-slate-300 dark:border-white/15 rounded-xl text-slate-800 dark:text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition"
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-slate-700 dark:text-muted-foreground mb-2">
            {ar ? "ملاحظات (اختياري)" : "Notes (optional)"}
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder={ar ? "أي تفاصيل إضافية عن التحويل..." : "Any extra details about the transfer..."}
            className="w-full px-4 py-2.5 border border-slate-300 dark:border-white/15 rounded-xl text-slate-800 dark:text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition resize-none"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!user || !file || uploading || submitting}
        className="w-full py-3.5 rounded-xl text-sm font-extrabold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg dark:shadow-none shadow-amber-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {uploading || submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            {ar ? "بنرسل..." : "Submitting..."}
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            {ar ? "إرسال طلب الدفع" : "Submit payment request"}
          </>
        )}
      </button>
    </div>
  );

  return (
    <div dir={dir as any} className="bg-card/90 backdrop-blur-md rounded-3xl border border-amber-200/70 dark:border-amber-500/70 shadow-xl dark:shadow-none shadow-amber-900/5 overflow-hidden">
      <div className="p-6 sm:p-8">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center">
            <Lock className="w-8 h-8 text-amber-600 dark:text-amber-400" />
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-800 dark:text-foreground leading-relaxed">
            {ar ? "عشان تدخل الكورس ده، كمّل الدفع" : "To access this course, please complete the payment"}
          </h2>
          {course.title && (
            <p className="text-sm text-muted-foreground mt-2 font-semibold">{course.title}</p>
          )}
        </div>

        {loadingRequest ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-8 h-8 text-amber-500 dark:text-amber-400 animate-spin" />
          </div>
        ) : !user ? (
          <div className="text-center space-y-4">
            <p className="text-sm text-slate-600 dark:text-muted-foreground">
              {ar ? "لازم تسجيل الدخول لإرسال طلب الدفع." : "You must be logged in to submit a payment request."}
            </p>
            <button
              onClick={() => navigate("/login")}
              className="px-6 py-3 rounded-xl text-sm font-extrabold bg-amber-500 hover:bg-amber-600 text-white shadow transition-all"
            >
              {ar ? "تسجيل الدخول للمتابعة" : "Login to continue"}
            </button>
          </div>
        ) : request && request.status !== "rejected" && request.status !== "cancelled" ? (
          renderStatusCard(request)
        ) : request && (request.status === "rejected" || request.status === "cancelled") && !showForm ? (
          renderStatusCard(request)
        ) : (
          renderForm()
        )}

        {/* Payment support line */}
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-border text-center">
          <a
            href={whatsappMido}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            {ar ? "محتاج مساعدة في الدفع؟ " : "Need help with payment? "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {ar ? "كلّم مستر ميدو" : "Contact Mr. Mido"}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}

export default PaymentRequestForm;
