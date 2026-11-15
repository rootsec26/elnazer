import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  User,
  Mail,
  Phone,
  BookOpen,
  FileText,
  Send,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { fadeUp, staggerContainer } from "../lib/animations";
import toast from "react-hot-toast";

interface BookingFormProps {
  initialSubject?: string;
}

const COUNTRY_CODES = [
  { code: "+20", label: "مصر (+20)", flag: "🇪🇬" },
  { code: "+966", label: "السعودية (+966)", flag: "🇸🇦" },
  { code: "+971", label: "الإمارات (+971)", flag: "🇦🇪" },
  { code: "+962", label: "الأردن (+962)", flag: "🇯🇴" },
  { code: "+964", label: "العراق (+964)", flag: "🇮🇶" },
  { code: "+967", label: "اليمن (+967)", flag: "🇾🇪" },
  { code: "+213", label: "الجزائر (+213)", flag: "🇩🇿" },
  { code: "+216", label: "تونس (+216)", flag: "🇹🇳" },
  { code: "+218", label: "ليبيا (+218)", flag: "🇱🇾" },
  { code: "+249", label: "السودان (+249)", flag: "🇸🇩" },
  { code: "+20", label: "(+20)", flag: "" },
];

const SUBJECT_OPTIONS = [
  { value: "biology", ar: "الأحياء", en: "Biology" },
  { value: "arabic", ar: "العربي", en: "Arabic" },
  { value: "other", ar: "أخرى", en: "Other" },
];

interface FormState {
  name: string;
  email: string;
  countryCode: string;
  whatsapp: string;
  subject: string;
  contentDetails: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  whatsapp?: string;
  subject?: string;
  contentDetails?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function BookingForm({ initialSubject }: BookingFormProps) {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    countryCode: "+20",
    whatsapp: "",
    subject: initialSubject && SUBJECT_OPTIONS.some((s) => s.value === initialSubject) ? initialSubject : "",
    contentDetails: "",
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fullWhatsapp = useMemo(
    () => `${form.countryCode}${form.whatsapp.replace(/\D/g, "")}`,
    [form.countryCode, form.whatsapp]
  );

  const set = (key: keyof FormState) => (value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: FormErrors = {};

    if (form.name.trim().length < 2) {
      next.name = ar ? "الاسم مطلوب" : "Name is required";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      next.email = ar ? "البريد الإلكتروني غير صحيح" : "Invalid email address";
    }
    const digits = form.whatsapp.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 12) {
      next.whatsapp = ar ? "رقم الواتساب غير صحيح" : "Invalid WhatsApp number";
    }
    if (!form.subject) {
      next.subject = ar ? "اختر المادة" : "Please select a subject";
    }
    if (form.contentDetails.trim().length < 10) {
      next.contentDetails = ar ? "اكتب تفاصيل المحتوى (الحد الأدنى 10 أحرف)" : "Content details required (min 10 characters)";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || submitting) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          whatsapp: fullWhatsapp,
          subject: form.subject,
          contentDetails: form.contentDetails.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit booking");
      }

