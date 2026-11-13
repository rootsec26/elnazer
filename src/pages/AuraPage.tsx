import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useAura } from '../hooks/useAura';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import {
  Sparkles, Send, Loader2, User, GraduationCap, MessageCircle,
  BookOpen, ArrowLeft, RefreshCw, Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';

type Persona = 'peer' | 'examiner';
type Mode = 'english_only' | 'arabic_assist';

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
      <div className="min-h-[calc(100vh-5rem)] flex flex-col bg-background">
        {/* Chat header */}
        <div className="border-b border-border bg-card/60 backdrop-blur px-4 py-3 flex items-center justify-between gap-3 sticky top-20 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={resetSession}
              className="p-2 rounded-xl border border-border text-muted-foreground hover:bg-muted transition shrink-0"
              title={t.back}
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            </button>
            <div className="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-foreground truncate">Aura</p>
              <p className="text-xs text-muted-foreground truncate">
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
            <Button variant="outline" size="sm" onClick={resetSession} className="border-border text-muted-foreground">
              {t.newSession}
            </Button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {loadingHistory ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-violet-500" />
                {t.thinking}
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    m.role === 'user'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                      : 'bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400'
                  }`}>
                    {m.role === 'user' ? <User className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-amber-500/10 border border-amber-200/60 dark:border-amber-500/30 text-foreground rounded-tr-md'
                      : 'bg-card border border-border text-foreground rounded-tl-md shadow-sm'
                  }`}>
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex gap-3">
                <div className="w-9 h-9 rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="bg-card border border-border rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-violet-500" />
                    {session?.status === 'active' ? t.thinking : t.verdictPending}
                  </span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Input */}
        <div className="border-t border-border bg-card/80 backdrop-blur px-4 py-3 sticky bottom-0">
          <div className="max-w-3xl mx-auto flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
              placeholder={canType ? t.inputPlaceholder : t.inputDisabled}
              disabled={!canType || sending}
              maxLength={1500}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-400/40 focus:border-violet-400 transition disabled:opacity-60"
            />
            <Button
              onClick={handleSend}
              disabled={!canType || sending || !input.trim()}
              className="bg-violet-600 hover:bg-violet-700 text-white px-4"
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
    <div className="min-h-[calc(100vh-5rem)] bg-background px-4 py-10">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-black text-foreground">{t.title}</h1>
          <p className="text-muted-foreground max-w-xl mx-auto">{t.subtitle}</p>
        </div>

        {/* Lesson picker */}
        <Card className="border-border bg-card">
          <CardContent className="p-6 space-y-4">
            <h2 className="font-bold text-foreground flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-violet-500" />
              {t.chooseLesson}
            </h2>
            {lessonsLoading ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" /> {t.thinking}
              </div>
            ) : lessons.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">{t.noLessons}</p>
            ) : (
              <div className="grid gap-2">
                {lessons.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setSelectedLesson(l.id)}
                    className={`w-full text-start p-4 rounded-2xl border transition flex items-center justify-between gap-3 ${
                      selectedLesson === l.id
                        ? 'border-violet-400 bg-violet-50 dark:bg-violet-500/10 ring-2 ring-violet-400/30'
                        : 'border-border bg-background hover:border-violet-300 dark:hover:border-violet-500/40'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-foreground">{l.title}</p>
                      <p className="text-xs text-muted-foreground capitalize">{l.level.replace(/_/g, ' ')}</p>
                    </div>
                    {selectedLesson === l.id && <Sparkles className="w-5 h-5 text-violet-500 shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Persona + mode */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Card className="border-border bg-card">
            <CardContent className="p-6 space-y-4">
              <h2 className="font-bold text-foreground">{t.personaLabel}</h2>
              {([
                { value: 'peer' as Persona, label: t.peer, desc: t.peerDesc, icon: MessageCircle },
                { value: 'examiner' as Persona, label: t.examiner, desc: t.examinerDesc, icon: GraduationCap },
              ]).map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPersona(p.value)}
                  className={`w-full text-start p-4 rounded-2xl border transition ${
                    persona === p.value
                      ? 'border-violet-400 bg-violet-50 dark:bg-violet-500/10'
                      : 'border-border bg-background hover:border-violet-300 dark:hover:border-violet-500/40'
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <p.icon className="w-4 h-4 text-violet-500" />
                    {p.label}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{p.desc}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border bg-card">
            <CardContent className="p-6 space-y-4">
              <h2 className="font-bold text-foreground">{t.modeLabel}</h2>
              <div className="space-y-2">
                {([
                  { value: 'english_only' as Mode, label: t.englishOnly },
                  { value: 'arabic_assist' as Mode, label: t.arabicAssist },
                ]).map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMode(m.value)}
                    className={`w-full text-start px-4 py-3 rounded-2xl border text-sm font-semibold transition ${
                      mode === m.value
                        ? 'border-violet-400 bg-violet-50 dark:bg-violet-500/10 text-foreground'
                        : 'border-border bg-background text-muted-foreground hover:border-violet-300 dark:hover:border-violet-500/40'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="pt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="w-3.5 h-3.5" />
                {t.maxRounds}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-center">
          <Button
            onClick={handleStart}
            disabled={!selectedLesson || starting || lessonsLoading}
            className="bg-violet-600 hover:bg-violet-700 text-white px-10 py-3 text-base"
          >
            {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {starting ? t.starting : t.start}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AuraPage;
