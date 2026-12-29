import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { ConfirmModal } from "./ui/ConfirmModal";
import { fetchAdminSupportTickets, categoryLabel, type AdminSupportTicket } from "../lib/supportTickets";
import { formatEgyptianPhoneForDisplay, normalizeEgyptianPhone } from "../lib/egyptianPhone";
import { isDeveloperEmail } from "../constants/developer";
import {
  Users,
  UserCheck,
  LifeBuoy,
  CreditCard,
  RefreshCw,
  Loader2,
  MessageCircle,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  GraduationCap,
  Clock3,
} from "lucide-react";
import toast from "react-hot-toast";

interface ActivationRow {
  id: string;
  email: string | null;
  full_name: string | null;
  academic_level: string | null;
  account_status: "pending" | "active" | "rejected" | "suspended";
  student_phone: string | null;
  parent_phone: string | null;
  student_phone_verified: boolean;
  parent_phone_verified: boolean;
  created_at: string;
}

interface ListResponse {
  rows: ActivationRow[];
  counts: Record<string, number>;
}

interface Props {
  onNavigateTab?: (tab: string) => void;
}

function waLink(phone: string | null) {
  const normalized = normalizeEgyptianPhone(phone);
  if (!normalized) return "";
  const international = normalized.startsWith("20") ? normalized : `20${normalized.replace(/^0+/, "")}`;
  return `https://wa.me/${international}`;
}

