import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  Ban,
  Check,
  Clock,
  EyeOff,
  FileText,
  Flag,
  Loader2,
  Megaphone,
  MessagesSquare,
  RefreshCw,
  RotateCcw,
  Trash2,
  UserMinus,
  Users,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { supabase } from "../lib/supabase";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { formatCommunityTime, isSafeCommunityMediaUrl } from "../lib/community";
import {
  deleteCommunityMessage,
  getCommunityAdminMessages,
  getCommunityAdminOverview,
  getCommunityReports,
  moderateCommunityMember,
  permanentlyDeleteCommunityMessage,
  removeCommunityMember,
  restoreCommunityMessage,
  reviewCommunityJoinRequest,
  reviewCommunityReport,
  setCommunityAnnouncementMode,
  type CommunityAdminGroupRow,
  type CommunityAdminMessageRow,
  type CommunityAdminOverview,
  type CommunityJoinRequestRow,
  type CommunityModerationAction,
  type CommunityReportRow,
} from "../lib/communityApi";

const isAr = (language: string) => language === "ar";

const REASON_STYLES: Record<string, string> = {
  spam: "bg-orange-500/10 text-orange-600 dark:text-orange-300",
  harassment: "bg-red-500/10 text-red-600 dark:text-red-300",
  impersonation: "bg-violet-500/10 text-violet-600 dark:text-violet-300",
  inappropriate: "bg-rose-500/10 text-rose-600 dark:text-rose-300",
  other: "bg-slate-500/10 text-slate-500 dark:text-slate-300",
};

function reasonLabel(reason: string, ar: boolean): string {
  const map: Record<string, [string, string]> = {
    spam: ["Spam", "سبام"],
    harassment: ["Harassment", "تنمر / مضايقة"],
    impersonation: ["Impersonation", "انتحال شخصية"],
    inappropriate: ["Inappropriate", "محتوى غير لائق"],
    other: ["Other", "أخرى"],
  };
  const pair = map[reason];
  return pair ? (ar ? pair[1] : pair[0]) : reason;
}

function groupLabel(group: { name_ar: string; name_en: string; kind?: string; batch_key?: string | null }, language: string, levelLabel: (k?: string | null) => string) {
  if (group.kind === "batch" && group.batch_key) {
    const lvl = levelLabel(group.batch_key);
    return isAr(language) ? `جروب ${lvl}` : `${lvl} Group`;
  }
  return isAr(language) ? group.name_ar || group.name_en : group.name_en || group.name_ar;
}

function isFutureTimestamp(value: string | null | undefined): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return !Number.isNaN(time) && time > Date.now();
}

function senderIsBanned(message: CommunityAdminMessageRow): boolean {
  return !!message.sender_banned_at && (!message.sender_banned_until || isFutureTimestamp(message.sender_banned_until));
}

function senderIsMuted(message: CommunityAdminMessageRow): boolean {
  return isFutureTimestamp(message.sender_muted_until);
}

function deletedBadgeLabel(message: CommunityAdminMessageRow, ar: boolean): string {
  const senderIsStaff =
    message.sender_is_platform_admin || message.sender_role === "admin" || message.sender_role === "owner";
  if (message.deleted_by && message.deleted_by === message.sender_id && !senderIsStaff) {
    return ar ? "محذوفة بواسطة الطالب" : "Deleted by student";
  }
  if (message.deleted_by) {
    if (message.deleted_by_is_moderator && !message.sender_is_platform_admin) {
      return ar ? "محذوفة بواسطة مشرف طلابي" : "Deleted by student mod";
    }
    return ar ? "محذوفة بواسطة المشرف" : "Deleted by moderator";
  }
  return ar ? "محذوفة" : "Deleted";
}

type AdminMessageVisibilityAction = "hide" | "restore" | "purge";

