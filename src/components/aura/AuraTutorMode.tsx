import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAura, AuraVerdict } from '../../hooks/useAura';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import AuraMark from '../AuraMark';
import { BRAND } from '../../lib/brand';
import {
  Send, Loader2, User, GraduationCap, MessageCircle,
  BookOpen, ArrowLeft, RefreshCw, Clock, Check, Award, Target,
  Mic, Square, Volume2, Printer, History, Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';

type Persona = 'peer' | 'examiner';
type Mode = 'english_only' | 'arabic_assist';

// Scoped warm palette — CSS vars defined under .aura-theme in index.css
const AURA_CARD = 'bg-[var(--aura-card)] border-[var(--aura-card-border)]';
const AURA_TEXT = 'text-[var(--aura-text)]';
const AURA_MUTED = 'text-[var(--aura-muted)]';
const AURA_ACCENT = 'text-[var(--aura-accent)]';
const AURA_SELECTED = 'border-[var(--aura-accent)] bg-[var(--aura-accent-soft)] ring-2 ring-[var(--aura-ring)]';
const AURA_IDLE = 'border-[var(--aura-card-border)] bg-[var(--aura-card)] hover:border-[var(--aura-accent-line)]';

const TypingDots: React.FC = () => (
  <span className="aura-typing-dots" aria-hidden="true">
    <span /><span /><span />
  </span>
);

const SCORE_DIMS: { key: keyof AuraVerdict['scores']; labelKey: string }[] = [
  { key: 'accuracy', labelKey: 'aura.dimAccuracy' },
  { key: 'simplicity', labelKey: 'aura.dimSimplicity' },
  { key: 'defense', labelKey: 'aura.dimDefense' },
  { key: 'examples', labelKey: 'aura.dimExamples' },
  { key: 'language_quality', labelKey: 'aura.dimLanguage' },
];

const REASON_KEYS: Record<string, string> = {
  overall_below_80: 'aura.reasonOverall',
  accuracy_below_75: 'aura.reasonAccuracy',
  unresolved_critical: 'aura.reasonCritical',
  insufficient_rounds: 'aura.reasonRounds',
  insufficient_words: 'aura.reasonWords',
};

const ScoreRing: React.FC<{ value: number }> = ({ value }) => {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value)) / 100;
  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--aura-card-border)" strokeWidth="10" />
        <circle
          cx="60" cy="60" r={r} fill="none"
          stroke="var(--aura-accent)" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          className="aura-ring-fill"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="aura-serif text-3xl font-black" style={{ color: 'var(--aura-text)' }}>{Math.round(value)}</span>
        <span className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--aura-muted)' }}>/ 100</span>
      </div>
    </div>
  );
};

