import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  X, Loader2, User, Mail, Phone, GraduationCap, Calendar, Clock,
  BookOpen, BrainCircuit, Play, FileText, MessageCircle, Award,
  Flag, AlertTriangle, StickyNote, Plus, Pencil, Trash2, Check,
  Download, Ban, ShieldCheck, ChevronRight, Eye,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../../../lib/supabase';
import { useLanguage, type TranslationKey } from '../../../contexts/LanguageContext';
import {
  useStudent360,
  type StudentOverview,
  type StudentProgress,
  type AdminStudentNote,
  type QuizAttemptReview,
} from '../../../hooks/useStudent360';

// Student 360 — full admin profile drawer. All data comes from the
// admin_student_* RPCs (migration 91); notes via admin-only RLS table.

type TabKey = 'overview' | 'courses' | 'progress' | 'quizzes' | 'aura' | 'activity' | 'notes';

const TAB_LABELS: Record<TabKey, TranslationKey> = {
  overview: 'admin.s360.tab.overview',
  courses: 'admin.s360.tab.courses',
  progress: 'admin.s360.tab.progress',
  quizzes: 'admin.s360.tab.quizzes',
  aura: 'admin.s360.tab.aura',
  activity: 'admin.s360.tab.activity',
  notes: 'admin.s360.tab.notes',
};

const TABS: { key: TabKey; icon: React.ElementType }[] = [
  { key: 'overview', icon: User },
  { key: 'courses', icon: BookOpen },
  { key: 'progress', icon: Play },
  { key: 'quizzes', icon: BrainCircuit },
  { key: 'aura', icon: MessageCircle },
  { key: 'activity', icon: Clock },
  { key: 'notes', icon: StickyNote },
];

const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString() : '—';