function AdminMessageActions({
  message,
  busy,
  isSelf,
  ar,
  onVisibility,
  onModeration,
  onRemove,
}: {
  message: CommunityAdminMessageRow;
  busy: string | null;
  isSelf: boolean;
  ar: boolean;
  onVisibility: (message: CommunityAdminMessageRow, action: AdminMessageVisibilityAction) => void;
  onModeration: (message: CommunityAdminMessageRow, action: CommunityModerationAction, durationHours?: number) => void;
  onRemove: (message: CommunityAdminMessageRow) => void;
}) {
  const banned = senderIsBanned(message);
  const muted = senderIsMuted(message);
  const anyBusy = busy?.startsWith(`${message.id}:`) ?? false;
  const isBusy = (key: string) => busy === `${message.id}:${key}`;
  const moderationKey = (action: CommunityModerationAction, durationHours?: number) =>
    durationHours ? `${action}:${durationHours}` : action;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      {message.is_deleted ? (
        <button
          type="button"
          disabled={anyBusy}
          onClick={() => onVisibility(message, "restore")}
          className="flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600 transition hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
        >
          {isBusy("restore") ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
          {ar ? "استعادة" : "Restore"}
        </button>
      ) : (
        <button
          type="button"
          disabled={anyBusy}
          onClick={() => onVisibility(message, "hide")}
          className="flex items-center gap-1 rounded-lg bg-slate-500/10 px-2.5 py-1 text-[11px] font-bold text-slate-500 transition hover:bg-slate-500/20 disabled:opacity-50 dark:text-slate-300"
        >
          {isBusy("hide") ? <Loader2 className="h-3 w-3 animate-spin" /> : <EyeOff className="h-3 w-3" />}
          {ar ? "إخفاء" : "Hide"}
        </button>
      )}
      <button
        type="button"
        disabled={anyBusy}
        onClick={() => onVisibility(message, "purge")}
        className="flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
      >
        {isBusy("purge") ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
        {ar ? "حذف نهائي" : "Delete forever"}
      </button>

      {!isSelf && !message.sender_is_platform_admin && (
        <>
          {banned ? (
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => onModeration(message, "unban")}
              className="flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-600 transition hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
            >
              {isBusy("unban") ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
              {ar ? "إلغاء الحظر" : "Unban"}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => onModeration(message, "mute", 1)}
                className="flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-600 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
              >
                {isBusy(moderationKey("mute", 1)) ? <Loader2 className="h-3 w-3 animate-spin" /> : <VolumeX className="h-3 w-3" />}
                {ar ? "كتم ساعة" : "Mute 1h"}
              </button>
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => onModeration(message, "mute", 24)}
                className="flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-600 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
              >
                {isBusy(moderationKey("mute", 24)) ? <Loader2 className="h-3 w-3 animate-spin" /> : <VolumeX className="h-3 w-3" />}
                {ar ? "كتم 24 ساعة" : "Mute 24h"}
              </button>
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => onModeration(message, "ban")}
                className="flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 transition hover:bg-red-500/20 disabled:opacity-50 dark:text-red-300"
              >
                {isBusy("ban") ? <Loader2 className="h-3 w-3 animate-spin" /> : <Ban className="h-3 w-3" />}
                {ar ? "حظر" : "Ban"}
              </button>
            </>
          )}
          {muted && (
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => onModeration(message, "unmute")}
              className="flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-[11px] font-bold text-sky-600 transition hover:bg-sky-500/20 disabled:opacity-50 dark:text-sky-300"
            >
              {isBusy("unmute") ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
              {ar ? "إلغاء الكتم" : "Unmute"}
            </button>
          )}
          {message.sender_role && (
            <button
              type="button"
              disabled={anyBusy}
              onClick={() => onRemove(message)}
              className="flex items-center gap-1 rounded-lg bg-red-600/10 px-2.5 py-1 text-[11px] font-bold text-red-600 transition hover:bg-red-600/20 disabled:opacity-50 dark:text-red-300"
            >
              {isBusy("remove") ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserMinus className="h-3 w-3" />}
              {ar ? "إزالة" : "Remove"}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function CommunityAdminTab() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const { levelOptions } = useAcademicSystems();
  const ar = isAr(language);

  const [overview, setOverview] = useState<CommunityAdminOverview | null>(null);
  const [messages, setMessages] = useState<CommunityAdminMessageRow[]>([]);
  const [reports, setReports] = useState<CommunityReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [reviewBusy, setReviewBusy] = useState<string | null>(null);
  const [announcementBusy, setAnnouncementBusy] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState<string | null>(null);
  const [messageBusy, setMessageBusy] = useState<string | null>(null);

  const levelLabel = useCallback(
    (key?: string | null) => {
      if (!key) return "";
      const opt = levelOptions.find((o) => o.value === key);
      return opt ? (ar ? opt.ar : opt.en) : key;
    },
    [levelOptions, ar]
  );

  const loadAll = useCallback(async () => {
    try {
      const [ov, msgs, reps] = await Promise.all([
        getCommunityAdminOverview(),
        getCommunityAdminMessages(groupFilter === "all" ? null : groupFilter, 150),
        getCommunityReports(null, 200),
      ]);
      setOverview(ov);
      setMessages(msgs);
      setReports(reps);
      setError(false);
    } catch (err) {
      console.error("[CommunityAdminTab] failed to load community data:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [groupFilter]);

  useEffect(() => {
    setLoading(true);
    loadAll();
  }, [loadAll]);

  // Realtime: refresh when join requests change
  useEffect(() => {
    const channel = supabase
      .channel("admin-community-requests")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_join_requests" },
        () => {
          getCommunityAdminOverview().then(setOverview).catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_reports" },
        () => {
          getCommunityReports(null, 200).then(setReports).catch(() => {});
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const pendingRequests = useMemo(
    () => (overview?.requests ?? []).filter((r) => r.status === "pending"),
    [overview]
  );
  const reviewedRequests = useMemo(
    () => (overview?.requests ?? []).filter((r) => r.status !== "pending").slice(0, 30),
    [overview]
  );

  const handleReview = useCallback(
    async (req: CommunityJoinRequestRow, approve: boolean) => {
      const key = `${req.group_id}:${req.user_id}`;
      setReviewBusy(key);
      try {
        await reviewCommunityJoinRequest(req.group_id, req.user_id, approve);
        const ov = await getCommunityAdminOverview();
        setOverview(ov);
      } catch {
        // ignore
      } finally {
        setReviewBusy(null);
      }
    },
    []
  );

  const handleAnnouncement = useCallback(
    async (group: CommunityAdminGroupRow, enabled: boolean) => {
      setAnnouncementBusy(group.id);
      try {
        await setCommunityAnnouncementMode(group.id, enabled);
        setOverview((prev) =>
          prev
            ? {
                ...prev,
                groups: prev.groups.map((g) =>
                  g.id === group.id ? { ...g, announcement_mode: enabled } : g
                ),
              }
            : prev
        );
      } catch {
        // ignore
      } finally {
        setAnnouncementBusy(null);
      }
    },
    []
  );

  const handleReportReview = useCallback(
    async (report: CommunityReportRow, status: "reviewed" | "dismissed") => {
      setReportBusy(report.id);
      try {
        await reviewCommunityReport(report.id, status);
        setReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status } : r)));
      } catch {
        // ignore
      } finally {
        setReportBusy(null);
      }
    },
    []
  );

  const handleMessageVisibility = useCallback(
    async (message: CommunityAdminMessageRow, action: AdminMessageVisibilityAction) => {
      if (action === "purge") {
        const confirmed = window.confirm(
          ar
            ? "حذف الرسالة نهائيًا من قاعدة البيانات؟ لا يمكن التراجع عن هذا الإجراء."
            : "Permanently delete this message from the database? This cannot be undone."
        );
        if (!confirmed) return;
      }

      setMessageBusy(`${message.id}:${action}`);
      try {
        if (action === "hide") await deleteCommunityMessage(message.id);
        else if (action === "restore") await restoreCommunityMessage(message.id);
        else await permanentlyDeleteCommunityMessage(message.id);
        await loadAll();
      } catch {
        // ignore
      } finally {
        setMessageBusy(null);
      }
    },
    [ar, loadAll]
  );

  const handleMessageModeration = useCallback(
    async (message: CommunityAdminMessageRow, action: CommunityModerationAction, durationHours?: number) => {
      const key = `${message.id}:${action}${durationHours ? `:${durationHours}` : ""}`;
      setMessageBusy(key);
      try {
        await moderateCommunityMember(message.group_id, message.sender_id, action, null, durationHours ?? null);
        await loadAll();
      } catch {
        // ignore
      } finally {
        setMessageBusy(null);
      }
    },
    [loadAll]
  );

  const handleRemoveMessageSender = useCallback(
    async (message: CommunityAdminMessageRow) => {
      setMessageBusy(`${message.id}:remove`);
      try {
        await removeCommunityMember(message.group_id, message.sender_id);
        await loadAll();
      } catch {
        // ignore
      } finally {
        setMessageBusy(null);
      }
    },
    [loadAll]
  );

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
      </div>
    );
  }

  if (error || !overview) {
    return (
      <div className="py-10 text-center">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {ar ? "حصلت مشكلة في تحميل بيانات المجتمع" : "Failed to load community data"}
        </p>
        <button
          type="button"
          onClick={() => { setLoading(true); loadAll(); }}
          className="mt-3 rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-white hover:bg-sky-600"
        >
          {ar ? "حاول تاني" : "Retry"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-500">
            <MessagesSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {ar ? "إدارة جروب المنصة" : "Platform Group Management"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {ar
                ? "طلبات الانضمام + كل الرسايل والإيميلات والـ usernames"
                : "Join requests + all messages, emails and usernames"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => { setLoading(true); loadAll(); }}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          {ar ? "تحديث" : "Refresh"}
        </button>
      </div>

      {/* Groups overview */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
          <Users className="h-4 w-4 text-sky-500" />
          {ar ? "الجروبات" : "Groups"}
        </h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {overview.groups.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/[0.03]"
            >
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  {groupLabel(g, language, levelLabel)}
                </span>
                {g.is_verified && <BadgeCheck className="h-4 w-4 shrink-0 text-sky-400" />}
                {g.kind === "batch" && (
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-500 dark:text-violet-300">
                    {ar ? "دفعة" : "Batch"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-400" dir="ltr">
                {g.slug}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {g.member_count} {ar ? "عضو" : "members"}
                </span>
                {g.pending_count > 0 && (
                  <span className="flex items-center gap-1 text-amber-500">
                    <Clock className="h-3.5 w-3.5" />
                    {g.pending_count} {ar ? "طلب معلّق" : "pending"}
                  </span>
                )}
                <label className="ms-auto flex items-center gap-1.5">
                  <Megaphone className="h-3.5 w-3.5 text-amber-500" />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={g.announcement_mode}
                    disabled={announcementBusy === g.id}
                    onClick={() => handleAnnouncement(g, !g.announcement_mode)}
                    className={`relative h-5 w-9 rounded-full transition ${g.announcement_mode ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-600"}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${g.announcement_mode ? (ar ? "left-0.5" : "right-0.5") : ar ? "right-0.5" : "left-0.5"}`} />
                  </button>
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Join requests */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
          <Clock className="h-4 w-4 text-amber-500" />
          {ar ? "طلبات الانضمام" : "Join Requests"}
          {pendingRequests.length > 0 && (
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
              {pendingRequests.length}
            </span>
          )}
        </h3>
        {overview.requests.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400 dark:border-white/10">
            {ar ? "مفيش طلبات انضمام لسه" : "No join requests yet"}
          </p>
        ) : (
          <div className="space-y-2">
            {pendingRequests.map((r) => (
              <RequestRow key={`${r.group_id}:${r.user_id}`} req={r} busy={reviewBusy} onReview={handleReview} levelLabel={levelLabel} language={language} ar={ar} />
            ))}
            {reviewedRequests.length > 0 && (
              <div className="pt-2">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  {ar ? "طلبات تمت مراجعتها" : "Reviewed requests"}
                </p>
                {reviewedRequests.map((r) => (
                  <RequestRow key={`${r.group_id}:${r.user_id}`} req={r} busy={reviewBusy} onReview={handleReview} levelLabel={levelLabel} language={language} ar={ar} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Reports */}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
          <Flag className="h-4 w-4 text-red-500" />
          {ar ? "البلاغات" : "Reports"}
          {reports.some((r) => r.status === "pending") && (
            <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-500 dark:text-red-300">
              {reports.filter((r) => r.status === "pending").length}
            </span>
          )}
        </h3>
        {reports.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400 dark:border-white/10">
            {ar ? "مفيش بلاغات" : "No reports"}
          </p>
        ) : (
          <div className="space-y-2">
            {reports.map((r) => {
              const pending = r.status === "pending";
              const g = overview.groups.find((x) => x.id === r.group_id);
              return (
                <div
                  key={r.id}
                  className={`overflow-hidden rounded-2xl border bg-white dark:bg-white/[0.03] ${
                    pending
                      ? "border-red-200/70 dark:border-red-500/20"
                      : "border-slate-200 dark:border-white/10"
                  }`}
                >
                  <div className="flex items-start gap-3 px-4 py-3.5">
                    {/* Reported user avatar */}
                    <div className="relative shrink-0">
                      <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-400 to-blue-600 text-sm font-black text-white">
                        {r.reported_avatar_url ? (
                          <img src={r.reported_avatar_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (r.reported_username || r.reported_display_name || "?").slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <span className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white ring-2 ring-white dark:ring-[#131c2e]">
                        <Flag className="h-2.5 w-2.5" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate text-sm font-extrabold text-slate-800 dark:text-slate-100" dir="auto">
                          {r.reported_display_name || r.reported_email || "—"}
                        </span>
                        {r.reported_username && (
                          <span className="text-xs font-bold text-sky-500" dir="ltr">
                            @{r.reported_username}
                          </span>
                        )}
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${REASON_STYLES[r.reason] ?? REASON_STYLES.other}`}>
                          {reasonLabel(r.reason, ar)}
                        </span>
                        {!pending && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.status === "reviewed"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                : "bg-slate-500/15 text-slate-500 dark:text-slate-300"
                            }`}
                          >
                            {r.status === "reviewed" ? (ar ? "تمت المراجعة" : "Reviewed") : ar ? "مرفوض" : "Dismissed"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] font-semibold text-slate-400">
                        {g ? groupLabel(g, language, levelLabel) : r.group_name_ar} · {formatCommunityTime(r.created_at, language)}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {ar ? "البلاغ من" : "Reported by"}{" "}
                        <span className="font-bold text-slate-600 dark:text-slate-300" dir="auto">
                          {r.reporter_display_name || r.reporter_email || "—"}
                        </span>
                        {r.reporter_username && (
                          <span className="ms-1 font-bold text-sky-500" dir="ltr">
                            @{r.reporter_username}
                          </span>
                        )}
                      </p>
                      {r.details && (
                        <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-white/[0.04] dark:text-slate-300" dir="auto">
                          {r.details}
                        </p>
                      )}
                      {r.message_content && (
                        <p className="mt-2 truncate rounded-xl border-s-2 border-sky-300 bg-sky-50/60 px-3 py-1.5 text-[11px] text-slate-500 dark:border-sky-400/40 dark:bg-sky-500/[0.07] dark:text-slate-400" dir="auto">
                          {ar ? "الرسالة:" : "Message:"} {r.message_content}
                        </p>
                      )}
                      {pending && (
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            disabled={reportBusy === r.id}
                            onClick={() => handleReportReview(r, "reviewed")}
                            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm shadow-emerald-500/25 transition hover:brightness-110 disabled:opacity-50"
                          >
                            {reportBusy === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            {ar ? "تمت المراجعة" : "Mark reviewed"}
                          </button>
                          <button
                            type="button"
                            disabled={reportBusy === r.id}
                            onClick={() => handleReportReview(r, "dismissed")}
                            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]"
                          >
                            <X className="h-3.5 w-3.5" />
                            {ar ? "تجاهل" : "Dismiss"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Messages browser */}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
            <MessagesSquare className="h-4 w-4 text-sky-500" />
            {ar ? "رسايل الجروبات" : "Group Messages"}
          </h3>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 dark:border-white/10 dark:bg-[#131c2e] dark:text-slate-300"
          >
            <option value="all">{ar ? "كل الجروبات" : "All groups"}</option>
            {overview.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {groupLabel(g, language, levelLabel)}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
          {messages.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">
              {ar ? "مفيش رسايل" : "No messages"}
            </p>
          ) : (
            <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto dark:divide-white/5">
              {messages.map((m) => {
                const isImage = m.message_type === "image" && isSafeCommunityMediaUrl(m.media_url);
                const isFile = m.message_type === "file" && isSafeCommunityMediaUrl(m.media_url);
                const hasMedia = isImage || isFile;
                const banned = senderIsBanned(m);
                const muted = senderIsMuted(m);
                const group = overview.groups.find((x) => x.slug === m.group_slug);
                const groupText = group
                  ? groupLabel(group, language, levelLabel)
                  : ar
                    ? m.group_name_ar
                    : m.group_name_en;

                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/[0.03] ${
                      m.is_deleted ? "bg-red-500/[0.025]" : ""
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-xs font-black text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                      {m.sender_avatar_url ? (
                        <img src={m.sender_avatar_url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        (m.sender_username || m.sender_display_name || "?").slice(0, 1).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100" dir="auto">
                          {m.sender_display_name || m.sender_email || "—"}
                        </span>
                        {m.sender_username && (
                          <span className="text-[11px] font-bold text-sky-500" dir="ltr">
                            @{m.sender_username}
                          </span>
                        )}
                        {m.sender_email && (
                          <span className="text-[10px] text-slate-400" dir="ltr">
                            {m.sender_email}
                          </span>
                        )}
                        {m.sender_role && m.sender_role !== "member" && (
                          <span className="rounded-full bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-black text-sky-600 dark:text-sky-300">
                            {ar ? "مشرف" : "Staff"}
                          </span>
                        )}
                        {banned && (
                          <span className="rounded-full bg-red-500/10 px-1.5 py-0.5 text-[9px] font-black text-red-500 dark:text-red-300">
                            {ar ? "محظور" : "Banned"}
                          </span>
                        )}
                        {!banned && muted && (
                          <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-black text-amber-600 dark:text-amber-300">
                            {ar ? "مكتوم" : "Muted"}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[10px] font-semibold text-slate-400">
                        {groupText} · {formatCommunityTime(m.created_at, language)}
                        {m.is_deleted && (
                          <span
                            className="ms-1.5 rounded-full bg-red-500/10 px-1.5 py-0.5 text-[9px] font-black text-red-500 dark:text-red-300"
                            title={m.deleted_by_display_name || m.deleted_by_username || undefined}
                          >
                            {deletedBadgeLabel(m, ar)}
                          </span>
                        )}
                      </p>
                      <div className="mt-1">
                        {isImage && (
                          <a
                            href={m.media_url!}
                            target="_blank"
                            rel="noreferrer"
                            className="mb-1 block w-fit overflow-hidden rounded-xl border border-slate-200 dark:border-white/10"
                          >
                            <img
                              src={m.media_url!}
                              alt={m.file_name || (ar ? "صورة" : "Image")}
                              className="max-h-40 max-w-full object-cover"
                              loading="lazy"
                            />
                          </a>
                        )}
                        {isFile && (
                          <a
                            href={m.media_url!}
                            target="_blank"
                            rel="noreferrer"
                            className="mb-1 flex w-fit items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-xs font-bold text-sky-600 hover:bg-sky-100 dark:border-sky-400/30 dark:bg-sky-500/10 dark:text-sky-300"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            {m.file_name || (ar ? "ملف" : "File")}
                          </a>
                        )}
                        {m.content ? (
                          <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-600 dark:text-slate-300" dir="auto">
                            {m.content}
                          </p>
                        ) : !hasMedia ? (
                          <p className="text-xs italic text-slate-400">
                            {ar ? "لا يوجد محتوى محفوظ" : "No preserved content"}
                          </p>
                        ) : null}
                      </div>
                      <AdminMessageActions
                        message={m}
                        busy={messageBusy}
                        isSelf={m.sender_id === user?.id}
                        ar={ar}
                        onVisibility={handleMessageVisibility}
                        onModeration={handleMessageModeration}
                        onRemove={handleRemoveMessageSender}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function RequestRow({
  req,
  busy,
  onReview,
  levelLabel,
  language,
  ar,
}: {
  req: CommunityJoinRequestRow;
  busy: string | null;
  onReview: (req: CommunityJoinRequestRow, approve: boolean) => void;
  levelLabel: (k?: string | null) => string;
  language: string;
  ar: boolean;
}) {
  const key = `${req.group_id}:${req.user_id}`;
  const isBusy = busy === key;
  const groupName = groupLabel(
    { name_ar: req.group_name_ar, name_en: req.group_name_en, kind: req.group_kind, batch_key: req.batch_key },
    language,
    levelLabel
  );

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-100 text-sm font-black text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
        {req.avatar_url ? (
          <img src={req.avatar_url} alt="" className="h-full w-full object-cover" />
        ) : (
          (req.username || req.display_name || "?").slice(0, 1).toUpperCase()
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold text-slate-800 dark:text-slate-100" dir="auto">
          {req.display_name || req.email || "—"}
          {req.username && (
            <span className="ms-1.5 text-xs font-bold text-sky-500" dir="ltr">
              @{req.username}
            </span>
          )}
        </p>
        <p className="truncate text-[11px] text-slate-400">
          {req.email && <span dir="ltr">{req.email} · </span>}
          {req.academic_level ? levelLabel(req.academic_level) || req.academic_level : "—"}
          {" → "}
          {groupName}
        </p>
        <p className="text-[10px] text-slate-400">{formatCommunityTime(req.created_at, language)}</p>
      </div>
      <div className="flex items-center gap-2">
        {req.status === "pending" ? (
          <>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onReview(req, true)}
              className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-emerald-600 disabled:opacity-50"
            >
              {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {ar ? "قبول" : "Approve"}
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onReview(req, false)}
              className="flex items-center gap-1 rounded-xl bg-red-500/15 px-3 py-1.5 text-xs font-extrabold text-red-500 transition hover:bg-red-500/25 disabled:opacity-50 dark:text-red-300"
            >
              <X className="h-3.5 w-3.5" />
              {ar ? "رفض" : "Reject"}
            </button>
          </>
        ) : (
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
              req.status === "approved"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                : "bg-red-500/15 text-red-500 dark:text-red-300"
            }`}
          >
            {req.status === "approved" ? (ar ? "مقبول" : "Approved") : ar ? "مرفوض" : "Rejected"}
          </span>
        )}
      </div>
    </div>
  );
}

export default CommunityAdminTab;