export const AuraTutorMode: React.FC = () => {
  const { t: tt } = useLanguage();
  const {
    eligible, eligibilityLoading,
    lessons, lessonsLoading, session, messages, sending, loadingHistory,
    verdict, verdictLoading,
    startSession, sendMessage, getVerdict, resetSession, transcribe,
  } = useAura();
  const [searchParams] = useSearchParams();

  const [selectedLesson, setSelectedLesson] = useState<string | null>(null);
  const [persona, setPersona] = useState<Persona>('peer');
  const [mode, setMode] = useState<Mode>('english_only');
  const [input, setInput] = useState('');
  const [starting, setStarting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // ---- voice input state ----
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [ttsOn, setTtsOn] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Preselect lesson from ?lesson= (admin "Preview as student")
  useEffect(() => {
    const preset = searchParams.get('lesson');
    if (preset && lessons.some(l => l.id === preset)) setSelectedLesson(preset);
  }, [searchParams, lessons]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const t = {
    title: tt('aura.title'),
    subtitle: tt('aura.subtitle'),
    chooseLesson: tt('aura.chooseLesson'),
    noLessons: tt('aura.noLessons'),
    personaLabel: tt('aura.personaLabel'),
    peer: tt('aura.peer'),
    peerDesc: tt('aura.peerDesc'),
    examiner: tt('aura.examiner'),
    examinerDesc: tt('aura.examinerDesc'),
    modeLabel: tt('aura.modeLabel'),
    englishOnly: tt('aura.englishOnly'),
    arabicAssist: tt('aura.arabicAssist'),
    start: tt('aura.start'),
    starting: tt('aura.starting'),
    newSession: tt('aura.newSession'),
    inputPlaceholder: tt('aura.inputPlaceholder'),
    send: tt('aura.send'),
    thinking: tt('aura.thinking'),
    verdictPending: tt('aura.verdictPending'),
    round: (n: number) => `${tt('aura.round')} ${n}`,
    inputDisabled: tt('aura.inputDisabled'),
    back: tt('aura.back'),
    statusActive: tt('aura.statusActive'),
    statusVerdict: tt('aura.statusVerdict'),
    maxRounds: tt('aura.maxRounds'),
    resumed: tt('aura.resumed'),
    getResult: tt('aura.getResult'),
    gettingResult: tt('aura.gettingResult'),
    resultTitle: tt('aura.resultTitle'),
    overallScore: tt('aura.overallScore'),
    strengths: tt('aura.strengths'),
    gapsToImprove: tt('aura.gapsToImprove'),
    improvementPlan: tt('aura.improvementPlan'),
    modelAnswer: tt('aura.modelAnswer'),
    badgeEarned: tt('aura.badgeEarned'),
    badgeNotEarned: tt('aura.badgeNotEarned'),
    previewNote: tt('aura.previewNote'),
    tryAgain: tt('aura.tryAgain'),
    viewBadges: tt('aura.viewBadges'),
  };

  const handleStart = async () => {
    if (!selectedLesson || starting) return;
    setStarting(true);
    try {
      const res = await startSession(selectedLesson, persona, mode);
      if (!res) return;
      if (res.resumed) toast.success(t.resumed);
    } finally {
      setStarting(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || sending || !session || session.status !== 'active') return;
    const text = input;
    setInput('');
    await sendMessage(text);
  };

  const canType = !!session && session.status === 'active';

  // ---------- voice input (Phase 4a) ----------
  const blobToBase64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });

  const startRecording = async () => {
    // One-time privacy notice
    if (!localStorage.getItem('aura_voice_notice')) {
      const ok = window.confirm(tt('aura.voicePrivacy'));
      if (!ok) return;
      localStorage.setItem('aura_voice_notice', '1');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const rec = new MediaRecorder(stream, { mimeType: mime });
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach(tr => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size < 100) { setRecording(false); return; }
        setTranscribing(true);
        try {
          const b64 = await blobToBase64(blob);
          const transcript = await transcribe(b64, mime);
          if (transcript) setInput(prev => (prev ? prev + ' ' : '') + transcript);
        } finally {
          setTranscribing(false);
          setRecording(false);
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds(s => {
          if (s >= 59) { stopRecording(); return s; }
          return s + 1;
        });
      }, 1000);
    } catch {
      toast.error(tt('aura.voiceDenied'));
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) { clearInterval(recordTimerRef.current); recordTimerRef.current = null; }
    mediaRecorderRef.current?.stop();
  };

  // ---------- TTS (browser speechSynthesis, off by default) ----------
  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };
  useEffect(() => {
    if (!ttsOn) { window.speechSynthesis?.cancel(); return; }
    const last = [...messages].reverse().find(m => m.role === 'assistant');
    if (last) speak(last.content);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, ttsOn]);

  // ---------- print ----------
  const printReport = () => window.print();

  // ---------- Step 2b: verdict results ----------
  if (session && verdict) {
    const reasonText = (code: string) => tt((REASON_KEYS[code] || 'aura.reasonOverall') as any);
    const dimLabel = (key: keyof AuraVerdict['scores']) =>
      tt(SCORE_DIMS.find(d => d.key === key)!.labelKey as any);
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-10">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center gap-3">
            <button
              onClick={resetSession}
              className={`p-2 rounded-xl border ${AURA_IDLE} ${AURA_MUTED} transition shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)]`}
              title={t.back}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div>
              <h1 className="aura-serif text-2xl font-black" style={{ color: 'var(--aura-text)' }}>{t.resultTitle}</h1>
              <p className={`text-sm ${AURA_MUTED}`}>{t.round(session.round_count)}</p>
            </div>
          </div>

          {/* Badge celebration / status */}
          {verdict.badge_newly_awarded ? (
            <div className="aura-badge-pop rounded-3xl border p-6 flex items-center gap-4"
              style={{ borderColor: 'var(--aura-accent-line)', background: 'var(--aura-accent-soft)' }}>
              <div className="w-14 h-14 rounded-2xl bg-[var(--aura-accent)] text-white flex items-center justify-center shrink-0">
                <Award className="w-7 h-7" />
              </div>
              <div>
                <p className="font-bold aura-serif" style={{ color: 'var(--aura-text)' }}>{t.badgeEarned}</p>
                <p className={`text-sm ${AURA_MUTED}`}>{t.viewBadges}</p>
              </div>
            </div>
          ) : (
            <div className={`rounded-3xl border ${AURA_CARD} p-5`}>
              <p className={`font-semibold ${AURA_TEXT}`}>{t.badgeNotEarned}</p>
              {verdict.preview && (
                <p className={`text-sm mt-1 ${AURA_MUTED}`}>{t.previewNote}</p>
              )}
              {verdict.reasons.length > 0 && (
                <ul className={`mt-2 space-y-1 text-sm ${AURA_MUTED}`}>
                  {verdict.reasons.map(r => <li key={r}>• {reasonText(r)}</li>)}
                </ul>
              )}
            </div>
          )}

          {/* Score ring + bars */}
          <div className={`rounded-3xl border ${AURA_CARD} p-6 flex flex-col sm:flex-row items-center gap-6`}>
            <div className="text-center space-y-2">
              <ScoreRing value={verdict.overall} />
              <p className={`text-xs font-semibold uppercase tracking-wide ${AURA_MUTED}`}>{t.overallScore}</p>
            </div>
            <div className="flex-1 w-full space-y-3">
              {SCORE_DIMS.map(d => {
                const v = verdict.scores[d.key] ?? 0;
                return (
                  <div key={d.key}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className={`font-medium ${AURA_TEXT}`}>{dimLabel(d.key)}</span>
                      <span className={AURA_MUTED}>{v}</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--aura-card-border)' }}>
                      <div
                        className="h-full rounded-full aura-bar-fill"
                        style={{ width: `${v}%`, background: 'var(--aura-accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Lists */}
          <div className="grid sm:grid-cols-2 gap-4">
            {verdict.strengths.length > 0 && (
              <section className={`rounded-3xl border ${AURA_CARD} p-5 space-y-2`}>
                <h3 className={`font-bold aura-serif ${AURA_TEXT} flex items-center gap-2`}>
                  <Target className="w-4 h-4" style={{ color: 'var(--aura-accent)' }} /> {t.strengths}
                </h3>
                <ul className={`text-sm space-y-1 ${AURA_MUTED}`}>
                  {verdict.strengths.map((s, i) => <li key={i}>• {s}</li>)}
                </ul>
              </section>
            )}
            {verdict.gaps.length > 0 && (
              <section className={`rounded-3xl border ${AURA_CARD} p-5 space-y-2`}>
                <h3 className={`font-bold aura-serif ${AURA_TEXT}`}>{t.gapsToImprove}</h3>
                <ul className={`text-sm space-y-1 ${AURA_MUTED}`}>
                  {verdict.gaps.map((s, i) => <li key={i}>• {s}</li>)}
                </ul>
              </section>
            )}
          </div>

          {verdict.improvement_plan.length > 0 && (
            <section className={`rounded-3xl border ${AURA_CARD} p-5 space-y-2`}>
              <h3 className={`font-bold aura-serif ${AURA_TEXT}`}>{t.improvementPlan}</h3>
              <ol className={`text-sm space-y-1 ${AURA_MUTED} list-decimal ps-5`}>
                {verdict.improvement_plan.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </section>
          )}

          {verdict.model_explanation && (
            <section className={`rounded-3xl border ${AURA_CARD} p-5 space-y-2`}>
              <h3 className={`font-bold aura-serif ${AURA_TEXT}`}>{t.modelAnswer}</h3>
              <p className={`text-sm leading-relaxed whitespace-pre-wrap ${AURA_TEXT}`}>{verdict.model_explanation}</p>
            </section>
          )}

          <div className="flex flex-wrap justify-center gap-3 pb-8">
            <Button onClick={resetSession} className="text-white px-8" style={{ backgroundColor: 'var(--aura-accent-strong)' }}>
              {t.tryAgain}
            </Button>
            <Button variant="outline" onClick={printReport} className={`border-[var(--aura-card-border)] ${AURA_MUTED}`}>
              <Printer className="w-4 h-4 me-1" /> {tt('aura.printReport')}
            </Button>
            <Link to="/gamification">
              <Button variant="outline" className={`border-[var(--aura-card-border)] ${AURA_MUTED}`}>
                {t.viewBadges}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Step 2: chat ----------
  if (session) {
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] flex flex-col">
        {/* Chat header */}
        <div className={`border-b ${AURA_CARD} backdrop-blur px-4 py-3 flex items-center justify-between gap-3 sticky top-20 z-10`}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={resetSession}
              className={`p-2 rounded-xl border ${AURA_IDLE} ${AURA_MUTED} transition shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)]`}
              title={t.back}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-10 h-10 rounded-2xl bg-[var(--aura-accent-soft)] flex items-center justify-center shrink-0">
              <AuraMark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold aura-serif text-[var(--aura-text)] truncate"><span dir="ltr">{BRAND}</span></p>
              <p className={`text-xs ${AURA_MUTED} truncate`}>
                {session.persona === 'examiner' ? t.examiner : t.peer} · {t.round(session.round_count)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setTtsOn(v => !v)}
              title={ttsOn ? tt('aura.ttsOff') : tt('aura.ttsOn')}
              className={`p-2 rounded-xl border ${ttsOn ? AURA_SELECTED : AURA_IDLE} ${AURA_MUTED} transition`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            {ttsOn && (
              <button onClick={() => window.speechSynthesis?.cancel()} title={tt('aura.stopSpeaking')}
                className={`p-2 rounded-xl border ${AURA_IDLE} ${AURA_MUTED} transition`}>
                <Square className="w-3.5 h-3.5" />
              </button>
            )}
            <Link to="/aura/history" title={tt('aura.history')}
              className={`p-2 rounded-xl border ${AURA_IDLE} ${AURA_MUTED} transition`}>
              <History className="w-4 h-4" />
            </Link>
            <Badge className={session.status === 'active'
              ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30'
              : 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30'}>
              {session.status === 'active' ? t.statusActive : t.statusVerdict}
            </Badge>
            <Button variant="outline" size="sm" onClick={resetSession} className={`border-[var(--aura-card-border)] ${AURA_MUTED}`}>
              {t.newSession}
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="max-w-3xl mx-auto space-y-5">
            {loadingHistory ? (
              <div className={`flex items-center justify-center py-12 gap-3 ${AURA_MUTED}`}>
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--aura-accent)' }} />
                {t.thinking}
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    m.role === 'user'
                      ? 'bg-[var(--aura-accent-soft)] text-[var(--aura-accent)]'
                      : 'bg-[var(--aura-card)] border border-[var(--aura-card-border)]'
                  }`}>
                    {m.role === 'user' ? <User className="w-4 h-4" /> : <AuraMark className="w-5 h-5" />}
                  </div>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] text-[var(--aura-text)] rounded-tr-md rtl:rounded-tr-none rtl:rounded-tl-md'
                      : `bg-[var(--aura-card)] border border-[var(--aura-card-border)] text-[var(--aura-text)] rounded-tl-md rtl:rounded-tl-none rtl:rounded-tr-md shadow-sm`
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--aura-card)] border border-[var(--aura-card-border)] flex items-center justify-center shrink-0">
                  <AuraMark className="w-5 h-5" />
                </div>
                <div className={`bg-[var(--aura-card)] border border-[var(--aura-card-border)] rounded-2xl rounded-tl-md rtl:rounded-tl-none rtl:rounded-tr-md px-4 py-3 shadow-sm dark:shadow-none flex items-center gap-2`}>
                  <TypingDots />
                  <span className={`text-sm ${AURA_MUTED}`}>
                    {session?.status === 'active' ? t.thinking : t.verdictPending}
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Input / verdict CTA */}
        <div className={`border-t border-[var(--aura-card-border)] bg-[var(--aura-card)]/80 backdrop-blur px-4 py-3 sticky bottom-0`}>
          <div className="max-w-3xl mx-auto">
            {session.status === 'awaiting_verdict' && (
              <div className="flex flex-col items-center gap-2 pb-2">
                <Button
                  onClick={getVerdict}
                  disabled={verdictLoading}
                  className="text-white px-8"
                  style={{ backgroundColor: 'var(--aura-accent-strong)' }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent)'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent-strong)'; }}
                >
                  {verdictLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                  {verdictLoading ? t.gettingResult : t.getResult}
                </Button>
                <p className={`text-xs ${AURA_MUTED}`}>{t.verdictPending}</p>
              </div>
            )}
            <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={canType ? t.inputPlaceholder : t.inputDisabled}
              disabled={!canType || sending}
              maxLength={1500}
              className={`flex-1 px-4 py-2.5 rounded-xl text-sm border border-[var(--aura-card-border)] bg-[var(--aura-bg)] text-[var(--aura-text)] placeholder:text-[var(--aura-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--aura-ring)] focus:border-[var(--aura-accent)] transition disabled:opacity-60`}
            />
            {canType && (
              <button
                onClick={recording ? stopRecording : startRecording}
                disabled={transcribing}
                title={recording ? tt('aura.stopRecording') : tt('aura.voice')}
                className={`px-3 rounded-xl border transition ${recording ? 'border-red-400 bg-red-50 text-red-600 animate-pulse' : `${AURA_IDLE} ${AURA_MUTED}`}`}
              >
                {transcribing ? <Loader2 className="w-4 h-4 animate-spin" /> : recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}
            <Button
              onClick={handleSend}
              disabled={!canType || sending || !input.trim()}
              className="text-white px-4"
              style={{ backgroundColor: 'var(--aura-accent-strong)' }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent-strong)'; }}
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4 rtl:-scale-x-100" />}
            </Button>
            </div>
            {recording && (
              <p className={`text-center text-xs mt-1 ${AURA_MUTED}`}>
                ● {tt('aura.recording')} {recordSeconds}s / 60s
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Step 1: setup ----------
  if (eligibilityLoading) {
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] flex items-center justify-center">
        <RefreshCw className={`w-6 h-6 animate-spin ${AURA_MUTED}`} />
      </div>
    );
  }

  if (!eligible) {
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-16">
        <div className="max-w-md mx-auto text-center space-y-6">
          <div className="w-16 h-16 rounded-3xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" style={{ color: 'var(--aura-accent)' }} />
          </div>
          <div className="space-y-2">
            <h1 className="aura-serif text-2xl font-black" style={{ color: 'var(--aura-text)' }}>
              {tt('aura.lockedTitle')}
            </h1>
            <p className={AURA_MUTED}>{tt('aura.lockedDesc')}</p>
          </div>
          <Link to="/courses">
            <Button className="text-white px-8" style={{ backgroundColor: 'var(--aura-accent-strong)' }}>
              {tt('aura.lockedCta')}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-10">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] flex items-center justify-center mx-auto">
            <AuraMark className="w-8 h-8" />
          </div>
          <h1 className="aura-serif text-3xl font-black text-[var(--aura-text)]">{t.title}</h1>
          <p className={`${AURA_MUTED} max-w-xl mx-auto`}>{t.subtitle}</p>
          <Link to="/aura/history" className={`inline-flex items-center gap-1.5 text-sm ${AURA_MUTED} hover:${AURA_ACCENT} transition`}>
            <History className="w-4 h-4" /> {tt('aura.history')}
          </Link>
        </div>

        {/* Lesson picker */}
        <section className={`rounded-3xl border ${AURA_CARD} p-6 space-y-4`}>
          <h2 className={`font-bold aura-serif ${AURA_TEXT} flex items-center gap-2`}>
            <BookOpen className="w-5 h-5" style={{ color: 'var(--aura-accent)' }} />
            {t.chooseLesson}
          </h2>
          {lessonsLoading ? (
            <div className={`flex items-center justify-center py-8 gap-2 ${AURA_MUTED}`}>
              <RefreshCw className="w-4 h-4 animate-spin" /> {t.thinking}
            </div>
          ) : lessons.length === 0 ? (
            <p className={`text-sm ${AURA_MUTED} py-6 text-center`}>{t.noLessons}</p>
          ) : (
            <div className="grid gap-2">
              {lessons.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelectedLesson(l.id)}
                  className={`w-full text-start p-4 rounded-2xl border transition flex items-center justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)] ${
                    selectedLesson === l.id ? AURA_SELECTED : AURA_IDLE
                  }`}
                >
                  <div>
                    <p className={`font-semibold ${AURA_TEXT}`}>{l.title}</p>
                    <p className={`text-xs ${AURA_MUTED} capitalize`}>{l.level.replace(/_/g, ' ')}</p>
                  </div>
                  {selectedLesson === l.id && (
                    <span className="w-6 h-6 rounded-full bg-[var(--aura-accent)] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Persona + mode */}
        <div className="grid sm:grid-cols-2 gap-4">
          <section className={`rounded-3xl border ${AURA_CARD} p-6 space-y-4`}>
            <h2 className={`font-bold aura-serif ${AURA_TEXT}`}>{t.personaLabel}</h2>
            {([
              { value: 'peer' as Persona, label: t.peer, desc: t.peerDesc, icon: MessageCircle },
              { value: 'examiner' as Persona, label: t.examiner, desc: t.examinerDesc, icon: GraduationCap },
            ]).map((p) => (
              <button
                key={p.value}
                onClick={() => setPersona(p.value)}
                className={`w-full text-start p-4 rounded-2xl border transition flex items-start justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)] ${
                  persona === p.value ? AURA_SELECTED : AURA_IDLE
                }`}
              >
                <div>
                  <div className={`flex items-center gap-2 font-semibold ${AURA_TEXT}`}>
                    <p.icon className="w-4 h-4 shrink-0" style={{ color: 'var(--aura-accent)' }} />
                    {p.label}
                  </div>
                  <p className={`text-xs ${AURA_MUTED} mt-1`}>{p.desc}</p>
                </div>
                {persona === p.value && (
                  <span className="w-6 h-6 rounded-full bg-[var(--aura-accent)] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            ))}
          </section>

          <section className={`rounded-3xl border ${AURA_CARD} p-6 space-y-4`}>
            <h2 className={`font-bold aura-serif ${AURA_TEXT}`}>{t.modeLabel}</h2>
            <div className="space-y-2">
              {([
                { value: 'english_only' as Mode, label: t.englishOnly },
                { value: 'arabic_assist' as Mode, label: t.arabicAssist },
              ]).map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMode(m.value)}
                  className={`w-full text-start px-4 py-3 rounded-2xl border text-sm font-semibold transition flex items-center justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)] ${
                    mode === m.value
                      ? AURA_SELECTED
                      : `${AURA_IDLE} ${AURA_MUTED}`
                  }`}
                >
                  {m.label}
                  {mode === m.value && (
                    <span className="w-5 h-5 rounded-full bg-[var(--aura-accent)] text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className={`pt-2 flex items-center gap-2 text-xs ${AURA_MUTED}`}>
              <Clock className="w-3.5 h-3.5" />
              {t.maxRounds}
            </div>
          </section>
        </div>

        <div className="flex justify-center">
          <Button
            onClick={handleStart}
            disabled={!selectedLesson || starting || lessonsLoading}
            className="text-white px-10 py-3 text-base"
            style={{ backgroundColor: 'var(--aura-accent-strong)' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'var(--aura-accent-strong)'; }}
          >
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <AuraMark className="w-4 h-4" />}
            {starting ? t.starting : t.start}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AuraTutorMode;
