import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Award,
  BookOpenCheck,
  BrainCircuit,
  CalendarDays,
  ClipboardList,
  Flame,
  GraduationCap,
  Link2Off,
  Printer,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  User,
  Video,
  WifiOff,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";
import { supabase } from "../lib/supabase";
import { getDateLocale } from "../lib/formatDate";

interface ReportStudent {
  first_name: string | null;
  avatar_url: string | null;
  level: number;
  points: number;
  streak_days: number;
}

interface ReportPeriod {
  current_start: string;
  current_end: string;
  previous_start: string;
  previous_end: string;
}

interface ParentReportData {
  ok: boolean;
  student?: ReportStudent;
  period?: ReportPeriod;
  last_active_at?: string | null;
  metrics?: Record<string, number>;
}

type LoadState = "loading" | "ready" | "invalid" | "network_error";

function metric(m: Record<string, number> | undefined, key: string): number {
  const v = m?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Week-over-week chip. Returns null when there is nothing meaningful to show. */
function DeltaChip({
  current,
  previous,
  newLabel,
}: {
  current: number;
  previous: number;
  newLabel: string;
}) {
  if (previous > 0) {
    if (current > previous) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          <TrendingUp className="h-3.5 w-3.5" />
          {current - previous > 0 ? `+${current - previous}` : ""}
        </span>
      );
    }
    if (current < previous) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:bg-rose-500/10 dark:text-rose-400">
          <TrendingDown className="h-3.5 w-3.5" />
          {previous - current}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-500 dark:bg-white/10 dark:text-slate-300">
        –
      </span>
    );
  }
  if (current > 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:bg-blue-500/10 dark:text-blue-400">
        {newLabel}
      </span>
    );
  }
  return null;
}

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:shadow-none dark:border-white/10 dark:bg-white/5 print:break-inside-avoid print:border-slate-300 dark:print:border-white/15 print:bg-white dark:print:bg-[#131c2e] print:shadow-none">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
          {icon}
        </div>
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function StatRow({
  label,
  value,
  suffix,
  chip,
}: {
  label: string;
  value: number | string;
  suffix?: string;
  chip?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-50 py-2.5 last:border-0 dark:border-white/5">
      <span className="text-sm text-slate-600 dark:text-slate-300">{label}</span>
      <span className="flex items-center gap-2">
        <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
          {value}
          {suffix ? <span className="ms-1 text-xs font-medium text-slate-400 dark:text-slate-500">{suffix}</span> : null}
        </span>
        {chip}
      </span>
    </div>
  );
}

export default function ParentReportPage() {
  const { token } = useParams<{ token: string }>();
  const { t, language } = useLanguage();
  const [state, setState] = useState<LoadState>("loading");
  const [data, setData] = useState<ParentReportData | null>(null);
  const fetchedRef = useRef(false);

  const isAr = language === "ar";
  const dateLocale = getDateLocale(language);

  const fetchReport = useCallback(async () => {
    if (!token) {
      setState("invalid");
      return;
    }
    setState("loading");
    try {
      const { data: res, error } = await supabase.rpc("get_parent_report", {
        p_token: token,
      });
      if (error) {
        // RPC-level failure (network/5xx) -> retryable connection error
        setState("network_error");
        return;
      }
      const report = res as ParentReportData | null;
      if (!report || report.ok !== true) {
        // invalid / expired / revoked -> one generic message
        setState("invalid");
        return;
      }
      setData(report);
      setState("ready");
    } catch {
      setState("network_error");
    }
  }, [token]);

  // Call the RPC exactly once per page open. StrictMode double-invokes
  // effects in dev — the ref guards the second call (each call increments
  // view_count server-side, so duplicates would skew the counter).
  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    fetchReport();
  }, [fetchReport]);

  // Page head: title + noindex + no-referrer. Restored on unmount.
  useEffect(() => {
    const prevTitle = document.title;
    const prevRobots = document.querySelector('meta[name="robots"]');
    const prevRobotsContent = prevRobots?.getAttribute("content") ?? null;
    const prevReferrer = document.querySelector('meta[name="referrer"]');
    const prevReferrerContent = prevReferrer?.getAttribute("content") ?? null;

    document.title = t("parentReport.pageTitle");

    let robots = prevRobots;
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.appendChild(robots);
    }
    robots.setAttribute("content", "noindex,nofollow");

    let referrer = prevReferrer;
    if (!referrer) {
      referrer = document.createElement("meta");
      referrer.setAttribute("name", "referrer");
      document.head.appendChild(referrer);
    }
    referrer.setAttribute("content", "no-referrer");

    return () => {
      document.title = prevTitle;
      if (prevRobotsContent === null) {
        robots?.remove();
      } else {
        robots?.setAttribute("content", prevRobotsContent);
      }
      if (prevReferrerContent === null) {
        referrer?.remove();
      } else {
        referrer?.setAttribute("content", prevReferrerContent);
      }
    };
  }, [t]);

  const m = data?.metrics ?? {};
  const student = data?.student;
  const studentName = student?.first_name?.trim() || t("parentReport.studentFallback");

  const hasAnyWindowedData =
    metric(m, "active_days") +
      metric(m, "active_days_prev") +
      metric(m, "content_views") +
      metric(m, "content_views_prev") +
      metric(m, "quiz_attempts") +
      metric(m, "quiz_attempts_prev") +
      metric(m, "items_completed") +
      metric(m, "items_completed_prev") +
      metric(m, "video_views") +
      metric(m, "video_views_prev") +
      metric(m, "videos_completed") +
      metric(m, "videos_completed_prev") +
      metric(m, "aura_sessions") +
      metric(m, "aura_sessions_prev") >
    0;

  const newChip = t("parentReport.chipNew");

  const fmtDate = (d?: string) =>
    d
      ? new Date(`${d}T12:00:00`).toLocaleDateString(dateLocale, {
          day: "numeric",
          month: "long",
        })
      : "";

  const periodLabel = data?.period
    ? isAr
      ? `آخر ٧ أيام: من ${fmtDate(data.period.current_start)} لـ ${fmtDate(data.period.current_end)}`
      : `Last 7 days: ${fmtDate(data.period.current_start)} – ${fmtDate(data.period.current_end)}`
    : "";

  const lastActiveText = (() => {
    if (!data?.last_active_at) return null;
    const diffDays = Math.floor(
      (Date.now() - new Date(data.last_active_at).getTime()) / 86400000
    );
    if (diffDays <= 0) return t("parentReport.activeToday");
    if (diffDays === 1) return t("parentReport.activeYesterday");
    if (diffDays < 30) return isAr ? `آخر نشاط: من ${diffDays} أيام` : `Last activity: ${diffDays} days ago`;
    return isAr ? `آخر نشاط: من ${Math.floor(diffDays / 30)} شهر` : `Last activity: ${Math.floor(diffDays / 30)} month(s) ago`;
  })();

  const showQuizzes =
    metric(m, "quiz_attempts") + metric(m, "quiz_attempts_prev") > 0;
  const showCompleted =
    metric(m, "items_completed") + metric(m, "items_completed_prev") > 0;
  const showVideos =
    metric(m, "video_views") +
      metric(m, "video_views_prev") +
      metric(m, "videos_completed") +
      metric(m, "videos_completed_prev") >
    0;
  const showAura =
    metric(m, "aura_sessions") + metric(m, "aura_sessions_prev") > 0;

  return (
    <div className="parent-report-root min-h-screen bg-[#F8FAFC] dark:bg-[#0b1220] print:bg-white dark:print:bg-[#131c2e]">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 print:max-w-none print:px-0 print:py-0">
        {/* Header */}
        <header className="mb-6 flex items-center gap-4 print:mb-4">
          {student?.avatar_url ? (
            <img
              src={student.avatar_url}
              alt=""
              className="h-16 w-16 rounded-2xl object-cover shadow-sm dark:shadow-none print:h-12 print:w-12"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm dark:shadow-none print:h-12 print:w-12">
              <User className="h-8 w-8" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-extrabold text-slate-900 dark:text-white print:text-xl">
              {studentName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{periodLabel}</p>
            {lastActiveText && (
              <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{lastActiveText}</p>
            )}
          </div>
          <button
            onClick={() => window.print()}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm dark:shadow-none transition hover:bg-slate-50 print:hidden dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <Printer className="h-4 w-4" />
            {t("parentReport.printBtn")}
          </button>
        </header>

        {state === "loading" && (
          <div className="space-y-4" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-36 animate-pulse rounded-2xl border border-slate-100 bg-white dark:border-white/10 dark:bg-white/5"
              />
            ))}
          </div>
        )}

        {state === "invalid" && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-sm dark:shadow-none dark:border-white/10 dark:bg-white/5">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-500 dark:bg-rose-500/10">
              <Link2Off className="h-7 w-7" />
            </div>
            <p className="text-base font-bold text-slate-800 dark:text-slate-100">
              {t("parentReport.invalidLink")}
            </p>
          </div>
        )}

        {state === "network_error" && (
          <div className="rounded-2xl border border-slate-100 bg-white p-10 text-center shadow-sm dark:shadow-none dark:border-white/10 dark:bg-white/5">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 dark:text-amber-300 dark:bg-amber-500/10">
              <WifiOff className="h-7 w-7" />
            </div>
            <p className="mb-5 text-base font-bold text-slate-800 dark:text-slate-100">
              {t("parentReport.connectionError")}
            </p>
            <button
              onClick={fetchReport}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" />
              {t("parentReport.retry")}
            </button>
          </div>
        )}

        {state === "ready" && data && (
          <div className="space-y-4">
            {/* Headline: platform visit days */}
            <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 p-6 text-center shadow-sm dark:shadow-none dark:border-blue-500/20 dark:from-blue-500/10 dark:to-indigo-500/10 print:border-slate-300 dark:print:border-white/15 print:from-white dark:print:from-white/[0.05] print:to-white dark:print:to-white/[0.05] print:shadow-none">
              <p className="mb-1 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                <CalendarDays className="h-4 w-4" />
                {t("parentReport.visitsTitle")}
              </p>
              <p className="text-5xl font-extrabold text-blue-700 dark:text-blue-400 print:text-4xl">
                {metric(m, "active_days")}
                <span className="text-2xl font-bold text-slate-400 dark:text-slate-500"> / 7</span>
              </p>
              <div className="mt-3 flex items-center justify-center gap-3">
                <DeltaChip
                  current={metric(m, "active_days")}
                  previous={metric(m, "active_days_prev")}
                  newLabel={newChip}
                />
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {t("parentReport.vsPrevWeek")}
                </span>
              </div>
              {metric(m, "content_views") + metric(m, "content_views_prev") > 0 && (
                <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                  {t("parentReport.pagesViewed")}: {metric(m, "content_views")}
                </p>
              )}
            </section>

            {!hasAnyWindowedData && (
              <div className="rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-sm dark:shadow-none dark:border-white/10 dark:bg-white/5">
                <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {t("parentReport.emptyBody")}
                </p>
              </div>
            )}

            {showQuizzes && (
              <SectionCard icon={<ClipboardList className="h-5 w-5" />} title={t("parentReport.quizzesTitle")}>
                <StatRow
                  label={t("parentReport.quizAttempts")}
                  value={metric(m, "quiz_attempts")}
                  chip={
                    <DeltaChip
                      current={metric(m, "quiz_attempts")}
                      previous={metric(m, "quiz_attempts_prev")}
                      newLabel={newChip}
                    />
                  }
                />
                {metric(m, "quiz_attempts") > 0 && (
                  <StatRow
                    label={t("parentReport.quizAvgScore")}
                    value={`${metric(m, "quiz_avg_score")}%`}
                    chip={
                      <DeltaChip
                        current={metric(m, "quiz_avg_score")}
                        previous={metric(m, "quiz_avg_score_prev")}
                        newLabel={newChip}
                      />
                    }
                  />
                )}
              </SectionCard>
            )}

            {showCompleted && (
              <SectionCard icon={<BookOpenCheck className="h-5 w-5" />} title={t("parentReport.completedTitle")}>
                <StatRow
                  label={t("parentReport.itemsCompleted")}
                  value={metric(m, "items_completed")}
                  chip={
                    <DeltaChip
                      current={metric(m, "items_completed")}
                      previous={metric(m, "items_completed_prev")}
                      newLabel={newChip}
                    />
                  }
                />
              </SectionCard>
            )}

            {showVideos && (
              <SectionCard icon={<Video className="h-5 w-5" />} title={t("parentReport.videosTitle")}>
                <StatRow
                  label={t("parentReport.videoViews")}
                  value={metric(m, "video_views")}
                  chip={
                    <DeltaChip
                      current={metric(m, "video_views")}
                      previous={metric(m, "video_views_prev")}
                      newLabel={newChip}
                    />
                  }
                />
                <StatRow
                  label={t("parentReport.videosCompleted")}
                  value={metric(m, "videos_completed")}
                  chip={
                    <DeltaChip
                      current={metric(m, "videos_completed")}
                      previous={metric(m, "videos_completed_prev")}
                      newLabel={newChip}
                    />
                  }
                />
              </SectionCard>
            )}

            {showAura && (
              <SectionCard icon={<BrainCircuit className="h-5 w-5" />} title={t("parentReport.auraTitle")}>
                <StatRow
                  label={t("parentReport.auraSessions")}
                  value={metric(m, "aura_sessions")}
                  chip={
                    <DeltaChip
                      current={metric(m, "aura_sessions")}
                      previous={metric(m, "aura_sessions_prev")}
                      newLabel={newChip}
                    />
                  }
                />
              </SectionCard>
            )}

            {/* Cumulative strip — always shown */}
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:shadow-none dark:border-white/10 dark:bg-white/5 print:break-inside-avoid print:border-slate-300 dark:print:border-white/15 print:bg-white dark:print:bg-[#131c2e] print:shadow-none">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <GraduationCap className="mx-auto mb-1 h-5 w-5 text-indigo-500" />
                  <p className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
                    {student?.level ?? 1}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("parentReport.level")}</p>
                </div>
                <div>
                  <Award className="mx-auto mb-1 h-5 w-5 text-amber-500 dark:text-amber-300" />
                  <p className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
                    {student?.points ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("parentReport.points")}</p>
                </div>
                <div>
                  <Flame className="mx-auto mb-1 h-5 w-5 text-orange-500" />
                  <p className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
                    {student?.streak_days ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("parentReport.streak")}</p>
                </div>
              </div>
            </section>

            <p className="pb-4 pt-2 text-center text-xs text-slate-400 dark:text-slate-500 print:text-slate-600 dark:print:text-slate-400">
              {t("parentReport.footer")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
