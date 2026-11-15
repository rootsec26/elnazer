import React, { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { Card, CardContent, Button, Badge } from "./ui";
import {
  CalendarClock,
  Search,
  Eye,
  X,
  MessageCircle,
  Loader2,
  Mail,
} from "lucide-react";
import { toast } from "react-hot-toast";

type BookingStatus = "new" | "contacted" | "approved" | "rejected";

interface Booking {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  subject: string;
  content_details: string;
  status: BookingStatus;
  created_at: string;
}

const STATUS_FILTERS: { key: BookingStatus | "all"; ar: string; en: string }[] = [
  { key: "new", ar: "جديد", en: "New" },
  { key: "contacted", ar: "تم التواصل", en: "Contacted" },
  { key: "approved", ar: "مقبول", en: "Approved" },
  { key: "rejected", ar: "مرفوض", en: "Rejected" },
  { key: "all", ar: "الكل", en: "All" },
];

const SUBJECT_LABELS: Record<string, { ar: string; en: string }> = {
  biology: { ar: "الأحياء", en: "Biology" },
  arabic: { ar: "العربي", en: "Arabic" },
  other: { ar: "أخرى", en: "Other" },
};

export function BookingsTab() {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<BookingStatus | "all">("new");
  const [searchTerm, setSearchTerm] = useState("");
  const [selected, setSelected] = useState<Booking | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) throw error;
      setBookings((data || []) as Booking[]);
    } catch (err) {
      console.error("Error fetching bookings:", err);
      toast.error(ar ? "خطأ في تحميل طلبات الحجز" : "Failed to load booking requests");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const newCount = bookings.filter((b) => b.status === "new").length;

  const filtered = bookings.filter((b) => {
    const matchesStatus = activeFilter === "all" || b.status === activeFilter;
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.email.toLowerCase().includes(q) ||
      b.whatsapp.includes(q);
    return matchesStatus && matchesSearch;
  });

  const statusBadge = (status: BookingStatus) => {
    const map: Record<BookingStatus, { ar: string; en: string; cls: string }> = {
      new: { ar: "جديد", en: "New", cls: "bg-blue-100 dark:bg-blue-500/15 text-blue-800 border-blue-200 dark:border-blue-400/30" },
      contacted: { ar: "تم التواصل", en: "Contacted", cls: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/30" },
      approved: { ar: "مقبول", en: "Approved", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
      rejected: { ar: "مرفوض", en: "Rejected", cls: "bg-red-100 text-red-800 border-red-200" },
    };
    const s = map[status];
    return <Badge className={`${s.cls} border`}>{ar ? s.ar : s.en}</Badge>;
  };

  const subjectLabel = (subject: string) => {
    const s = SUBJECT_LABELS[subject];
    return s ? (ar ? s.ar : s.en) : subject;
  };

  const handleStatusChange = async (booking: Booking, status: BookingStatus) => {
    if (status === booking.status) return;
    setUpdatingId(booking.id);
    try {
      const { error } = await supabase
        .from("bookings")
        .update({ status })
        .eq("id", booking.id);
      if (error) throw error;
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status } : b)));
      if (selected?.id === booking.id) setSelected({ ...selected, status });
      toast.success(ar ? "تم تحديث الحالة" : "Status updated");
    } catch (err) {
      console.error("Error updating booking status:", err);
      toast.error(ar ? "فشل تحديث الحالة" : "Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const whatsappLink = (phone: string) => {
    const digits = phone.replace(/\D/g, "");
    const text = encodeURIComponent(
      ar
        ? "مرحباً، معاك منصة مسار. بنراجع طلب الحجز بتاعك وعايزين نتواصل معاك."
        : "Hello, this is Masar platform. We're reviewing your booking request."
    );
    return `https://wa.me/${digits}?text=${text}`;
  };

  const statusSelect = (booking: Booking, compact = false) => (
    <select
      value={booking.status}
      disabled={updatingId === booking.id}
      onChange={(e) => handleStatusChange(booking, e.target.value as BookingStatus)}
      onClick={(e) => e.stopPropagation()}
      className={`bg-white border border-slate-200 text-slate-700 text-xs font-bold px-2.5 py-1.5 rounded-lg hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition disabled:opacity-50 ${compact ? "" : ""}`}
      aria-label={ar ? "تغيير الحالة" : "Change status"}
    >
      {STATUS_FILTERS.filter((f) => f.key !== "all").map((f) => (
        <option key={f.key} value={f.key}>
          {ar ? f.ar : f.en}
        </option>
      ))}
    </select>
  );

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="w-10 h-10 text-blue-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-500 dark:text-slate-400">{ar ? "جاري تحميل طلبات الحجز..." : "Loading booking requests..."}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
          <CalendarClock className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-tight">
            {ar ? "طلبات الحجز" : "Booking Requests"}
          </h2>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-0.5">
            {ar ? "طلبات المدرسين لإضافة محتوى جديد للمنصة" : "Teacher requests to add new content to the platform"}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="relative w-full md:w-96">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 w-4 h-4" />
          <input
            type="text"
            placeholder={ar ? "بحث بالاسم أو البريد أو الواتساب..." : "Search by name, email, or WhatsApp..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pr-10 pl-4 py-2 border border-slate-200 dark:border-white/10 rounded-lg bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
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
              {f.key === "new" && newCount > 0 && (
                <span className="ms-1.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
                  {newCount}
                </span>
              )}
            </Button>
          ))}
        </div>
      </div>

      {/* List */}
      <div className="grid grid-cols-1 gap-4">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <CalendarClock className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 dark:text-slate-400">
                {ar ? "لا توجد طلبات مطابقة" : "No matching booking requests"}
              </p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((booking) => (
            <Card key={booking.id} className="overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col md:flex-row items-center p-4 gap-4">
                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex justify-between items-start mb-2 gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 truncate">{booking.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">{booking.email}</p>
                      </div>
                      {statusBadge(booking.status)}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-blue-700">{subjectLabel(booking.subject)}</span>
                      <span>•</span>
                      <span dir="ltr">{booking.whatsapp}</span>
                      <span>•</span>
                      <span>{new Date(booking.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
                    <div className="hidden sm:block">{statusSelect(booking)}</div>
                    <Button size="sm" variant="outline" onClick={() => setSelected(booking)}>
                      <Eye className="w-4 h-4 ml-1" />
                      {ar ? "التفاصيل" : "Details"}
                    </Button>
                    <Button
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => window.open(whatsappLink(booking.whatsapp), "_blank", "noopener,noreferrer")}
                    >
                      <MessageCircle className="w-4 h-4 ml-1" />
                      WhatsApp
                    </Button>
                  </div>
                </div>
                <div className="sm:hidden px-4 pb-4 -mt-1 flex items-center gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{ar ? "الحالة:" : "Status:"}</span>
                  {statusSelect(booking)}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white dark:bg-[#0B1530] rounded-2xl shadow-2xl dark:shadow-none max-w-2xl w-full border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {ar ? "تفاصيل طلب الحجز" : "Booking Request Details"}
                  </h3>
                  <p className="text-xs font-bold text-blue-600">{subjectLabel(selected.subject)}</p>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />

              <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "الاسم" : "Name"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{selected.name}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "البريد الإلكتروني" : "Email"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100 break-all" dir="ltr">{selected.email}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "الواتساب" : "WhatsApp"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">{selected.whatsapp}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "تاريخ الطلب" : "Submitted"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {new Date(selected.created_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                  </p>
                </div>
                <div className="col-span-2 bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "تفاصيل المحتوى" : "Content details"}</p>
                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">{selected.content_details}</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  {statusBadge(selected.status)}
                  {statusSelect(selected)}
                </div>
                <div className="flex gap-2 flex-wrap">
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => window.open(whatsappLink(selected.whatsapp), "_blank", "noopener,noreferrer")}
                  >
                    <MessageCircle className="w-4 h-4 ml-1" />
                    WhatsApp
                  </Button>
                  <a
                    href={`mailto:${selected.email}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200 dark:hover:bg-white/[0.10] text-slate-700 dark:text-slate-200 transition-all"
                  >
                    <Mail className="w-4 h-4" />
                    Email
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BookingsTab;