const fmtDuration = (sec?: number | null) => {
  if (!sec) return '0m';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const StatCard = ({ icon: Icon, label, value, sub }: {
  icon: React.ElementType; label: string; value: React.ReactNode; sub?: string;
}) => (
  <div className="bg-white dark:bg-[#131c2e] rounded-xl p-3 border border-slate-100 dark:border-white/10">
    <div className="flex items-center gap-2 mb-1">
      <Icon className="w-3.5 h-3.5 text-amber-500" />
      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">{label}</span>
    </div>
    <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{value}</div>
    {sub && <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{sub}</div>}
  </div>
);

const Empty = ({ text }: { text: string }) => (
  <div className="py-10 text-center text-sm text-slate-400 dark:text-slate-500">{text}</div>
);

export function StudentProfileDrawer({ studentId, onClose, onChanged }: {
  studentId: string;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { t: tt } = useLanguage();
  const {
    getOverview, getProgress, getQuizReview, enrollStudent, unenrollStudent,
    banStudent, liftBan, fetchNotes, addNote, updateNote, deleteNote,
  } = useStudent360();

  const [tab, setTab] = useState<TabKey>('overview');
  const [overview, setOverview] = useState<StudentOverview | null>(null);
  const [progress, setProgress] = useState<StudentProgress | null>(null);
  const [notes, setNotes] = useState<AdminStudentNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // actions state
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [enrollCourseId, setEnrollCourseId] = useState('');
  const [busy, setBusy] = useState(false);
  const [banModal, setBanModal] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banDays, setBanDays] = useState('7');
  const [banPermanent, setBanPermanent] = useState(false);
  const [confirmUnenroll, setConfirmUnenroll] = useState<string | null>(null);

  // quiz review modal
  const [review, setReview] = useState<QuizAttemptReview | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  // notes editor
  const [newNote, setNewNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, pr, nt] = await Promise.all([
        getOverview(studentId),
        getProgress(studentId),
        fetchNotes(studentId),
      ]);
      setOverview(ov);
      setProgress(pr);
      setNotes(nt);
    } catch (e: any) {
      setError(e?.message || 'load_failed');
    } finally {
      setLoading(false);
    }
  }, [studentId, getOverview, getProgress, fetchNotes]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    supabase.from('courses').select('id, title').order('title').limit(500)
      .then(({ data }) => setCourses((data || []) as { id: string; title: string }[]));
  }, []);

  const refreshProgress = useCallback(async () => {
    try { setProgress(await getProgress(studentId)); } catch { /* keep stale */ }
    try { setOverview(await getOverview(studentId)); } catch { /* keep stale */ }
    onChanged?.();
  }, [getProgress, getOverview, studentId, onChanged]);

  // ---------- actions ----------
  const handleEnroll = async () => {
    if (!enrollCourseId) return;
    setBusy(true);
    try {
      await enrollStudent(studentId, enrollCourseId);
      toast.success(tt('admin.s360.enrollOk'));
      setEnrollCourseId('');
      await refreshProgress();
    } catch (e: any) {
      toast.error(e?.message || tt('admin.s360.actionFailed'));
    } finally { setBusy(false); }
  };

  const handleUnenroll = async (courseId: string) => {
    setBusy(true);
    try {
      await unenrollStudent(studentId, courseId);
      toast.success(tt('admin.s360.unenrollOk'));
      setConfirmUnenroll(null);
      await refreshProgress();
    } catch (e: any) {
      toast.error(e?.message || tt('admin.s360.actionFailed'));
    } finally { setBusy(false); }
  };

  const handleBan = async () => {
    if (!banReason.trim()) { toast.error(tt('admin.s360.banReasonRequired')); return; }
    setBusy(true);
    try {
      const res: any = await banStudent(
        studentId, banReason.trim(),
        banPermanent ? null : parseInt(banDays, 10) || 7,
        banPermanent,
      );
      if (res?.success === false) throw new Error(res.message);
      toast.success(tt('admin.s360.banOk'));
      setBanModal(false);
      await load();
      onChanged?.();
    } catch (e: any) {
      toast.error(e?.message || tt('admin.s360.actionFailed'));
    } finally { setBusy(false); }
  };

  const handleLiftBan = async (banId: string) => {
    setBusy(true);
    try {
      const res: any = await liftBan(banId);
      if (res?.success === false) throw new Error(res.message);
      toast.success(tt('admin.s360.liftOk'));
      await load();
      onChanged?.();
    } catch (e: any) {
      toast.error(e?.message || tt('admin.s360.actionFailed'));
    } finally { setBusy(false); }
  };

  const openReview = async (attemptId: string) => {
    setReviewLoading(true);
    setReview(null);
    try {
      setReview(await getQuizReview(attemptId));
    } catch (e: any) {
      toast.error(e?.message || tt('admin.s360.actionFailed'));
    } finally { setReviewLoading(false); }
  };

  // ---------- notes ----------
  const submitNote = async () => {
    if (!newNote.trim()) return;
    try {
      await addNote(studentId, newNote);
      setNewNote('');
      setNotes(await fetchNotes(studentId));
    } catch { toast.error(tt('admin.s360.actionFailed')); }
  };
  const saveEditNote = async (id: string) => {
    if (!editingNoteText.trim()) return;
    try {
      await updateNote(id, editingNoteText);
      setEditingNoteId(null);
      setNotes(await fetchNotes(studentId));
    } catch { toast.error(tt('admin.s360.actionFailed')); }
  };
  const removeNote = async (id: string) => {
    try {
      await deleteNote(id);
      setNotes(await fetchNotes(studentId));
    } catch { toast.error(tt('admin.s360.actionFailed')); }
  };

  // ---------- CSV export ----------
  const exportCsv = () => {
    if (!overview || !progress) return;
    const p = overview.profile;
    const rows: (string | number)[][] = [
      ['field', 'value'],
      ['name', `${p.first_name} ${p.last_name}`.trim()],
      ['email', p.email],
      ['phone', p.student_phone],
      ['parent_phone', p.parent_phone],
      ['academic_level', p.academic_level],
      ['registered_at', p.registered_at],
      ['last_sign_in_at', p.last_sign_in_at || ''],
      ['is_banned', overview.account.is_banned ? 'yes' : 'no'],
      ['enrollments_active', overview.stats.enrollments_active],
      ['lectures_completed', overview.stats.lectures_completed],
      ['watch_hours', (overview.stats.watch_seconds / 3600).toFixed(2)],
      ['quizzes_taken', overview.stats.quizzes_taken],
      ['avg_quiz_score', overview.stats.avg_quiz_score ?? ''],
      ['aura_sessions', overview.aura.tutor_sessions],
      ['aura_verdicts', overview.aura.verdicts],
      ['aura_badges', overview.aura.badges_awarded],
      ['free_conversations', overview.aura.free_conversations],
      [],
      ['course', 'status', 'items_total', 'items_completed', 'progress_pct'],
      ...progress.courses.map(c => [
        c.course_title, c.status, c.total_count, c.completed_count,
        c.total_count ? Math.round((c.completed_count / c.total_count) * 100) : 0,
      ]),
      [],
      ['quiz', 'score', 'total', 'pct', 'finished_at', 'time_taken_s'],
      ...progress.quiz_attempts.map(a => [
        a.quiz_title, a.score, a.total_questions, a.percentage,
        a.finished_at || '', a.time_taken_seconds ?? '',
      ]),
    ];
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-360-${p.email || studentId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const displayName = useMemo(() => {
    if (!overview) return '';
    const p = overview.profile;
    return `${p.first_name} ${p.last_name}`.trim() || p.email;
  }, [overview]);

  // ---------- render ----------
  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-3xl flex-col bg-slate-50 dark:bg-[#070B18] shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold">
            {(overview?.profile.first_name?.[0] || overview?.profile.email?.[0] || '?').toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold text-slate-800 dark:text-slate-100">{displayName || tt('admin.s360.title')}</h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400" dir="ltr">{overview?.profile.email}</p>
          </div>
          {overview?.account.is_banned && (
            <span className="rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-bold text-red-600 dark:bg-red-500/15 dark:text-red-400">
              {tt('admin.s360.banned')}
            </span>
          )}
          <button onClick={exportCsv} title={tt('admin.s360.exportCsv')}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-amber-600 dark:border-white/10 dark:text-slate-400">
            <Download className="h-4 w-4" />
          </button>
          <button onClick={onClose}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-red-500 dark:border-white/10 dark:text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-[#131c2e]">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.key
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5'
              }`}>
              <t.icon className="h-3.5 w-3.5" />
              {tt(TAB_LABELS[t.key])}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex h-64 items-center justify-center gap-3 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" /> {tt('admin.s360.loading')}
            </div>
          ) : error ? (
            <div className="flex h-64 flex-col items-center justify-center gap-3 text-red-500">
              <AlertTriangle className="h-8 w-8" />
              <p className="text-sm">{error}</p>
              <button onClick={load} className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-white">
                {tt('admin.s360.retry')}
              </button>
            </div>
          ) : !overview ? null : (
            <>
              {tab === 'overview' && <OverviewTab o={overview} tt={tt} />}
              {tab === 'courses' && <CoursesTab progress={progress} tt={tt} confirmUnenroll={confirmUnenroll} setConfirmUnenroll={setConfirmUnenroll} onUnenroll={handleUnenroll} busy={busy} />}
              {tab === 'progress' && <ProgressTab progress={progress} tt={tt} />}
              {tab === 'quizzes' && <QuizzesTab progress={progress} tt={tt} onReview={openReview} />}
              {tab === 'aura' && <AuraTab o={overview} tt={tt} />}
              {tab === 'activity' && <ActivityTab o={overview} tt={tt} />}
              {tab === 'notes' && (
                <NotesTab
                  notes={notes} tt={tt}
                  newNote={newNote} setNewNote={setNewNote} onAdd={submitNote}
                  editingNoteId={editingNoteId} setEditingNoteId={setEditingNoteId}
                  editingNoteText={editingNoteText} setEditingNoteText={setEditingNoteText}
                  onSaveEdit={saveEditNote} onDelete={removeNote}
                />
              )}
            </>
          )}
        </div>

        {/* Actions footer */}
        {!loading && overview && (
          <div className="border-t border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#131c2e]">
            <div className="flex flex-wrap items-center gap-2">
              <select value={enrollCourseId} onChange={e => setEnrollCourseId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-white/10 dark:bg-[#131c2e] dark:text-slate-200">
                <option value="">{tt('admin.s360.pickCourse')}</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
              <button onClick={handleEnroll} disabled={busy || !enrollCourseId}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                <Plus className="h-3.5 w-3.5" /> {tt('admin.s360.enroll')}
              </button>
              {overview.account.is_banned ? (
                overview.account.active_bans.map(b => (
                  <button key={b.id} onClick={() => handleLiftBan(b.id)} disabled={busy}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                    <ShieldCheck className="h-3.5 w-3.5" /> {tt('admin.s360.liftBan')}
                  </button>
                ))
              ) : (
                <button onClick={() => setBanModal(true)} disabled={busy}
                  className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
                  <Ban className="h-3.5 w-3.5" /> {tt('admin.s360.ban')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Ban modal */}
      {banModal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4" onClick={() => setBanModal(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#131c2e]" onClick={e => e.stopPropagation()}>
            <h3 className="mb-3 text-sm font-bold text-slate-800 dark:text-slate-100">{tt('admin.s360.banTitle')}</h3>
            <input value={banReason} onChange={e => setBanReason(e.target.value)}
              placeholder={tt('admin.s360.banReason')}
              className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#070B18] dark:text-slate-100" />
            <div className="mb-3 flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={banPermanent} onChange={e => setBanPermanent(e.target.checked)} />
                {tt('admin.s360.permanent')}
              </label>
              {!banPermanent && (
                <input type="number" min={1} value={banDays} onChange={e => setBanDays(e.target.value)}
                  className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#070B18] dark:text-slate-100" />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setBanModal(false)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500">{tt('admin.s360.cancel')}</button>
              <button onClick={handleBan} disabled={busy} className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40">
                {tt('admin.s360.confirmBan')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiz review modal */}
      {(reviewLoading || review) && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4" onClick={() => { setReview(null); setReviewLoading(false); }}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#131c2e]" onClick={e => e.stopPropagation()}>
            {reviewLoading ? (
              <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
            ) : review && (
              <>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {tt('admin.s360.reviewTitle')} — {review.attempt.score}/{review.attempt.total_questions}
                  </h3>
                  <button onClick={() => setReview(null)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
                </div>
                <div className="space-y-4">
                  {review.questions.map((q, i) => {
                    const opts = Array.isArray(q.options) ? (q.options as string[]) : [];
                    return (
                      <div key={q.question_id} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
                        <div className="mb-2 flex items-center gap-2">
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            q.is_correct === true ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                            : q.is_correct === false ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400'
                            : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>
                            {q.is_correct === true ? '✓' : q.is_correct === false ? '✗' : '–'} {i + 1}
                          </span>
                          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{q.question}</p>
                        </div>
                        <div className="space-y-1">
                          {opts.map((opt, oi) => (
                            <div key={oi} className={`rounded-lg px-2.5 py-1.5 text-xs ${
                              oi === q.correct_answer ? 'bg-emerald-50 font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
                              : oi === q.selected_option && q.is_correct === false ? 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
                              : 'text-slate-600 dark:text-slate-400'}`}>
                              {String.fromCharCode(65 + oi)}. {opt}
                              {oi === q.correct_answer && ' ✓'}
                              {oi === q.selected_option && q.selected_option !== q.correct_answer && ' ✗'}
                            </div>
                          ))}
                        </div>
                        {q.explanation && (
                          <p className="mt-2 text-[11px] italic text-slate-500 dark:text-slate-400">{q.explanation}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ================= sub-tabs =================

type TFn = (key: TranslationKey) => string;

function groupByUnit(items: import('../../../hooks/useStudent360').ProgressItem[], noUnit: string) {
  const map = new Map<string, typeof items>();
  for (const it of items) {
    const k = it.unit_name || noUnit;
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(it);
  }
  return [...map.entries()];
}

function OverviewTab({ o, tt }: { o: StudentOverview; tt: TFn }) {
  const p = o.profile;
  const s = o.stats;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <StatCard icon={BookOpen} label={tt('admin.s360.statCourses')} value={s.enrollments_active} sub={`${s.enrollments_total} ${tt('admin.s360.statTotal')}`} />
        <StatCard icon={Play} label={tt('admin.s360.statLectures')} value={s.lectures_completed} sub={`${s.lectures_in_progress} ${tt('admin.s360.statInProgress')}`} />
        <StatCard icon={Clock} label={tt('admin.s360.statWatch')} value={fmtDuration(s.watch_seconds)} />
        <StatCard icon={BrainCircuit} label={tt('admin.s360.statQuizzes')} value={s.quizzes_taken} sub={s.avg_quiz_score != null ? `avg ${s.avg_quiz_score}%` : undefined} />
        <StatCard icon={FileText} label={tt('admin.s360.statFiles')} value={s.files_opened} />
        <StatCard icon={Calendar} label={tt('admin.s360.statLastActivity')} value={fmtDate(s.last_activity_at)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#131c2e]">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <User className="h-3.5 w-3.5" /> {tt('admin.s360.profileInfo')}
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <InfoRow icon={User} label={tt('admin.s360.name')} value={`${p.first_name} ${p.last_name}`.trim() || '—'} />
          <InfoRow icon={Mail} label={tt('admin.s360.email')} value={p.email} ltr />
          <InfoRow icon={Phone} label={tt('admin.s360.phone')} value={p.student_phone || '—'} ltr />
          <InfoRow icon={Phone} label={tt('admin.s360.parentPhone')} value={p.parent_phone || '—'} ltr />
          <InfoRow icon={GraduationCap} label={tt('admin.s360.level')} value={p.academic_level || p.secondary_level || '—'} />
          <InfoRow icon={Calendar} label={tt('admin.s360.registered')} value={fmtDate(p.registered_at)} />
          <InfoRow icon={Clock} label={tt('admin.s360.lastLogin')} value={fmtDate(p.last_sign_in_at)} />
          <InfoRow icon={ShieldCheck} label={tt('admin.s360.emailConfirmed')} value={p.email_confirmed ? '✓' : '✗'} />
        </dl>
      </div>

      {o.account.aura_paused_until && new Date(o.account.aura_paused_until) > new Date() && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <Flag className="h-4 w-4" /> AuraAI paused until {fmtDate(o.account.aura_paused_until)}
        </div>
      )}
      {o.account.aura_flags_count > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <AlertTriangle className="h-4 w-4" /> {o.account.aura_flags_count} AuraAI flag(s) — review in AuraAI admin tab
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, ltr }: { icon: React.ElementType; label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className="text-xs text-slate-500 dark:text-slate-400">{label}:</span>
      <span className={`truncate text-sm font-semibold text-slate-700 dark:text-slate-200 ${ltr ? 'font-mono' : ''}`} dir={ltr ? 'ltr' : undefined}>{value}</span>
    </div>
  );
}

function CoursesTab({ progress, tt, confirmUnenroll, setConfirmUnenroll, onUnenroll, busy }: {
  progress: StudentProgress | null; tt: TFn;
  confirmUnenroll: string | null; setConfirmUnenroll: (v: string | null) => void;
  onUnenroll: (courseId: string) => void; busy: boolean;
}) {
  if (!progress || progress.courses.length === 0) return <Empty text={tt('admin.s360.emptyCourses')} />;
  return (
    <div className="space-y-3">
      {progress.courses.map(c => {
        const pct = c.total_count ? Math.round((c.completed_count / c.total_count) * 100) : 0;
        const confirming = confirmUnenroll === c.course_id;
        return (
          <div key={c.enrollment_id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#131c2e]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{c.course_title}</h4>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {tt('admin.s360.enrolledAt')} {fmtDate(c.enrolled_at)} · {c.completed_count}/{c.total_count} {tt('admin.s360.itemsDone')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  c.status === 'active' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                  : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>
                  {c.status}
                </span>
                {c.status === 'active' && (confirming ? (
                  <>
                    <button onClick={() => onUnenroll(c.course_id)} disabled={busy}
                      className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white">{tt('admin.s360.confirmYes')}</button>
                    <button onClick={() => setConfirmUnenroll(null)} className="text-[11px] font-semibold text-slate-400">{tt('admin.s360.cancel')}</button>
                  </>
                ) : (
                  <button onClick={() => setConfirmUnenroll(c.course_id)}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400">
                    {tt('admin.s360.unenroll')}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-right text-[11px] font-bold text-slate-500">{pct}%</p>
          </div>
        );
      })}
    </div>
  );
}

function ProgressTab({ progress, tt }: { progress: StudentProgress | null; tt: TFn }) {
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  if (!progress || progress.courses.length === 0) return <Empty text={tt('admin.s360.emptyProgress')} />;
  return (
    <div className="space-y-3">
      {progress.courses.map(c => {
        const open = openCourse === c.enrollment_id;
        const pct = c.total_count ? Math.round((c.completed_count / c.total_count) * 100) : 0;
        // group items by unit_name preserving order (plain fn — no hooks in loop)
        const units = groupByUnit(c.items, tt('admin.s360.noUnit'));
        return (
          <div key={c.enrollment_id} className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131c2e]">
            <button onClick={() => setOpenCourse(open ? null : c.enrollment_id)}
              className="flex w-full items-center justify-between px-4 py-3 text-start">
              <div>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{c.course_title}</p>
                <p className="text-[11px] text-slate-400">{pct}% · {c.completed_count}/{c.total_count}</p>
              </div>
              <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${open ? 'rotate-90' : ''}`} />
            </button>
            {open && (
              <div className="border-t border-slate-100 px-4 py-3 dark:border-white/10">
                {units.map(([unit, items]) => (
                  <div key={unit} className="mb-3">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">{unit}</p>
                    <div className="space-y-1">
                      {items.map(it => (
                        <div key={`${it.kind}-${it.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                          {it.kind === 'video' ? <Play className="h-3.5 w-3.5 text-blue-500" />
                            : it.kind === 'summary' ? <FileText className="h-3.5 w-3.5 text-emerald-500" />
                            : <Download className="h-3.5 w-3.5 text-slate-400" />}
                          <span className={`flex-1 truncate ${it.is_completed ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}`}>{it.title}</span>
                          {it.kind !== 'file' && it.progress_percentage > 0 && !it.is_completed && (
                            <span className="text-[10px] text-amber-600">{it.progress_percentage}%</span>
                          )}
                          <span className={`text-[10px] font-bold ${it.is_completed ? 'text-emerald-600' : 'text-slate-400'}`}>
                            {it.is_completed ? '✓' : it.kind === 'file' ? (it.progress_percentage > 0 ? '✓' : '–') : `${it.progress_percentage}%`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function QuizzesTab({ progress, tt, onReview }: {
  progress: StudentProgress | null; tt: TFn; onReview: (attemptId: string) => void;
}) {
  if (!progress || progress.quiz_attempts.length === 0) return <Empty text={tt('admin.s360.emptyQuizzes')} />;
  const pcts = progress.quiz_attempts.map(a => a.percentage);
  const avg = Math.round(pcts.reduce((s, v) => s + v, 0) / pcts.length);
  const best = Math.max(...pcts);
  const worst = Math.min(...pcts);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <StatCard icon={BrainCircuit} label={tt('admin.s360.quizAvg')} value={`${avg}%`} />
        <StatCard icon={Award} label={tt('admin.s360.quizBest')} value={`${best}%`} />
        <StatCard icon={AlertTriangle} label={tt('admin.s360.quizWorst')} value={`${worst}%`} />
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#131c2e]">
        {progress.quiz_attempts.map(a => (
          <button key={a.attempt_id} onClick={() => onReview(a.attempt_id)}
            className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-start last:border-0 hover:bg-slate-50 dark:border-white/5 dark:hover:bg-white/[0.03]">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">{a.quiz_title || a.quiz_id.slice(0, 8)}</p>
              <p className="text-[10px] text-slate-400">
                {tt('admin.s360.attempt')} #{a.attempt_no}/{a.attempts_for_quiz} · {fmtDate(a.finished_at)} · {a.time_taken_seconds ? `${Math.round(a.time_taken_seconds / 60)}min` : '—'}
              </p>
            </div>
            <span className={`rounded-lg px-2 py-1 text-xs font-bold ${
              a.percentage >= 60 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              : 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400'}`}>
              {a.score}/{a.total_questions} ({a.percentage}%)
            </span>
            <Eye className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>
    </div>
  );
}

function AuraTab({ o, tt }: { o: StudentOverview; tt: TFn }) {
  const a = o.aura;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={MessageCircle} label={tt('admin.s360.auraSessions')} value={a.tutor_sessions} sub={`${a.tutor_sessions_completed} ${tt('admin.s360.auraCompleted')}`} />
        <StatCard icon={Award} label={tt('admin.s360.auraVerdicts')} value={a.verdicts} sub={`${a.badges_awarded} ${tt('admin.s360.auraBadges')}`} />
        <StatCard icon={MessageCircle} label={tt('admin.s360.auraFreeChats')} value={a.free_conversations} sub={`${a.free_messages} ${tt('admin.s360.auraFreeMsgs')}`} />
        <StatCard icon={Flag} label={tt('admin.s360.auraFlags')} value={a.flags_count} />
      </div>
      <p className="text-[11px] text-slate-400">{tt('admin.s360.auraPrivacy')}</p>
      {(o.account.aura_flags_count > 0 || o.account.aura_paused_until) && (
        <a href="/admin?tab=student_bans" className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 hover:underline">
          <Flag className="h-3.5 w-3.5" /> {tt('admin.s360.reviewFlags')}
        </a>
      )}
    </div>
  );
}

function ActivityTab({ o, tt }: { o: StudentOverview; tt: TFn }) {
  if (!o.recent_activity.length) return <Empty text={tt('admin.s360.emptyActivity')} />;
  const kindIcon: Record<string, React.ElementType> = {
    enrollment: BookOpen, quiz: BrainCircuit, lecture: Play, analytics: ActivityIcon,
  };
  return (
    <div className="relative space-y-0 border-s-2 border-slate-200 ps-4 dark:border-white/10">
      {o.recent_activity.map((ev, i) => {
        const Icon = kindIcon[ev.kind] || Clock;
        const [prefix, ...rest] = (ev.label || '').split(':');
        return (
          <div key={i} className="relative pb-4">
            <span className="absolute -start-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white dark:bg-[#131c2e]">
              <Icon className="h-3 w-3 text-amber-500" />
            </span>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {prefix}{rest.length ? `: ${rest.join(':')}` : ''}
            </p>
            <p className="text-[10px] text-slate-400">
              {fmtDate(ev.at)}{ev.detail ? ` · ${ev.detail}` : ''}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function ActivityIcon(props: React.SVGProps<SVGSVGElement>) {
  return <Clock {...props} />;
}

function NotesTab({ notes, tt, newNote, setNewNote, onAdd, editingNoteId, setEditingNoteId, editingNoteText, setEditingNoteText, onSaveEdit, onDelete }: {
  notes: AdminStudentNote[]; tt: TFn;
  newNote: string; setNewNote: (v: string) => void; onAdd: () => void;
  editingNoteId: string | null; setEditingNoteId: (v: string | null) => void;
  editingNoteText: string; setEditingNoteText: (v: string) => void;
  onSaveEdit: (id: string) => void; onDelete: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input value={newNote} onChange={e => setNewNote(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && onAdd()}
          placeholder={tt('admin.s360.notePlaceholder')}
          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#131c2e] dark:text-slate-100" />
        <button onClick={onAdd} disabled={!newNote.trim()}
          className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">
          <Plus className="h-3.5 w-3.5" /> {tt('admin.s360.addNote')}
        </button>
      </div>
      {notes.length === 0 && <Empty text={tt('admin.s360.emptyNotes')} />}
      {notes.map(n => (
        <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#131c2e]">
          {editingNoteId === n.id ? (
            <div className="flex gap-2">
              <input value={editingNoteText} onChange={e => setEditingNoteText(e.target.value)} autoFocus
                className="flex-1 rounded-lg border border-slate-200 px-2 py-1 text-sm dark:border-white/10 dark:bg-[#070B18] dark:text-slate-100" />
              <button onClick={() => onSaveEdit(n.id)} className="text-emerald-600"><Check className="h-4 w-4" /></button>
              <button onClick={() => setEditingNoteId(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <>
              <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{n.note}</p>
              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span>{fmtDate(n.created_at)}</span>
                <span className="flex gap-2">
                  <button onClick={() => { setEditingNoteId(n.id); setEditingNoteText(n.note); }} className="hover:text-amber-600"><Pencil className="h-3 w-3" /></button>
                  <button onClick={() => onDelete(n.id)} className="hover:text-red-500"><Trash2 className="h-3 w-3" /></button>
                </span>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
