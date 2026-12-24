import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  CheckCircle2,
  Clock3,
  Copy,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import {
  buildWhatsAppUrl,
  fetchMyActivationStatus,
  parentWhatsAppMessage,
  submitStudentVerification,
  verificationWhatsAppMessage,
} from "../lib/accountActivation";
import { SUPPORT_CONTACT_LIST } from "../config/supportContacts";
import type { MyActivationStatus } from "../lib/accountActivation";
import {
  formatEgyptianPhoneForDisplay,
  isValidEgyptianPhone,
  phonesAreDifferent,
} from "../lib/egyptianPhone";
import { checkRateLimit } from "../utils/rateLimiter";

function PhoneBadge({
  label,
  phone,
  verified,
  ar,
}: {
  label: string;
  phone: string | null;
  verified: boolean;
  ar: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-4 py-3">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</div>
        <div className="mt-1 font-mono text-sm text-slate-800 dark:text-slate-100" dir="ltr">
          {phone ? formatEgyptianPhoneForDisplay(phone) : ar ? "غير مسجل" : "Not provided"}
        </div>
      </div>
      <div
        className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
          verified
            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30"
            : "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30"
        }`}
      >
        {verified ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock3 className="h-3.5 w-3.5" />}
        {verified ? (ar ? "تم التأكيد" : "Verified") : (ar ? "قيد الانتظار" : "Pending")}
      </div>
    </div>
  );
}

export default function VerificationPage() {
  const { user, loading: authLoading } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const [status, setStatus] = useState<MyActivationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studentPhone, setStudentPhone] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchMyActivationStatus();
      setStatus(data);
      setStudentPhone(data.student_phone ? formatEgyptianPhoneForDisplay(data.student_phone) : "");
      setParentPhone(data.parent_phone ? formatEgyptianPhoneForDisplay(data.parent_phone) : "");
    } catch (e: any) {
      setError(e?.message || (ar ? "تعذر تحميل حالة الحساب" : "Failed to load account status"));
    } finally {
      setLoading(false);
    }
  }, [user, ar]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime: the moment an admin approves/rejects, refresh status so an
  // approved student is released into the platform automatically.
  useEffect(() => {
    if (!user?.id) return;
    let channel: RealtimeChannel | null = null;
    try {
      channel = supabase
        .channel(`activation-status-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "student_activation_profiles",
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            load();
          }
        )
        .subscribe();
    } catch {
      // Realtime is best-effort — the manual refresh button covers failures.
    }
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [user?.id, load]);

  const copy = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage);
    } catch {
      toast.error(ar ? "تعذر النسخ" : "Copy failed");
    }
  };

  const handleSubmitPhones = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!isValidEgyptianPhone(studentPhone) || !isValidEgyptianPhone(parentPhone)) {
      toast.error(ar ? "أدخل رقم موبايل مصري صحيح للطالب وولي الأمر" : "Enter a valid Egyptian mobile number for student and parent");
      return;
    }
    if (!phonesAreDifferent(studentPhone, parentPhone)) {
      toast.error(ar ? "رقم الطالب لازم يكون مختلف عن رقم ولي الأمر" : "Student phone must differ from parent phone");
      return;
    }
    const rate = checkRateLimit("verification_submit", 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      toast.error(ar ? `محاولات كثيرة. حاول بعد ${rate.retryAfterSeconds} ثانية` : `Too many attempts. Try again in ${rate.retryAfterSeconds}s`);
      return;
    }
    try {
      setSubmitting(true);
      const next = await submitStudentVerification(studentPhone, parentPhone);
      setStatus(next);
      toast.success(ar ? "تم حفظ الأرقام وتوليد كود التفعيل" : "Phones saved and activation code generated");
    } catch (err: any) {
      const code = err?.code;
      const message = err?.message || "";
      if (code === "23505" || message.includes("student_phone_taken")) {
        toast.error(ar ? "رقم الطالب مستخدم في حساب آخر" : "Student phone is already used by another account");
      } else if (message.includes("invalid_student_phone") || message.includes("invalid_parent_phone")) {
        toast.error(ar ? "رقم غير صحيح" : "Invalid phone number");
      } else if (message.includes("phones_must_differ")) {
        toast.error(ar ? "رقم الطالب لازم يكون مختلف عن رقم ولي الأمر" : "Student phone must differ from parent phone");
      } else if (message.includes("phones_locked_by_admin")) {
        toast.error(ar ? "تم تأكيد أرقامك من الإدارة ولا يمكن تعديلها" : "Your phones were confirmed by admin and cannot be changed");
      } else if (message.includes("rate_limited") || code === "42900") {
        toast.error(ar ? "محاولات كثيرة. حاول لاحقاً" : "Too many attempts. Try again later");
      } else {
        toast.error(ar ? "فشل حفظ الأرقام" : "Failed to save phones");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const verificationUrl = useMemo(() => `${window.location.origin}/verify-account`, []);

  const studentName = useMemo(() => {
    const meta = (user?.user_metadata || {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
    return (
      str(meta.full_name) ||
      str(meta.name) ||
      [str(meta.first_name), str(meta.last_name)].filter(Boolean).join(" ") ||
      user?.email?.split("@")[0] ||
      null
    );
  }, [user]);

  const parentPhoneDisplay = useMemo(
    () => (status?.parent_phone ? formatEgyptianPhoneForDisplay(status.parent_phone) : null),
    [status?.parent_phone]
  );

  const waUrls = useMemo(() => {
    if (!status?.verification_code) return [];
    const message = verificationWhatsAppMessage(
      status.verification_code,
      studentName,
      parentPhoneDisplay
    );
    return SUPPORT_CONTACT_LIST.map((contact) => ({
      contact,
      url: buildWhatsAppUrl(contact.phone, message),
    }));
  }, [status?.verification_code, studentName, parentPhoneDisplay]);

  const parentMessage = useMemo(() => {
    if (!status?.verification_code) return "";
    return parentWhatsAppMessage(
      status.verification_code,
      verificationUrl,
      studentName,
      parentPhoneDisplay
    );
  }, [status?.verification_code, verificationUrl, studentName, parentPhoneDisplay]);

  if (authLoading || loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-slate-50 dark:bg-[#090d16]">
        <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (!status) {
    return (
      <div className="min-h-[calc(100vh-80px)] flex items-center justify-center bg-slate-50 dark:bg-[#090d16] p-4">
        <div className="max-w-md w-full rounded-3xl border border-red-200 dark:border-red-500/30 bg-white dark:bg-[#131c2e] p-6 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{error || (ar ? "تعذر التحميل" : "Failed to load")}</p>
          <button onClick={load} className="mt-4 rounded-xl bg-amber-500 px-5 py-2 text-sm font-bold text-white">
            {ar ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      </div>
    );
  }

  if (status.account_status === "active") {
    return <Navigate to="/" replace />;
  }

  const needsSetup = status.needs_setup || !status.has_activation_row;
  const isPending = status.account_status === "pending";
  const isRejected = status.account_status === "rejected";
  const isSuspended = status.account_status === "suspended";

  return (
    <div className="min-h-[calc(100vh-80px)] bg-gradient-to-br from-amber-50/60 via-orange-50/30 to-slate-50 dark:from-[#1d1815] dark:via-[#171310] dark:to-[#14100c] p-4">
      <div className="mx-auto max-w-2xl rounded-3xl border border-amber-200/80 dark:border-amber-500/30 bg-white/95 dark:bg-[#131c2e]/95 p-6 shadow-xl dark:shadow-none sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Smartphone className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-black text-slate-800 dark:text-slate-100">
            {ar ? "خطوة التحقق" : "Verification Step"}
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {ar
              ? "حسابك قيد المراجعة، هيتم تفعيله بعد مراجعة المستر. ابعت الكود من رقمك ومن رقم ولي الأمر."
              : "Your account is under review and will be activated after the admin reviews it. Send the code from your number and your parent's number."}
          </p>
        </div>

        {(isRejected || isSuspended) && (
          <div className="mt-6 rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="h-4 w-4" />
              {isRejected ? (ar ? "تم رفض الحساب" : "Account rejected") : (ar ? "الحساب موقوف" : "Account suspended")}
            </div>
            {status.admin_notes && <p className="mt-2">{status.admin_notes}</p>}
          </div>
        )}

        {((isPending && needsSetup) || isRejected) && (
          <form onSubmit={handleSubmitPhones} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-bold text-slate-700 dark:text-slate-200">
                {ar ? "رقم الطالب" : "Student phone"}
              </label>
              <input
                value={studentPhone}
                onChange={(e) => setStudentPhone(e.target.value)}
                inputMode="tel"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                className="w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-4 py-3 text-sm text-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-slate-700 dark:text-slate-200">
                {ar ? "رقم ولي الأمر" : "Parent phone"}
              </label>
              <input
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                inputMode="tel"
                dir="ltr"
                placeholder="01xxxxxxxxx"
                className="w-full rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-4 py-3 text-sm text-slate-800 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-sm font-black text-white transition hover:bg-amber-600 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {ar ? "حفظ الأرقام وتوليد الكود" : "Save phones and generate code"}
            </button>
          </form>
        )}

        {isPending && !needsSetup && status.verification_code && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-5 text-center">
              <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                {ar ? "كود التفعيل" : "Activation code"}
              </div>
              <div className="mt-2 font-mono text-4xl font-black tracking-[0.3em] text-slate-900 dark:text-white" dir="ltr">
                {status.verification_code}
              </div>
              <button
                type="button"
                onClick={() => copy(status.verification_code || "", ar ? "تم نسخ الكود" : "Code copied")}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 dark:border-amber-500/30 bg-white dark:bg-white/[0.06] px-4 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300"
              >
                <Copy className="h-3.5 w-3.5" />
                {ar ? "نسخ الكود" : "Copy code"}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <PhoneBadge label={ar ? "رقم الطالب" : "Student phone"} phone={status.student_phone} verified={status.student_phone_verified} ar={ar} />
              <PhoneBadge label={ar ? "رقم ولي الأمر" : "Parent phone"} phone={status.parent_phone} verified={status.parent_phone_verified} ar={ar} />
            </div>

            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {waUrls.map(({ contact, url }) => (
                  <a
                    key={contact.id}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-black text-white transition hover:bg-emerald-600"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {ar ? `ابعت الكود لـ${contact.nameAr}` : `Send code to ${contact.nameEn}`}
                  </a>
                ))}
              </div>
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                {ar
                  ? "ابعت الكود من رقمك لأي رقم من الاتنين. ولي الأمر يقدر يبعت من رقمه لأي رقم فيهم كمان."
                  : "Send the code from your number to either contact. Your parent can send it from their number to either one too."}
              </p>
              <button
                type="button"
                onClick={() => copy(parentMessage, ar ? "تم نسخ الرسالة" : "Message copied")}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-5 py-3 text-sm font-black text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-white/[0.07]"
              >
                <User className="h-4 w-4" />
                {ar ? "انسخ رسالة ولي الأمر" : "Copy parent message"}
              </button>
            </div>

            <p className="text-center text-xs leading-6 text-slate-500 dark:text-slate-400">
              {ar
                ? "بعد ما ولي الأمر يبعت الكود من رقمه، هتظهر الحالة ✅ وهنا هتقدر تتابع التفعيل."
                : "After your parent sends the code from their number, the status will show ✅ and you can follow activation here."}
            </p>

            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="mx-auto flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-5 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-white/[0.07] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              {ar ? "إعادة فحص الحالة" : "Re-check status"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
