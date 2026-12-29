import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Search,
  RefreshCw,
  Loader2,
  Lock,
  Globe,
  Target,
  Heart,
  Quote,
  Tag,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import toast from "react-hot-toast";

interface AmbitionRow {
  id: string;
  user_id: string;
  dream_title: string | null;
  target_score_or_goal: string | null;
  why_i_started: string | null;
  favorite_things: string[] | null;
  motivation_quote: string | null;
  is_private: boolean;
  updated_at: string;
}

interface UserInfo {
  email: string | null;
  first_name: string | null;
  last_name: string | null;
}

const cardCls =
  "rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#131c2e]";

/** Ghost-owner-only tab: browse every student's "My Space & Dreams".
 *  RLS lets the ghost account SELECT all rows; other admins get nothing. */
export function AmbitionsAdminTab() {
  const { language } = useLanguage();
  const ar = language === "ar";

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AmbitionRow[]>([]);
  const [users, setUsers] = useState<Map<string, UserInfo>>(new Map());
  const [search, setSearch] = useState("");

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [ambRes, usersRes] = await Promise.allSettled([
        supabase
          .from("student_ambitions")
          .select("id, user_id, dream_title, target_score_or_goal, why_i_started, favorite_things, motivation_quote, is_private, updated_at")
          .order("updated_at", { ascending: false }),
        supabase.rpc("admin_all_users").select("user_id,email,first_name,last_name"),
      ]);

      if (ambRes.status === "fulfilled" && !ambRes.value.error) {
        setRows((ambRes.value.data ?? []) as AmbitionRow[]);
      } else {
        setRows([]);
      }

      const map = new Map<string, UserInfo>();
      if (usersRes.status === "fulfilled" && !usersRes.value.error) {
        for (const u of (usersRes.value.data ?? []) as (UserInfo & { user_id: string })[]) {
          map.set(u.user_id, { email: u.email, first_name: u.first_name, last_name: u.last_name });
        }
      }
      setUsers(map);
    } catch {
      toast.error(ar ? "فشل تحميل الطموحات" : "Failed to load ambitions");
    } finally {
      setLoading(false);
    }
  }, [ar]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const u = users.get(r.user_id);
      const hay = [
        r.dream_title,
        r.target_score_or_goal,
        r.why_i_started,
        r.motivation_quote,
        u?.email,
        u?.first_name,
        u?.last_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, users, search]);

  const studentLabel = (userId: string) => {
    const u = users.get(userId);
    const name = [u?.first_name, u?.last_name].filter(Boolean).join(" ").trim();
    return name || u?.email || userId.slice(0, 8);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25 dark:shadow-none">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-800 dark:text-white">
              {ar ? "طموحات الطلاب" : "Student Ambitions"}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {ar
                ? "عرض خاص للمالك — يشمل المساحات الخاصة"
                : "Owner-only view — includes private spaces"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={ar ? "ابحث بالاسم أو الحلم…" : "Search by name or dream…"}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-9 pe-3 text-sm text-slate-800 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
          <button
            type="button"
            onClick={fetchAll}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:text-emerald-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
            aria-label={ar ? "تحديث" : "Refresh"}
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Count */}
      <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
        {filtered.length} {ar ? "مساحة" : filtered.length === 1 ? "space" : "spaces"}
      </p>

      {filtered.length === 0 ? (
        <div className={`${cardCls} py-12 text-center text-sm text-slate-400 dark:text-slate-500`}>
          {ar ? "مفيش طموحات مسجلة لسه" : "No ambitions recorded yet"}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((row) => {
            const interests = Array.isArray(row.favorite_things) ? row.favorite_things : [];
            return (
              <article key={row.id} className={`${cardCls} relative overflow-hidden`}>
                <div className="pointer-events-none absolute -top-12 -end-12 h-28 w-28 rounded-full bg-emerald-400/10 blur-2xl dark:bg-emerald-400/5" />
                <div className="relative">
                  {/* Student + privacy badge */}
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-slate-700 dark:text-slate-200">
                      {studentLabel(row.user_id)}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        row.is_private
                          ? "bg-slate-100 text-slate-500 ring-1 ring-slate-200 dark:bg-white/[0.06] dark:text-slate-400 dark:ring-white/10"
                          : "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25"
                      }`}
                    >
                      {row.is_private ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                      {row.is_private ? (ar ? "خاصة" : "Private") : ar ? "ظاهرة" : "Public"}
                    </span>
                  </div>

                  {/* Dream */}
                  {row.dream_title && (
                    <div className="mb-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        {ar ? "الحلم" : "Dream"}
                      </div>
                      <p className="text-lg font-black leading-snug text-slate-800 dark:text-white">
                        {row.dream_title}
                      </p>
                      {row.target_score_or_goal && (
                        <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          <Target className="h-3.5 w-3.5 text-emerald-500" />
                          {row.target_score_or_goal}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Why / quote */}
                  {row.why_i_started && (
                    <div className="mb-3">
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-rose-500">
                        <Heart className="h-3.5 w-3.5" />
                        {ar ? "رسالته لنفسه" : "Letter to self"}
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
                        {row.why_i_started}
                      </p>
                    </div>
                  )}
                  {row.motivation_quote && (
                    <div className="mb-3 rounded-xl border border-emerald-500/15 bg-emerald-500/[0.06] px-3 py-2 dark:border-emerald-400/15 dark:bg-emerald-400/[0.06]">
                      <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                        <Quote className="h-3.5 w-3.5" />
                        {ar ? "مقولة" : "Quote"}
                      </div>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        {row.motivation_quote}
                      </p>
                    </div>
                  )}

                  {/* Interests */}
                  {interests.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {interests.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:bg-white/[0.06] dark:text-slate-300"
                        >
                          <Tag className="h-3 w-3 text-emerald-500" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="mt-3 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                    {ar ? "آخر تحديث" : "Updated"}: {new Date(row.updated_at).toLocaleString(ar ? "ar-EG" : "en-US")}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