      setSubmitted(true);
      toast.success(ar ? "تم إرسال طلب الحجز بنجاح" : "Booking request submitted successfully");
    } catch (err: any) {
      toast.error(err?.message || (ar ? "حدث خطأ أثناء الإرسال" : "Something went wrong"));
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm((prev) => ({ ...prev, name: "", email: "", whatsapp: "", contentDetails: "" }));
    setSubmitted(false);
  };

  const inputCls = (hasError?: string) =>
    `w-full rounded-xl border bg-white dark:bg-white/5 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition ${
      hasError
        ? "border-red-400 focus:ring-red-500/20 focus:border-red-400"
        : "border-slate-200 dark:border-white/10 hover:border-blue-300 focus:ring-blue-500/20 focus:border-blue-400"
    }`;

  const labelCls = "block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5";

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-card border border-border rounded-3xl p-8 md:p-12 text-center space-y-4"
      >
        <div className="w-20 h-20 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-10 h-10 text-emerald-500" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
          {ar ? "تم استلام طلبك بنجاح" : "Booking request received"}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {ar
            ? "شكراً لاهتمامك! هنراجع طلبك ونتواصل معاك على الواتساب في أقرب وقت."
            : "Thank you! We'll review your request and reach out to you on WhatsApp soon."}
        </p>
        <button
          onClick={resetForm}
          className="inline-flex items-center gap-2 mt-4 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors"
        >
          {ar ? "إرسال طلب آخر" : "Submit another request"}
        </button>
      </motion.div>
    );
  }

  return (
    <motion.form
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      onSubmit={handleSubmit}
      noValidate
      className="bg-card border border-border rounded-3xl p-6 md:p-8 space-y-5 shadow-sm dark:shadow-none"
    >
      {/* Name */}
      <motion.div variants={fadeUp}>
        <label htmlFor="booking-name" className={labelCls}>
          {ar ? "الاسم (اسم المدرس)" : "Name (Teacher's name)"} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <User className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            id="booking-name"
            type="text"
            value={form.name}
            onChange={(e) => set("name")(e.target.value)}
            placeholder={ar ? "اكتب اسمك بالكامل" : "Your full name"}
            className={`${inputCls(errors.name)} pe-10`}
            maxLength={100}
          />
        </div>
        {errors.name && <p className="mt-1 text-xs font-semibold text-red-500">{errors.name}</p>}
      </motion.div>

      {/* Email */}
      <motion.div variants={fadeUp}>
        <label htmlFor="booking-email" className={labelCls}>
          {ar ? "البريد الإلكتروني" : "Email"} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
          <input
            id="booking-email"
            type="email"
            dir="ltr"
            value={form.email}
            onChange={(e) => set("email")(e.target.value)}
            placeholder="teacher@example.com"
            className={`${inputCls(errors.email)} pe-10 text-left`}
            maxLength={254}
          />
        </div>
        {errors.email && <p className="mt-1 text-xs font-semibold text-red-500">{errors.email}</p>}
      </motion.div>

      {/* WhatsApp */}
      <motion.div variants={fadeUp}>
        <label htmlFor="booking-whatsapp" className={labelCls}>
          {ar ? "رقم الواتساب" : "WhatsApp number"} <span className="text-red-500">*</span>
        </label>
        <div className="flex gap-2">
          <select
            value={form.countryCode}
            onChange={(e) => set("countryCode")(e.target.value)}
            className="w-32 sm:w-36 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            aria-label={ar ? "كود الدولة" : "Country code"}
          >
            {COUNTRY_CODES.map((c, i) => (
              <option key={i} value={c.code}>
                {c.flag ? `${c.flag} ${c.code}` : c.code}
              </option>
            ))}
          </select>
          <div className="relative flex-1">
            <Phone className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
            <input
              id="booking-whatsapp"
              type="tel"
              dir="ltr"
              inputMode="numeric"
              value={form.whatsapp}
              onChange={(e) => set("whatsapp")(e.target.value.replace(/[^\d\s\-()]/g, ""))}
              placeholder="10XXXXXXXX"
              className={`${inputCls(errors.whatsapp)} pe-10 text-left`}
              maxLength={15}
            />
          </div>
        </div>
        {errors.whatsapp && <p className="mt-1 text-xs font-semibold text-red-500">{errors.whatsapp}</p>}
      </motion.div>

      {/* Subject */}
      <motion.div variants={fadeUp}>
        <label htmlFor="booking-subject" className={labelCls}>
          {ar ? "المادة" : "Subject"} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <BookOpen className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
          <select
            id="booking-subject"
            value={form.subject}
            onChange={(e) => set("subject")(e.target.value)}
            className={`${inputCls(errors.subject)} pe-10 appearance-none`}
          >
            <option value="" disabled>
              {ar ? "اختر المادة" : "Select subject"}
            </option>
            {SUBJECT_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {ar ? s.ar : s.en}
              </option>
            ))}
          </select>
        </div>
        {errors.subject && <p className="mt-1 text-xs font-semibold text-red-500">{errors.subject}</p>}
      </motion.div>

      {/* Content details */}
      <motion.div variants={fadeUp}>
        <label htmlFor="booking-details" className={labelCls}>
          {ar ? "تفاصيل المحتوى" : "Content details"} <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <FileText className="absolute right-3.5 top-3.5 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
          <textarea
            id="booking-details"
            value={form.contentDetails}
            onChange={(e) => set("contentDetails")(e.target.value)}
            placeholder={
              ar
                ? "اكتب تفاصيل المحتوى: الصفوف المستهدفة، نوع المحتوى، عدد الحصص، المعايير المتوقعة... إلخ"
                : "Target grades, content type, number of sessions, expected outcomes... etc."
            }
            rows={5}
            maxLength={2000}
            className={`${inputCls(errors.contentDetails)} pe-10 resize-y min-h-[130px]`}
          />
        </div>
        <div className="mt-1 flex justify-between items-center">
          {errors.contentDetails ? (
            <p className="text-xs font-semibold text-red-500">{errors.contentDetails}</p>
          ) : (
            <span />
          )}
          <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
            {form.contentDetails.length}/2000
          </span>
        </div>
      </motion.div>

      {/* Submit */}
      <motion.div variants={fadeUp}>
        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm px-6 py-3.5 rounded-2xl shadow-lg dark:shadow-none shadow-blue-600/30 transition-all"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          {submitting
            ? ar ? "جاري الإرسال..." : "Submitting..."
            : ar ? "إرسال طلب الحجز" : "Submit booking request"}
        </button>
      </motion.div>
    </motion.form>
  );
}

export default BookingForm;
