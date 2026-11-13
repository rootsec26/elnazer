import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAura } from '../hooks/useAura';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import AuraMark from '../components/AuraMark';
import { BRAND } from '../lib/brand';
import {
  Send, Loader2, User, GraduationCap, MessageCircle,
  BookOpen, ArrowLeft, RefreshCw, Clock, Check,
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

export const AuraPage: React.FC = () => {
  const { t: tt } = useLanguage();
  const {
    lessons, lessonsLoading, session, messages, sending, loadingHistory,
    startSession, sendMessage, resetSession,
  } = useAura();

  const [selectedLesson, setSelectedLesson] = useState<string | null>(null);
  const [persona, setPersona] = useState<Persona>('peer');
  const [mode, setMode] = useState<Mode>('english_only');
  const [input, setInput] = useState('');
  const [starting, setStarting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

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
                <div className={`bg-[var(--aura-card)] border border-[var(--aura-card-border)] rounded-2xl rounded-tl-md rtl:rounded-tl-none rtl:rounded-tr-md px-4 py-3 shadow-sm flex items-center gap-2`}>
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

        {/* Input */}
        <div className={`border-t border-[var(--aura-card-border)] bg-[var(--aura-card)]/80 backdrop-blur px-4 py-3 sticky bottom-0`}>
          <div className="max-w-3xl mx-auto flex gap-2">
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
        </div>
      </div>
    );
  }

  // ---------- Step 1: setup ----------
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

export default AuraPage;
