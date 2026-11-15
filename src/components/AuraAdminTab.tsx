import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../contexts/LanguageContext";
import { ConfirmActionModal } from "./ui/ConfirmActionModal";
import {
  Sparkles, Pencil, CheckCircle, XCircle, Flag, Power,
  BarChart3, Mic, AlertTriangle, Eye, Loader2, Plus, Trash2,
} from "lucide-react";

// ---------- types ----------
interface LessonRow {
  id: string; title: string; level: string; is_approved: boolean;
  badge_id: string | null; badge_name: string | null;
  sessions_count: number; verdicts_count: number;
}
interface SpecField { key: string; label: string }
const SPEC_FIELDS: SpecField[] = [
  { key: "key_concepts", label: "Key concepts" },
  { key: "rules", label: "Rules" },
  { key: "exceptions", label: "Exceptions" },
  { key: "good_examples", label: "Good examples" },
];
interface LessonSpec {
  id: string; title: string; level: string; is_approved: boolean;
  source: string; badge_id: string | null;
  reviewed_by: string | null; reviewed_at: string | null;
  key_concepts: string[]; rules: string[]; exceptions: string[];
  good_examples: string[];
  common_misconceptions: { wrong_belief: string; why_wrong: string; counter_example: string }[];
  challenge_bank: { question: string; expected_reasoning: string }[];
}
interface Settings { enabled: boolean; global_daily_ai_calls_cap: number; voice_enabled: boolean }
interface Usage { messages_24h: number; verdicts_24h: number; verdicts_total: number; sessions_total: number; active_sessions: number }
interface SessionRow { session_id: string; user_short: string; lesson_title: string; status: string; round_count: number; created_at: string; overall: number | null; badge_awarded: boolean }
interface FlagRow { id: string; flag_type: string; user_short: string; session_id: string | null; details: any; reviewed: boolean; created_at: string }
interface PauseRow { user_short: string; paused_until: string; reason: string; created_at: string }

const FLAG_TYPES = ["spec_leak", "copy_paste", "injection_attempt", "gibberish", "rate_abuse"];

// ---------- small editors ----------
function StringListEditor({ items, onChange }: { items: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex gap-2">
          <input value={it} onChange={e => { const c = [...items]; c[i] = e.target.value; onChange(c); }}
            className="flex-1 px-3 py-1.5 text-sm border border-slate-200 dark:border-white/10 rounded-lg" />
          <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}
      <button onClick={() => onChange([...items, ""])} className="text-xs text-blue-600 font-medium flex items-center gap-1"><Plus className="w-3 h-3" /> Add row</button>
    </div>
  );
}

function MisconceptionEditor({ items, onChange }: { items: LessonSpec["common_misconceptions"]; onChange: (v: any) => void }) {
  return (
    <div className="space-y-2">
      {items.map((m, i) => (
        <div key={i} className="border border-slate-200 dark:border-white/10 rounded-lg p-2 space-y-1">
          {(["wrong_belief", "why_wrong", "counter_example"] as const).map(k => (
            <input key={k} value={m[k]} placeholder={k}
              onChange={e => { const c = [...items]; c[i] = { ...c[i], [k]: e.target.value }; onChange(c); }}
              className="w-full px-2 py-1 text-xs border border-slate-200 dark:border-white/10 rounded" />
          ))}
          <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-[10px] text-red-500">remove</button>
        </div>
      ))}
      <button onClick={() => onChange([...items, { wrong_belief: "", why_wrong: "", counter_example: "" }])}
        className="text-xs text-blue-600 font-medium flex items-center gap-1"><Plus className="w-3 h-3" /> Add misconception</button>
    </div>
  );
}

