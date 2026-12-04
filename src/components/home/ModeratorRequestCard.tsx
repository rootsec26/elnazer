import { useCallback, useEffect, useState } from "react";
import { motion } from "@/lib/motion";
import { ShieldCheck, Loader2, Clock, X } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  cancelStudentModeratorRequest,
  getStudentModeratorStatus,
  requestStudentModerator,
} from "../../lib/studentModerator";

/**
 * Home-page card letting a regular student ask to become a student
 * moderator (student_mod). Hidden for admins and existing moderators.
 * The admin reviews the request from /admin -> الطلاب.
 */
export function ModeratorRequestCard() {
  const { user, isAdmin, isStudentModerator } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const [status, setStatus] = useState<{ is_moderator: boolean; request_pending: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setStatus(await getStudentModeratorStatus());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    if (user && !isAdmin) refresh();
  }, [user, isAdmin, refresh]);

  if (!user || isAdmin || isStudentModerator || status?.is_moderator) return null;

  const handleRequest = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await requestStudentModerator();
      setDone(true);
      await refresh();
    } catch {
      // silent — button stays usable
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await cancelStudentModeratorRequest();
      setDone(false);
      await refresh();
    } catch {
      // silent
    } finally {
      setBusy(false);
    }
  };

  const pending = status?.request_pending || done;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 220, damping: 20 }}
      className="relative overflow-hidden rounded-[28px] border border-emerald-200/70 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/60 p-5 shadow-sm dark:border-emerald-400/20 dark:from-emerald-500/[0.08] dark:via-[#131c2e] dark:to-teal-500/[0.05] dark:shadow-none sm:p-6"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-emerald-400/10 to-transparent" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/30">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {ar ? "بقى مشرف طلابي" : "Become a Student Moderator"}
          </h3>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
            {pending
              ? ar
                ? "طلبك قيد المراجعة — هيظهر جنب اسمك في تاب الطلاب عند الأدمن"
                : "Your request is under review — it will appear next to your name in the admin Students tab"
              : ar
                ? "لو عايز تساعد في إدارة جروب المنصة ورفع ملخصات للدراسة، اطلب الترقية — الأدمن هيوافق من لوحة التحكم"
                : "Want to help moderate the community group and upload study summaries? Request the upgrade — the admin approves it from the dashboard"}
          </p>
        </div>
        {pending ? (
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3.5 py-2 text-xs font-black text-amber-600 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              {ar ? "قيد المراجعة" : "Pending review"}
            </span>
            <button
              type="button"
              onClick={handleCancel}
              disabled={busy}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-500/10 text-slate-400 transition hover:bg-red-500/15 hover:text-red-500 disabled:opacity-50 dark:hover:bg-red-500/10 dark:hover:text-red-300"
              title={ar ? "سحب الطلب" : "Withdraw request"}
              aria-label={ar ? "سحب الطلب" : "Withdraw request"}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleRequest}
            disabled={busy || status === null}
            className="flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {ar ? "اطلب الترقية" : "Request Upgrade"}
          </button>
        )}
      </div>
    </motion.div>
  );
}
