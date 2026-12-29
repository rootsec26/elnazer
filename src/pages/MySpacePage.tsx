import { useEffect, useState } from "react";
import {
  Sparkles,
  Target,
  Heart,
  Tag,
  Lock,
  Save,
  Plus,
  X,
  Clock,
  Quote,
  Check,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { supabase } from "../lib/supabase";
import { showToast } from "../components/ui/Toast";

interface AmbitionRow {
  dream_title: string | null;
  target_score_or_goal: string | null;
  why_i_started: string | null;
  favorite_things: string[] | null;
  motivation_quote: string | null;
  is_private: boolean;
  updated_at: string;
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-400/60 dark:focus:ring-emerald-400/20";

const labelCls =
  "mb-2 flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400";

const cardCls =
  "rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-border dark:bg-card dark:shadow-none sm:p-6";

export default function MySpacePage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const [dreamTitle, setDreamTitle] = useState("");
  const [targetGoal, setTargetGoal] = useState("");
  const [whyStarted, setWhyStarted] = useState("");
  const [quote, setQuote] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [isPrivate, setIsPrivate] = useState(true);
  const [tagInput, setTagInput] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("student_ambitions")
        .select("dream_title, target_score_or_goal, why_i_started, favorite_things, motivation_quote, is_private, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (cancelled) return;
      if (!error && data) {
        const row = data as AmbitionRow;
        setDreamTitle(row.dream_title ?? "");
        setTargetGoal(row.target_score_or_goal ?? "");
        setWhyStarted(row.why_i_started ?? "");
        setQuote(row.motivation_quote ?? "");
        setInterests(Array.isArray(row.favorite_things) ? row.favorite_things : []);
        setIsPrivate(row.is_private ?? true);
        setSavedAt(row.updated_at);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const addTag = () => {
    const value = tagInput.trim();
    if (!value) return;
    if (interests.some((t) => t.toLowerCase() === value.toLowerCase())) {
      setTagInput("");
      return;
    }
    setInterests((prev) => [...prev, value]);
    setTagInput("");
  };

  const removeTag = (tag: string) => {
    setInterests((prev) => prev.filter((t) => t !== tag));
  };

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("student_ambitions")
      .upsert(
        {
          user_id: user.id,
          dream_title: dreamTitle.trim() || null,
          target_score_or_goal: targetGoal.trim() || null,
          why_i_started: whyStarted.trim() || null,
          favorite_things: interests,
          motivation_quote: quote.trim() || null,
          is_private: isPrivate,
        },
        { onConflict: "user_id" }
      )
      .select("updated_at")
      .single();
    setSaving(false);
    if (error) {
      showToast(ar ? "حصلت مشكلة أثناء الحفظ، جرّب مرة تانية" : "Something went wrong while saving. Please try again.", "error");
      return;
    }
    setSavedAt(data?.updated_at ?? new Date().toISOString());
    showToast(ar ? "تم حفظ مساحتك بنجاح" : "Your space saved successfully", "success");
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 dark:bg-muted">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-muted">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Header */}
        <div className="mb-6 flex items-center gap-4 sm:mb-8">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25 dark:shadow-none">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 dark:text-foreground sm:text-3xl">
              {ar ? "مساحتي وطموحي" : "My Space & Dreams"}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {ar ? "مكانك الخاص — اكتبه لنفسك بصدق" : "Your private corner — write it for yourself, honestly"}
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {/* Dream card */}
          <section className={`${cardCls} relative overflow-hidden`}>
            <div className="pointer-events-none absolute -top-16 -end-16 h-40 w-40 rounded-full bg-emerald-400/15 blur-3xl dark:bg-emerald-400/10" />
            <div className="relative">
              <div className={labelCls}>
                <Sparkles className="h-4 w-4 text-emerald-500" />
                {ar ? "الحلم الكبير" : "The Big Dream"}
              </div>
              <input
                type="text"
                value={dreamTitle}
                onChange={(e) => setDreamTitle(e.target.value)}
                placeholder={ar ? "مثال: مهندس ذكاء اصطناعي…" : "e.g. AI engineer…"}
                className={`${inputCls} border-0 bg-transparent px-0 text-xl font-black text-slate-900 placeholder:font-bold placeholder:text-slate-300 focus:ring-0 dark:text-white dark:placeholder:text-slate-600 sm:text-2xl`}
              />
              <div className="mt-4">
                <div className={labelCls}>
                  <Target className="h-4 w-4 text-emerald-500" />
                  {ar ? "هدفي الدراسي القريب" : "My near-term goal"}
                </div>
                <input
                  type="text"
                  value={targetGoal}
                  onChange={(e) => setTargetGoal(e.target.value)}
                  placeholder={ar ? "مثال: أجيب 95% في الإنجليزي…" : "e.g. Score 95% in English…"}
                  className={inputCls}
                />
              </div>
            </div>
          </section>

          {/* Letter to myself */}
          <section className={cardCls}>
            <div className={labelCls}>
              <Heart className="h-4 w-4 text-rose-500" />
              {ar ? "رسالتي لنفسي" : "A letter to myself"}
            </div>
            <textarea
              value={whyStarted}
              onChange={(e) => setWhyStarted(e.target.value)}
              rows={4}
              placeholder={ar ? "ليه عايز تحقق الحلم ده؟ اكتب رسالتك لنفسك…" : "Why do you want to achieve this dream? Write your message to yourself…"}
              className={`${inputCls} resize-none leading-7`}
            />
            <div className="mt-4">
              <div className={labelCls}>
                <Quote className="h-4 w-4 text-emerald-500" />
                {ar ? "جملة بتحبها / بتشجعك" : "A quote you love / that motivates you"}
              </div>
              <input
                type="text"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder={ar ? "مثال: اجتهد اليوم ونجح غدًا…" : "e.g. Work hard today, succeed tomorrow…"}
                className={inputCls}
              />
            </div>
          </section>

          {/* Interests */}
          <section className={cardCls}>
            <div className={labelCls}>
              <Tag className="h-4 w-4 text-emerald-500" />
              {ar ? "الحاجات اللي بحبها" : "Things I love"}
            </div>
            <div className="flex flex-wrap gap-2">
              {interests.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-500/15 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    aria-label={ar ? `حذف ${tag}` : `Remove ${tag}`}
                    className="rounded-full p-0.5 text-emerald-600/70 transition-colors hover:bg-emerald-500/20 hover:text-emerald-700 dark:text-emerald-300/70 dark:hover:text-emerald-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              {interests.length === 0 && (
                <span className="text-sm text-slate-400 dark:text-slate-500">
                  {ar ? "لسه مضافتش حاجات — جرب تضيف هواياتك أو اهتماماتك" : "Nothing added yet — try adding your hobbies or interests"}
                </span>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder={ar ? "اكتب هواية أو اهتمام واضغط إضافة…" : "Type a hobby or interest and press add…"}
                className={inputCls}
              />
              <button
                type="button"
                onClick={addTag}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 px-4 py-3 text-sm font-bold text-white shadow-md shadow-emerald-500/25 transition-transform hover:scale-[1.02] active:scale-95"
              >
                <Plus className="h-4 w-4" />
                {ar ? "إضافة" : "Add"}
              </button>
            </div>
          </section>

          {/* Privacy */}
          <section className={cardCls}>
            <button
              type="button"
              onClick={() => setIsPrivate((v) => !v)}
              className="flex w-full items-center justify-between gap-4 text-start"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/[0.06] dark:text-slate-300">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-slate-800 dark:text-foreground">
                    {ar ? "مساحة خاصة" : "Private space"}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {ar
                      ? "ده مكانك الشخصي — محدش غيرك يقدر يشوفه أبداً"
                      : "This is your personal space — nobody else can ever see it"}
                  </div>
                </div>
              </div>
              <span
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  isPrivate ? "bg-emerald-500" : "bg-slate-300 dark:bg-white/15"
                }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    isPrivate ? "end-1" : "start-1"
                  }`}
                />
              </span>
            </button>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              {ar
                ? "حتى لو شاركت حسابك مع حد، هذه المساحة محمية على مستوى قاعدة البيانات"
                : "Even if you share your account, this space is protected at the database level"}
            </p>
          </section>

          {/* Save bar */}
          <div className="sticky bottom-4 z-10">
            <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white/90 px-5 py-4 shadow-lg shadow-slate-200/60 backdrop-blur-md dark:border-border dark:bg-card/90 dark:shadow-black/30 sm:flex-row">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                {savedAt
                  ? `${ar ? "آخر تحديث" : "Last updated"}: ${new Date(savedAt).toLocaleString(ar ? "ar-EG" : "en-US")}`
                  : ar
                    ? "لسه متحفظش حاجة"
                    : "Nothing saved yet"}
              </span>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-emerald-500 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-500/30 transition-all hover:scale-[1.02] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {saving ? (ar ? "بيحفظ…" : "Saving…") : ar ? "حفظ مساحتي" : "Save my space"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