function ChallengeEditor({ items, onChange }: { items: LessonSpec["challenge_bank"]; onChange: (v: any) => void }) {
  return (
    <div className="space-y-2">
      {items.map((c, i) => (
        <div key={i} className="border border-slate-200 dark:border-white/10 rounded-lg p-2 space-y-1">
          <input value={c.question} placeholder="question" onChange={e => { const x = [...items]; x[i] = { ...x[i], question: e.target.value }; onChange(x); }}
            className="w-full px-2 py-1 text-xs border border-slate-200 dark:border-white/10 rounded" />
          <input value={c.expected_reasoning} placeholder="expected reasoning" onChange={e => { const x = [...items]; x[i] = { ...x[i], expected_reasoning: e.target.value }; onChange(x); }}
            className="w-full px-2 py-1 text-xs border border-slate-200 dark:border-white/10 rounded" />
          <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-[10px] text-red-500">remove</button>
        </div>
      ))}
      <button onClick={() => onChange([...items, { question: "", expected_reasoning: "" }])}
        className="text-xs text-blue-600 font-medium flex items-center gap-1"><Plus className="w-3 h-3" /> Add challenge</button>
    </div>
  );
}

// ---------- main tab ----------
export function AuraAdminTab() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<LessonRow[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [pauses, setPauses] = useState<PauseRow[]>([]);
  const [flagFilter, setFlagFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState<LessonSpec | null>(null);
  const [saving, setSaving] = useState(false);
  const [approveTarget, setApproveTarget] = useState<{ lesson: LessonRow; approve: boolean } | null>(null);
  const [teacherReviewed, setTeacherReviewed] = useState(false);
  const [genForm, setGenForm] = useState({ topic: "", level: "thanaweya_amma", notes: "" });
  const [generating, setGenerating] = useState(false);
  const [subTab, setSubTab] = useState<"lessons" | "flags" | "analytics">("lessons");
  const [analytics, setAnalytics] = useState<any>(null);

  const ar = language === "ar";
  const L = (en: string, arText: string) => (ar ? arText : en);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [l, s, u, se, f, p, a] = await Promise.all([
      supabase.rpc("aura_admin_list_lessons"),
      supabase.rpc("aura_admin_get_settings"),
      supabase.rpc("aura_admin_usage"),
      supabase.rpc("aura_admin_list_sessions", { p_limit: 50 }),
      supabase.rpc("aura_admin_list_flags", { p_type: flagFilter || null, p_limit: 100 }),
      supabase.rpc("aura_admin_list_pauses"),
      supabase.rpc("aura_admin_analytics"),
    ]);
    if (!l.error) setLessons((l.data || []) as LessonRow[]);
    if (!s.error) setSettings(s.data as Settings);
    if (!u.error) setUsage(u.data as Usage);
    if (!se.error) setSessions((se.data || []) as SessionRow[]);
    if (!f.error) setFlags((f.data || []) as FlagRow[]);
    if (!p.error) setPauses((p.data || []) as PauseRow[]);
    if (!a.error) setAnalytics(a.data);
    setLoading(false);
  }, [flagFilter]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const openEditor = async (id: string) => {
    const { data } = await supabase.rpc("aura_admin_get_lesson", { p_lesson_id: id });
    if (data && !data.error) setEditor(data as LessonSpec);
  };

  const saveEditor = async () => {
    if (!editor) return;
    setSaving(true);
    const { error } = await supabase.from("aura_lesson_specs").update({
      title: editor.title, level: editor.level,
      key_concepts: editor.key_concepts, rules: editor.rules,
      common_misconceptions: editor.common_misconceptions,
      exceptions: editor.exceptions, good_examples: editor.good_examples,
      challenge_bank: editor.challenge_bank, updated_at: new Date().toISOString(),
    }).eq("id", editor.id);
    setSaving(false);
    if (error) { alert(error.message); return; }
    setEditor(null); loadAll();
  };

  const doApprove = async () => {
    if (!approveTarget) return;
    const lesson = approveTarget.lesson;
    const needsReview = lesson.is_approved === false; // approving
    const { data, error } = await supabase.rpc("aura_admin_set_lesson_approved", {
      p_lesson_id: lesson.id, p_approved: approveTarget.approve,
      p_teacher_reviewed: teacherReviewed,
    });
    setApproveTarget(null); setTeacherReviewed(false);
    if (error) { alert(error.message); return; }
    if (data?.error === "teacher_review_required") {
      alert(L("This AI-generated lesson needs the teacher-review tick before approval.", "الدرس ده AI-generated ولازم علامة مراجعة المدرس قبل الاعتماد."));
      return;
    }
    loadAll();
  };

  const toggleSetting = async (patch: Partial<Settings>) => {
    if (!settings) return;
    const next = { ...settings, ...patch };
    setSettings(next);
    await supabase.rpc("aura_admin_set_settings", {
      p_enabled: next.enabled, p_global_daily_ai_calls_cap: next.global_daily_ai_calls_cap,
      p_voice_enabled: next.voice_enabled,
    });
  };

  const generate = async () => {
    if (!genForm.topic.trim()) return;
    setGenerating(true);
    const { data, error } = await supabase.functions.invoke("aura-admin", {
      body: { action: "generate_spec", topic: genForm.topic, level: genForm.level, notes: genForm.notes },
    });
    setGenerating(false);
    if (error) { alert(error.message); return; }
    setGenForm({ topic: "", level: "thanaweya_amma", notes: "" });
    loadAll();
    if (data?.lesson_id) openEditor(data.lesson_id);
  };

  const reviewFlag = async (id: string) => {
    await supabase.rpc("aura_admin_review_flag", { p_flag_id: id });
    loadAll();
  };

  if (loading) return <div className="p-8 text-center text-slate-500 dark:text-slate-400">{L("Loading AuraAI admin...", "جاري تحميل لوحة AuraAI...")}</div>;

  return (
    <div className="space-y-6">
      {/* Header + kill switch */}
      <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl p-5 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center"><Sparkles className="w-5 h-5 text-blue-600" /></div>
          <div>
            <h2 className="font-bold text-slate-800 dark:text-slate-100">AuraAI</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{L("AI English tutor — admin control", "مدرس AI للإنجليزي — تحكم الإدارة")}</p>
          </div>
        </div>
        <div className="ms-auto flex items-center gap-4">
          {settings && (
            <>
              <label className="flex items-center gap-2 text-sm">
                <Power className={`w-4 h-4 ${settings.enabled ? "text-green-600" : "text-red-500"}`} />
                <span>{settings.enabled ? L("ON", "شغال") : L("OFF", "مقفول")}</span>
                <input type="checkbox" checked={settings.enabled} onChange={e => toggleSetting({ enabled: e.target.checked })} className="w-4 h-4" />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Mic className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <input type="checkbox" checked={settings.voice_enabled} onChange={e => toggleSetting({ voice_enabled: e.target.checked })} className="w-4 h-4" />
                {L("Voice", "الصوت")}
              </label>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {L("AI calls ≈24h:", "مكالمات AI ≈٢٤س:")}{" "}
                <span className="font-mono">{((usage?.messages_24h ?? 0) + (usage?.verdicts_24h ?? 0))}</span>
                {" / "}{settings.global_daily_ai_calls_cap}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Usage strip */}
      {usage && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {([["Messages 24h", usage.messages_24h], ["Verdicts 24h", usage.verdicts_24h], ["Verdicts total", usage.verdicts_total], ["Sessions total", usage.sessions_total], ["Active now", usage.active_sessions]] as const).map(([k, v]) => (
            <div key={k} className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-xl p-3 text-center">
              <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{v}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">{k}</div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-white/10">
        {([["lessons", L("Lessons", "الدروس")], ["flags", L("Flags", "البلاغات")], ["analytics", L("Analytics", "التحليلات")]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setSubTab(k)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${subTab === k ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"}`}>
            {label}
          </button>
        ))}
      </div>

      {subTab === "lessons" && (
        <>
          {/* Generate draft */}
          <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl p-5">
            <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-3 flex items-center gap-2"><Sparkles className="w-4 h-4 text-blue-500" /> {L("Generate draft with AI", "توليد مسودة بـ AI")}</h3>
            <div className="grid md:grid-cols-4 gap-2">
              <input placeholder={L("Topic (e.g. Passive Voice)", "الموضوع (مثل: المبني للمجهول)")} value={genForm.topic}
                onChange={e => setGenForm({ ...genForm, topic: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg" />
              <select value={genForm.level} onChange={e => setGenForm({ ...genForm, level: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg">
                <option value="thanaweya_amma">Thanaweya Amma</option>
                <option value="prep">Prep</option>
                <option value="general">General</option>
              </select>
              <input placeholder={L("Notes (optional)", "ملاحظات (اختياري)")} value={genForm.notes}
                onChange={e => setGenForm({ ...genForm, notes: e.target.value })}
                className="px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg md:col-span-1" />
              <button onClick={generate} disabled={generating || !genForm.topic.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2">
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {L("Generate", "توليد")}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2">{L("AI drafts stay Draft until a qualified teacher reviews and approves them.", "مسودات AI بتفضل Draft لحد ما مدرس يراجعها ويعتمدها.")}</p>
          </div>

          {/* Lessons table */}
          <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-white/[0.04] text-slate-500 dark:text-slate-400 text-xs uppercase">
                <tr>
                  <th className="text-start px-4 py-3">{L("Lesson", "الدرس")}</th>
                  <th className="text-start px-4 py-3">{L("Level", "المستوى")}</th>
                  <th className="text-start px-4 py-3">{L("Status", "الحالة")}</th>
                  <th className="text-start px-4 py-3">{L("Badge", "البادج")}</th>
                  <th className="text-center px-4 py-3">{L("Sessions", "الجلسات")}</th>
                  <th className="text-center px-4 py-3">{L("Verdicts", "النتائج")}</th>
                  <th className="text-end px-4 py-3">{L("Actions", "إجراءات")}</th>
                </tr>
              </thead>
              <tbody>
                {lessons.map(l => (
                  <tr key={l.id} className="border-t border-slate-100 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-100">{l.title}</td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{l.level}</td>
                    <td className="px-4 py-3">
                      {l.is_approved
                        ? <span className="px-2 py-0.5 text-[11px] font-semibold bg-green-100 text-green-700 rounded-full">{L("Approved", "معتمد")}</span>
                        : <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-200 rounded-full">{L("Draft", "مسودة")}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{l.badge_name || "—"}</td>
                    <td className="px-4 py-3 text-center">{l.sessions_count}</td>
                    <td className="px-4 py-3 text-center">{l.verdicts_count}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => navigate(`/aura?lesson=${l.id}`)} title={L("Preview as student", "معاينة كطالب")}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg"><Eye className="w-4 h-4" /></button>
                        <button onClick={() => openEditor(l.id)} title={L("Edit spec", "تعديل المحتوى")}
                          className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => { setApproveTarget({ lesson: l, approve: !l.is_approved }); setTeacherReviewed(false); }}
                          title={l.is_approved ? L("Unapprove", "إلغاء الاعتماد") : L("Approve", "اعتماد")}
                          className={`p-1.5 rounded-lg ${l.is_approved ? "text-red-500 hover:bg-red-50" : "text-green-600 hover:bg-green-50"}`}>
                          {l.is_approved ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {lessons.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400 dark:text-slate-500">{L("No lessons yet", "لا توجد دروس بعد")}</td></tr>}
              </tbody>
            </table>
          </div>

          {/* Sessions */}
          <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-white/[0.04] text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{L("Recent sessions", "آخر الجلسات")}</div>
            <table className="w-full text-sm">
              <thead className="text-slate-400 dark:text-slate-500 text-[11px] uppercase">
                <tr><th className="text-start px-4 py-2">{L("User", "المستخدم")}</th><th className="text-start px-4 py-2">{L("Lesson", "الدرس")}</th><th className="text-start px-4 py-2">{L("Status", "الحالة")}</th><th className="text-center px-4 py-2">{L("Rounds", "الجولات")}</th><th className="text-center px-4 py-2">{L("Score", "الدرجة")}</th><th className="text-center px-4 py-2">{L("Badge", "البادج")}</th></tr>
              </thead>
              <tbody>
                {sessions.map(s => (
                  <tr key={s.session_id} className="border-t border-slate-100 dark:border-white/10">
                    <td className="px-4 py-2 font-mono text-xs">{s.user_short}</td>
                    <td className="px-4 py-2">{s.lesson_title}</td>
                    <td className="px-4 py-2 text-xs">{s.status}</td>
                    <td className="px-4 py-2 text-center">{s.round_count}</td>
                    <td className="px-4 py-2 text-center">{s.overall ?? "—"}</td>
                    <td className="px-4 py-2 text-center">{s.badge_awarded ? "🏅" : "—"}</td>
                  </tr>
                ))}
                {sessions.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400 dark:text-slate-500">{L("No sessions yet", "لا توجد جلسات بعد")}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subTab === "flags" && (
        <div className="space-y-4">
          {pauses.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
              <h3 className="font-semibold text-red-700 text-sm mb-2 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {L("Auto-paused users (24h)", "مستخدمين موقوفين تلقائيًا (٢٤ ساعة)")}</h3>
              {pauses.map((p, i) => (
                <div key={i} className="text-xs text-red-600 flex justify-between">
                  <span className="font-mono">{p.user_short}</span>
                  <span>{new Date(p.paused_until).toLocaleString()} — {p.reason}</span>
                </div>
              ))}
              <p className="text-[10px] text-red-400 mt-2">{L("Lift via SQL: DELETE FROM aura_user_pauses WHERE user_id = '<uuid>'", "رفع الإيقاف يدويًا من قاعدة البيانات")}</p>
            </div>
          )}
          <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-white/[0.04] flex items-center gap-3">
              <Flag className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{L("Abuse flags", "بلاغات الإساءة")}</span>
              <select value={flagFilter} onChange={e => setFlagFilter(e.target.value)} className="ms-auto text-xs border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1">
                <option value="">{L("All types", "كل الأنواع")}</option>
                {FLAG_TYPES.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <table className="w-full text-sm">
              <thead className="text-slate-400 dark:text-slate-500 text-[11px] uppercase">
                <tr><th className="text-start px-4 py-2">{L("Type", "النوع")}</th><th className="text-start px-4 py-2">{L("User", "المستخدم")}</th><th className="text-start px-4 py-2">{L("Details", "التفاصيل")}</th><th className="text-start px-4 py-2">{L("When", "الوقت")}</th><th className="text-end px-4 py-2"></th></tr>
              </thead>
              <tbody>
                {flags.map(f => (
                  <tr key={f.id} className="border-t border-slate-100 dark:border-white/10">
                    <td className="px-4 py-2"><span className="px-2 py-0.5 text-[10px] font-semibold bg-red-100 text-red-700 rounded-full">{f.flag_type}</span></td>
                    <td className="px-4 py-2 font-mono text-xs">{f.user_short}</td>
                    <td className="px-4 py-2 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">{JSON.stringify(f.details).slice(0, 80)}</td>
                    <td className="px-4 py-2 text-xs text-slate-400 dark:text-slate-500">{new Date(f.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2 text-end">
                      {f.reviewed
                        ? <span className="text-[10px] text-green-600">{L("reviewed", "تمت المراجعة")}</span>
                        : <button onClick={() => reviewFlag(f.id)} className="text-xs text-blue-600 hover:underline">{L("mark reviewed", "تحديد كمراجع")}</button>}
                    </td>
                  </tr>
                ))}
                {flags.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400 dark:text-slate-500">{L("No flags", "لا توجد بلاغات")}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "analytics" && analytics && (
        <div className="bg-white dark:bg-[#0B1530] border border-slate-100 dark:border-white/10 rounded-2xl p-5">
          <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-blue-500" /> {L("Per-lesson analytics", "تحليلات لكل درس")}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-slate-400 dark:text-slate-500 uppercase">
                <tr>
                  <th className="text-start py-2">{L("Lesson", "الدرس")}</th>
                  <th className="text-center">{L("Sessions", "جلسات")}</th>
                  <th className="text-center">{L("Verdicts", "نتائج")}</th>
                  <th className="text-center">{L("Completion", "إكمال")}</th>
                  <th className="text-center">{L("Avg rounds", "متوسط الجولات")}</th>
                  <th className="text-center">{L("Avg score", "متوسط الدرجة")}</th>
                  <th className="text-center">{L("Badge rate", "معدل البادج")}</th>
                  <th className="text-start">{L("Top critical rules", "أهم القواعد الحرجة")}</th>
                </tr>
              </thead>
              <tbody>
                {(analytics.lessons || []).map((a: any) => (
                  <tr key={a.lesson_id} className="border-t border-slate-100 dark:border-white/10">
                    <td className="py-2 font-medium">{a.title}</td>
                    <td className="text-center">{a.sessions_started}</td>
                    <td className="text-center">{a.verdicts}</td>
                    <td className="text-center">{Math.round((a.completion_rate || 0) * 100)}%</td>
                    <td className="text-center">{a.avg_rounds}</td>
                    <td className="text-center">{a.avg_overall}</td>
                    <td className="text-center">{Math.round((a.badge_award_rate || 0) * 100)}%</td>
                    <td className="text-slate-500 dark:text-slate-400">{(a.top_critical_rules || []).map((r: any) => `${r.rule}×${r.count}`).join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Editor modal */}
      {editor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setEditor(null)}>
          <div className="bg-white dark:bg-[#0B1530] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-800 dark:text-slate-100">{editor.title}</h3>
              <button onClick={() => setEditor(null)} className="text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400"><XCircle className="w-5 h-5" /></button>
            </div>
            {editor.source === "ai_generated" && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> {L("AI-generated, NOT reviewed", "مولّد بـ AI — لم تتم مراجعته")}
              </div>
            )}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{L("Title", "العنوان")}</label>
                <input value={editor.title} onChange={e => setEditor({ ...editor, title: e.target.value })} className="w-full mt-1 px-3 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg" />
              </div>
              {SPEC_FIELDS.map(f => (
                <div key={f.key}>
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{f.label}</label>
                  <div className="mt-1"><StringListEditor items={(editor as any)[f.key] || []} onChange={v => setEditor({ ...editor, [f.key]: v } as any)} /></div>
                </div>
              ))}
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{L("Common misconceptions", "المفاهيم الخاطئة الشائعة")}</label>
                <div className="mt-1"><MisconceptionEditor items={editor.common_misconceptions} onChange={v => setEditor({ ...editor, common_misconceptions: v })} /></div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">{L("Challenge bank", "بنك التحديات")}</label>
                <div className="mt-1"><ChallengeEditor items={editor.challenge_bank} onChange={v => setEditor({ ...editor, challenge_bank: v })} /></div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setEditor(null)} className="px-4 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg">{L("Cancel", "إلغاء")}</button>
              <button onClick={saveEditor} disabled={saving} className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
                {saving ? L("Saving...", "جاري الحفظ...") : L("Save", "حفظ")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approve modal */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setApproveTarget(null)}>
          <div className="bg-white dark:bg-[#0B1530] rounded-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 mb-2">
              {approveTarget.approve ? L("Approve lesson", "اعتماد الدرس") : L("Unapprove lesson", "إلغاء اعتماد الدرس")}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">{approveTarget.lesson.title}</p>
            {approveTarget.approve && (
              <>
                <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200 mb-4 cursor-pointer">
                  <input type="checkbox" checked={teacherReviewed} onChange={e => setTeacherReviewed(e.target.checked)} className="mt-1 w-4 h-4" />
                  <span>{L("A qualified teacher reviewed every rule and example", "مدرس مؤهل راجع كل قاعدة ومثال")}</span>
                </label>
                {approveTarget.lesson.badge_name && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">{L("Badge will be activated:", "البادج هيتفعل:")} {approveTarget.lesson.badge_name}</p>
                )}
              </>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setApproveTarget(null)} className="px-4 py-2 text-sm border border-slate-200 dark:border-white/10 rounded-lg">{L("Cancel", "إلغاء")}</button>
              <button onClick={doApprove} className={`px-4 py-2 text-sm font-medium text-white rounded-lg ${approveTarget.approve ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}>
                {approveTarget.approve ? L("Approve", "اعتماد") : L("Unapprove", "إلغاء الاعتماد")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


