import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, ArrowLeft } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { supabase } from "../lib/supabase";

/** Small motivational strip shown at the top of the profile page.
 *  Renders only when the student has written their big dream. */
export function AmbitionBanner() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";
  const [dream, setDream] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("student_ambitions")
        .select("dream_title")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled && data?.dream_title) setDream(data.dream_title);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!dream) return null;

  return (
    <Link
      to="/my-space"
      className="group flex items-center gap-4 rounded-2xl border border-emerald-500/25 bg-gradient-to-l from-emerald-500/[0.08] to-teal-500/[0.06] px-5 py-4 shadow-sm transition-all hover:shadow-md hover:border-emerald-500/40 dark:border-emerald-400/20 dark:from-emerald-400/[0.08] dark:to-teal-400/[0.05]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-500/25 dark:shadow-none">
        <Sparkles className="h-5 w-5 text-white" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300">
          {ar ? "حلمك الكبير" : "Your big dream"}
        </span>
        <span className="mt-0.5 block truncate text-lg font-black text-slate-800 dark:text-foreground">
          {dream}
        </span>
      </span>
      <ArrowLeft className="h-5 w-5 shrink-0 text-emerald-600 transition-transform group-hover:-translate-x-1 dark:text-emerald-300" />
    </Link>
  );
}