export function AdminOverviewTab({ onNavigateTab }: Props) {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [loading, setLoading] = useState(true);
  const [activations, setActivations] = useState<ListResponse | null>(null);
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [pendingPayments, setPendingPayments] = useState(0);
  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [gradeDist, setGradeDist] = useState<{ level: string; count: number }[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmActivate, setConfirmActivate] = useState<ActivationRow | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [actRes, ticketsRes, paymentsRes, usersRes, profilesRes] = await Promise.allSettled([
        supabase.rpc("admin_activation_list", {
          p_tab: "pending",
          p_search: "",
          p_page: 1,
          p_page_size: 6,
        }),
        fetchAdminSupportTickets(),
        supabase
          .from("payment_requests")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase.rpc("admin_all_users").select("user_id,user_role,email"),
        supabase.from("profiles").select("id, academic_level"),
      ]);

      if (actRes.status === "fulfilled") {
        const res = actRes.value;
        if (res.error) throw res.error;
        setActivations((res.data ?? { rows: [], counts: {} }) as ListResponse);
      } else {
        throw actRes.reason;
      }

      if (ticketsRes.status === "fulfilled") {
        setTickets(ticketsRes.value);
      } else {
        setTickets([]);
      }

      if (paymentsRes.status === "fulfilled") {
        setPendingPayments(paymentsRes.value.count ?? 0);
      } else {
        setPendingPayments(0);
      }

      if (usersRes.status === "fulfilled" && !usersRes.value.error && profilesRes.status === "fulfilled" && !profilesRes.value.error) {
        const students = ((usersRes.value.data ?? []) as { user_id: string; user_role: string | null; email?: string | null }[])
          .filter((u) => u.user_role === "student" && !isDeveloperEmail(u.email))
          .map((u) => u.user_id);
        setTotalStudents(students.length);
        const studentIds = new Set(students);
        const dist = new Map<string, number>();
        for (const p of (profilesRes.value.data ?? []) as { id: string; academic_level: string | null }[]) {
          if (!studentIds.has(p.id)) continue;
          const level = (p.academic_level ?? "").trim() || (ar ? "غير محدد" : "Unspecified");
          dist.set(level, (dist.get(level) ?? 0) + 1);
        }
        setGradeDist(
          [...dist.entries()]
            .map(([level, count]) => ({ level, count }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 8)
        );
      } else {
        setTotalStudents(null);
        setGradeDist([]);
      }
    } catch (err: any) {
      console.error(err);
      toast.error(ar ? "فشل تحميل نظرة عامة" : "Failed to load overview");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const pendingCount = activations?.counts?.pending ?? activations?.rows.length ?? 0;
  const pendingRows = activations?.rows ?? [];

  const openTickets = useMemo(
    () => tickets.filter((t) => t.status === "open" || t.status === "in_progress"),
    [tickets]
  );
  const urgentTickets = useMemo(
    () => openTickets.filter((t) => t.priority === "high" || t.category === "payment"),
    [openTickets]
  );
  const recentTickets = useMemo(
    () => [...openTickets].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5),
    [openTickets]
  );

  const activateRow = async (row: ActivationRow, force: boolean) => {
    try {
      setBusyId(row.id);
      const { data, error } = await supabase.rpc("admin_activation_set_status", {
        p_student_id: row.id,
        p_status: "active",
        p_notes: null,
        p_force: force,
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || "Action failed");
      toast.success(ar ? "تم تفعيل الحساب" : "Account activated");
      await fetchAll();
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("activation_requires_verified_phones")) {
        toast.error(ar ? "الأرقام مش متأكدة — استخدم التفعيل الإجباري" : "Phones not verified — use forced activation");
      } else {
        toast.error(msg || (ar ? "فشلت العملية" : "Action failed"));
      }
    } finally {
      setBusyId(null);
      setConfirmActivate(null);
    }
  };

  const onActivateClick = (row: ActivationRow) => {
    if (row.student_phone_verified && row.parent_phone_verified) {
      void activateRow(row, false);
      return;
    }
    setConfirmActivate(row);
  };

  const maxGradeCount = gradeDist[0]?.count ?? 1;
  const urgentCount = urgentTickets.length + pendingPayments;

  const statCards = [
    {
      key: "students",
      icon: Users,
      label: ar ? "إجمالي الطلاب" : "Total students",
      value: totalStudents,
      accent: "text-blue-400",
      ring: "border-blue-400/20 bg-blue-400/10",
      onClick: () => onNavigateTab?.("students"),
    },
    {
      key: "pending",
      icon: UserCheck,
      label: ar ? "بانتظار التفعيل (واتساب)" : "Pending activation (WhatsApp)",
      value: activations ? pendingCount : null,
      accent: "text-amber-400",
      ring: "border-amber-400/20 bg-amber-400/10",
      onClick: () => onNavigateTab?.("activation_requests"),
    },
    {
      key: "tickets",
      icon: LifeBuoy,
      label: ar ? "بلاغات مفتوحة" : "Open tickets",
      value: tickets.length ? openTickets.length : null,
      accent: "text-sky-400",
      ring: "border-sky-400/20 bg-sky-400/10",
      onClick: () => onNavigateTab?.("support_tickets"),
    },
    {
      key: "payments",
      icon: CreditCard,
      label: ar ? "مشاكل دفع عاجلة" : "Urgent payment issues",
      value: tickets.length || pendingPayments ? urgentCount : null,
      accent: "text-red-400",
      ring: "border-red-400/20 bg-red-400/10",
      onClick: () => onNavigateTab?.("payment_requests"),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">
            {ar ? "نظرة عامة سريعة" : "Quick Overview"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {ar ? "أهم مؤشرات المنصة في مكان واحد" : "The platform's key metrics in one place"}
          </p>
        </div>
        <button
          onClick={fetchAll}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] px-4 py-2 text-sm font-bold text-slate-600 dark:text-slate-300"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          {ar ? "تحديث" : "Refresh"}
        </button>
      </div>

      {loading && !activations ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-10 w-10 animate-spin text-amber-500" />
        </div>
      ) : (
        <>
          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.key}
                  onClick={card.onClick}
                  className="group rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] p-4 text-start transition hover:border-blue-300 dark:hover:border-blue-400/40"
                >
                  <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${card.ring}`}>
                    <Icon className={`h-5 w-5 ${card.accent}`} />
                  </div>
                  <div className="mt-3 text-2xl font-black tabular-nums text-slate-800 dark:text-slate-100">
                    {card.value ?? "—"}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400 leading-5">
                    {card.label}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            {/* Grade distribution */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] p-4 lg:col-span-2">
              <div className="mb-3 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-emerald-500" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {ar ? "توزيع الطلاب حسب الصف" : "Students by grade"}
                </h3>
              </div>
              {gradeDist.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  {ar ? "لا توجد بيانات" : "No data"}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {gradeDist.map((g) => (
                    <div key={g.level}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">{g.level}</span>
                        <span className="font-black tabular-nums text-slate-500 dark:text-slate-400">{g.count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.07]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                          style={{ width: `${Math.max(4, (g.count / maxGradeCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending activations */}
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] p-4 lg:col-span-3">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock3 className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {ar ? "آخر طلبات التفعيل المعلقة" : "Latest pending activations"}
                  </h3>
                </div>
                <button
                  onClick={() => onNavigateTab?.("activation_requests")}
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-300 hover:underline"
                >
                  {ar ? "عرض الكل" : "View all"}
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
              {pendingRows.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  {ar ? "لا توجد طلبات معلقة" : "No pending requests"}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {pendingRows.map((row) => {
                    const link = waLink(row.student_phone);
                    return (
                      <li key={row.id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                            {row.full_name || row.email || "—"}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400" dir="ltr">
                            <span className="font-mono">{row.student_phone ? formatEgyptianPhoneForDisplay(row.student_phone) : "—"}</span>
                            {link && (
                              <a href={link} target="_blank" rel="noreferrer" className="text-emerald-600 hover:text-emerald-500" title={ar ? "واتساب" : "WhatsApp"}>
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            )}
                          </div>
                        </div>
                        <button
                          disabled={busyId === row.id}
                          onClick={() => onActivateClick(row)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          {busyId === row.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShieldCheck className="h-3 w-3" />}
                          {ar ? "تفعيل" : "Activate"}
                        </button>
                        <button
                          onClick={() => onNavigateTab?.("activation_requests")}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.06]"
                        >
                          {ar ? "التفاصيل" : "Details"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Recent open tickets */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <LifeBuoy className="h-4 w-4 text-sky-500" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {ar ? "آخر بلاغات الدعم الفني المفتوحة" : "Latest open support tickets"}
                </h3>
                {urgentTickets.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-400/10 px-2 py-0.5 text-[11px] font-bold text-red-300">
                    <AlertTriangle className="h-3 w-3" />
                    {urgentTickets.length} {ar ? "عاجل" : "urgent"}
                  </span>
                )}
              </div>
              <button
                onClick={() => onNavigateTab?.("support_tickets")}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-300 hover:underline"
              >
                {ar ? "عرض الكل" : "View all"}
                <ExternalLink className="h-3 w-3" />
              </button>
            </div>
            {recentTickets.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                {ar ? "لا توجد بلاغات مفتوحة" : "No open tickets"}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {recentTickets.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-400">{t.ticket_number}</span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-slate-400">
                          {categoryLabel(t.category, ar)}
                        </span>
                        {(t.priority === "high" || t.category === "payment") && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-400/10 px-2 py-0.5 text-[10px] font-bold text-red-300">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {ar ? "عاجل" : "Urgent"}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {t.subject}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {t.student_name || t.student_email || "—"} · {new Date(t.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}
                      </div>
                    </div>
                    <button
                      onClick={() => onNavigateTab?.("support_tickets")}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
                    >
                      {ar ? "فتح والرد" : "Open & reply"}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <ConfirmModal
        isOpen={!!confirmActivate}
        title={ar ? "تفعيل إجباري" : "Force activation"}
        message={ar ? "أرقام هذا الطالب مش كلها متأكدة. متأكد إنك عايز تفعيل الحساب؟" : "Not all of this student's phones are verified. Activate anyway?"}
        confirmLabel={ar ? "تفعيل" : "Activate"}
        cancelLabel={ar ? "إلغاء" : "Cancel"}
        variant="warning"
        onCancel={() => setConfirmActivate(null)}
        onConfirm={() => confirmActivate && void activateRow(confirmActivate, true)}
      />
    </div>
  );
}

export default AdminOverviewTab;
