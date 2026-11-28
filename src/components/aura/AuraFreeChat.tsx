import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { useAuraEligibility } from '../../hooks/useAura';
import { useAuraFreeChat, type FreeChatError } from '../../hooks/useAuraFreeChat';
import { supabase } from '../../lib/supabase';
import AuraMark from '../AuraMark';
import { BRAND } from '../../lib/brand';
import { AuraMarkdown, AuraTypingDots, CopyButton, AuraLockedScreen } from './AuraChatShell';
import {
  Send, Square, Loader2, Plus, Menu, X, Pencil, Trash2,
  ArrowDown, Mic, Check, RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';

const AURA_CARD = 'bg-[var(--aura-card)] border-[var(--aura-card-border)]';
const AURA_TEXT = 'text-[var(--aura-text)]';
const AURA_MUTED = 'text-[var(--aura-muted)]';
const AURA_IDLE = 'border-[var(--aura-card-border)] bg-[var(--aura-card)] hover:border-[var(--aura-accent-line)]';
const AURA_SELECTED = 'border-[var(--aura-accent)] bg-[var(--aura-accent-soft)] ring-2 ring-[var(--aura-ring)]';

const ERROR_KEYS: Record<FreeChatError['code'], string> = {
  rate_limit: 'aura.free.errRateLimit',
  daily_limit: 'aura.free.errDaily',
  paused: 'aura.free.errPaused',
  disabled: 'aura.free.errDisabled',
  restricted: 'aura.free.errRestricted',
  offline: 'aura.free.errOffline',
  timeout: 'aura.free.errTimeout',
  upstream: 'aura.free.errUpstream',
  generic: 'aura.free.errGeneric',
};

const blobToBase64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = reject;
  r.readAsDataURL(blob);
});

export const AuraFreeChat: React.FC = () => {
  const { t: tt } = useLanguage();
  const navigate = useNavigate();
  const { conversationId } = useParams<{ conversationId?: string }>();
  const { eligible, eligibilityLoading, access } = useAuraEligibility();
  const chat = useAuraFreeChat(conversationId || null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [input, setInput] = useState('');
  const [atBottom, setAtBottom] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const atBottomRef = useRef(true);

  // Voice input state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Route param -> active conversation
  useEffect(() => {
    if (conversationId && conversationId !== chat.activeId) {
      chat.openConversation(conversationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  // Active conversation -> URL (replace, no history spam)
  useEffect(() => {
    const target = chat.activeId ? `/aura/chat/${chat.activeId}` : '/aura/chat';
    if (window.location.pathname !== target) navigate(target, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat.activeId]);

  // Auto-scroll: stick to bottom while user is near it
  useEffect(() => {
    const el = scrollRef.current;
    if (el && atBottomRef.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [chat.messages, chat.streamText, chat.pendingUserText, chat.generating]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = near;
    setAtBottom(near);
  };

  const scrollToBottom = () => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    atBottomRef.current = true;
    setAtBottom(true);
  };

  // Auto-resize textarea (max ~6 lines)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const canSend = !!input.trim() && !chat.generating && input.length <= chat.maxMessageChars;

  const handleSend = useCallback(() => {
    if (!canSend) return;
    const text = input;
    setInput('');
    chat.send(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSend, input, chat.send]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ---------- voice input (reuses the tutor's transcribe action) ----------
  const startRecording = async () => {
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
          const { data, error: err } = await supabase.functions.invoke('aura-chat', {
            body: { action: 'transcribe', audio_base64: b64, mime_type: mime, mode: 'arabic_assist' },
          });
          if (!err && typeof data?.transcript === 'string' && data.transcript.trim()) {
            setInput(prev => (prev ? prev + ' ' : '') + data.transcript.trim());
          } else {
            toast.error(tt('aura.free.errUpstream'));
          }
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => setRecordSeconds(s => s + 1), 1000);
    } catch {
      toast.error(tt('aura.voiceDenied'));
    }
  };

  const stopRecording = () => {
    if (recordTimerRef.current) { clearInterval(recordTimerRef.current); recordTimerRef.current = null; }
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  useEffect(() => () => {
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  // ---------- conversation list actions ----------
  const submitRename = async (id: string) => {
    await chat.rename(id, editTitle);
    setEditingId(null);
  };

  const suggestions = [
    tt('aura.free.sug1'), tt('aura.free.sug2'), tt('aura.free.sug3'), tt('aura.free.sug4'),
  ];

  const isEmpty = chat.messages.length === 0 && !chat.pendingUserText && !chat.generating;

  // ---------- eligibility gate ----------
  if (eligibilityLoading) {
    return (
      <div className="aura-theme min-h-[calc(100vh-5rem)] flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--aura-muted)]" />
      </div>
    );
  }
  if (!eligible) return <AuraLockedScreen access={access} />;

  // ---------- render ----------
  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <span className="text-sm font-extrabold text-[var(--aura-text)]">{tt('aura.free.chatsTitle')}</span>
        <button
          type="button"
          onClick={() => { chat.newChat(); setSidebarOpen(false); }}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${AURA_SELECTED}`}
        >
          <Plus className="h-3.5 w-3.5" /> {tt('aura.free.newChat')}
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
        {chat.conversationsLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-4 w-4 animate-spin text-[var(--aura-muted)]" /></div>
        ) : chat.conversations.length === 0 ? (
          <p className={`px-3 py-6 text-center text-xs ${AURA_MUTED}`}>{tt('aura.free.chatsEmpty')}</p>
        ) : chat.conversations.map(c => (
          <div
            key={c.id}
            className={`group relative rounded-xl border transition ${chat.activeId === c.id ? AURA_SELECTED : AURA_IDLE}`}
          >
            {editingId === c.id ? (
              <div className="flex items-center gap-1 p-1.5">
                <input
                  autoFocus
                  value={editTitle}
                  onChange={e => setEditTitle(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') submitRename(c.id); if (e.key === 'Escape') setEditingId(null); }}
                  className="w-full rounded-lg border border-[var(--aura-card-border)] bg-[var(--aura-bg)] px-2 py-1 text-xs text-[var(--aura-text)] focus:outline-none"
                />
                <button type="button" onClick={() => submitRename(c.id)} className="p-1 text-[var(--aura-accent)]"><Check className="h-3.5 w-3.5" /></button>
              </div>
            ) : confirmDeleteId === c.id ? (
              <div className="flex items-center gap-1 p-1.5">
                <span className={`flex-1 px-1 text-[11px] font-semibold ${AURA_MUTED}`}>{tt('aura.free.confirmDelete')}</span>
                <button
                  type="button"
                  onClick={() => { chat.remove(c.id); setConfirmDeleteId(null); }}
                  className="rounded-lg bg-red-500/90 px-2 py-1 text-[11px] font-bold text-white"
                >{tt('aura.free.delete')}</button>
                <button type="button" onClick={() => setConfirmDeleteId(null)} className={`px-2 py-1 text-[11px] font-semibold ${AURA_MUTED}`}>{tt('aura.free.cancel')}</button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { chat.openConversation(c.id); setSidebarOpen(false); }}
                  className="w-full px-3 py-2.5 text-start"
                >
                  <span className={`block truncate text-[13px] font-semibold ${AURA_TEXT}`}>
                    {c.title || tt('aura.free.newChat')}
                  </span>
                  <span className={`block text-[10px] ${AURA_MUTED}`}>
                    {new Date(c.updated_at).toLocaleDateString()}
                  </span>
                </button>
                <span className="absolute end-1.5 top-1.5 hidden gap-0.5 group-hover:flex">
                  <button
                    type="button" title={tt('aura.free.rename')}
                    onClick={() => { setEditingId(c.id); setEditTitle(c.title); }}
                    className={`rounded-md p-1 ${AURA_MUTED} hover:text-[var(--aura-text)]`}
                  ><Pencil className="h-3 w-3" /></button>
                  <button
                    type="button" title={tt('aura.free.delete')}
                    onClick={() => setConfirmDeleteId(c.id)}
                    className={`rounded-md p-1 ${AURA_MUTED} hover:text-red-500`}
                  ><Trash2 className="h-3 w-3" /></button>
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="aura-theme flex h-[calc(100vh-5rem)] min-h-[480px] overflow-hidden">
      {/* Desktop sidebar */}
      <aside className={`hidden w-72 shrink-0 border-e ${AURA_CARD} md:block`}>
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className={`absolute inset-y-0 start-0 w-72 max-w-[85vw] border-e ${AURA_CARD} shadow-2xl`}>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className={`absolute end-2 top-3 z-10 rounded-lg p-1.5 ${AURA_MUTED}`}
            ><X className="h-4 w-4" /></button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className={`flex items-center gap-2 border-b px-3 py-2.5 ${AURA_CARD} backdrop-blur`}>
          <button
            type="button" onClick={() => setSidebarOpen(true)}
            className={`rounded-xl border p-2 md:hidden ${AURA_IDLE} ${AURA_MUTED}`}
          ><Menu className="h-4 w-4" /></button>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--aura-accent-soft)]">
            <AuraMark className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-sm font-bold aura-serif ${AURA_TEXT}`}><span dir="ltr">{BRAND}</span></p>
            <p className={`truncate text-[11px] ${AURA_MUTED}`}>
              {chat.generating ? tt('aura.free.generating') : tt('aura.free.subtitle')}
            </p>
          </div>
          <button
            type="button" onClick={chat.newChat}
            className={`hidden items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold sm:flex ${AURA_SELECTED}`}
          ><Plus className="h-3.5 w-3.5" /> {tt('aura.free.newChat')}</button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} onScroll={handleScroll} className="relative flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
            {chat.messagesLoading && chat.messages.length === 0 ? (
              <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--aura-muted)]" /></div>
            ) : isEmpty ? (
              <div className="flex flex-col items-center gap-4 py-14 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)]">
                  <AuraMark className="h-7 w-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className={`aura-serif text-2xl font-black ${AURA_TEXT}`}>{tt('aura.free.emptyTitle')}</h2>
                  <p className={`max-w-md text-sm ${AURA_MUTED}`}>{tt('aura.free.emptySubtitle')}</p>
                </div>
                <div className="grid w-full max-w-lg gap-2 sm:grid-cols-2">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => chat.send(s)}
                      className={`rounded-2xl border px-4 py-3 text-start text-[13px] font-semibold transition ${AURA_IDLE} ${AURA_TEXT}`}
                    >{s}</button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {chat.messages.map(m => (
                  <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {m.role === 'user' ? (
                      <div dir="auto" className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-es-md bg-[var(--aura-accent)] px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-sm">
                        {m.content}
                      </div>
                    ) : (
                      <div className="flex w-full max-w-[92%] gap-2.5">
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--aura-accent-soft)]">
                          <AuraMark className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <AuraMarkdown content={m.content} />
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <CopyButton text={m.content} />
                            {m.id === chat.messages[chat.messages.length - 1]?.id && !chat.generating && (
                              <button
                                type="button" onClick={chat.regenerate} title={tt('aura.free.regenerate')}
                                className={`inline-flex items-center gap-1 rounded-lg border border-[var(--aura-card-border)] bg-[var(--aura-card)] px-2 py-1 text-[11px] font-semibold text-[var(--aura-muted)] transition hover:border-[var(--aura-accent-line)] hover:text-[var(--aura-text)]`}
                              ><RefreshCw className="h-3 w-3" />{tt('aura.free.regenerate')}</button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {chat.pendingUserText && (
                  <div className="flex justify-end">
                    <div dir="auto" className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-es-md bg-[var(--aura-accent)] px-4 py-2.5 text-[15px] leading-relaxed text-white opacity-90">
                      {chat.pendingUserText}
                    </div>
                  </div>
                )}

                {chat.generating && (
                  <div className="flex gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--aura-accent-soft)]">
                      <AuraMark className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1 pt-1">
                      {chat.streamText ? (
                        <AuraMarkdown content={chat.streamText} />
                      ) : (
                        <AuraTypingDots />
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="h-2" />
          </div>

          {/* Scroll-to-bottom button */}
          {!atBottom && (chat.messages.length > 0 || chat.generating) && (
            <button
              type="button" onClick={scrollToBottom}
              className={`absolute bottom-4 end-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-lg transition ${AURA_CARD} ${AURA_TEXT}`}
            ><ArrowDown className="h-4 w-4" /></button>
          )}
        </div>

        {/* Error banner */}
        {chat.error && (
          <div className={`mx-4 mb-2 flex items-center justify-between gap-3 rounded-2xl border border-red-300/60 bg-red-50 px-4 py-2.5 dark:border-red-500/30 dark:bg-red-500/10`}>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-red-700 dark:text-red-300">
                {tt(ERROR_KEYS[chat.error.code] as any)}
              </p>
              {chat.error.detail && (
                <p className="mt-0.5 truncate text-[11px] text-red-600/80 dark:text-red-300/70" dir="auto">
                  {chat.error.detail}
                </p>
              )}
            </div>
            {chat.error.retryText && (
              <button
                type="button" onClick={chat.retry}
                className="shrink-0 rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700"
              >{tt('aura.free.retry')}</button>
            )}
          </div>
        )}

        {/* Composer */}
        <div className={`border-t px-3 pb-3 pt-2.5 ${AURA_CARD}`}>
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              disabled={transcribing || chat.generating}
              title={recording ? tt('aura.stopRecording') : tt('aura.voice')}
              className={`mb-0.5 shrink-0 rounded-xl border p-2.5 transition disabled:opacity-50 ${recording ? 'border-red-400 bg-red-50 text-red-600 animate-pulse dark:bg-red-500/10' : `${AURA_IDLE} ${AURA_MUTED}`}`}
            >
              {transcribing ? <Loader2 className="h-4 w-4 animate-spin" /> : recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <div className="relative flex-1">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={1}
                placeholder={tt('aura.free.placeholder')}
                className={`w-full resize-none rounded-2xl border px-4 py-2.5 text-[15px] leading-relaxed transition focus:outline-none focus:ring-2 focus:ring-[var(--aura-ring)] ${AURA_IDLE} text-[var(--aura-text)] placeholder:text-[var(--aura-muted)]`}
                style={{ maxHeight: 160 }}
              />
              {input.length > chat.maxMessageChars - 200 && (
                <span className={`absolute -top-5 end-2 text-[10px] font-semibold ${input.length > chat.maxMessageChars ? 'text-red-500' : AURA_MUTED}`}>
                  {input.length}/{chat.maxMessageChars}
                </span>
              )}
            </div>
            {chat.generating ? (
              <button
                type="button" onClick={chat.stop}
                title={tt('aura.free.stop')}
                className="mb-0.5 shrink-0 rounded-2xl border border-red-300 bg-red-50 p-2.5 text-red-600 transition hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-400"
              ><Square className="h-4 w-4" /></button>
            ) : (
              <button
                type="button" onClick={handleSend}
                disabled={!canSend}
                title={tt('aura.free.send')}
                className="mb-0.5 shrink-0 rounded-2xl p-2.5 text-white transition enabled:hover:opacity-90 disabled:opacity-40"
                style={{ backgroundColor: 'var(--aura-accent-strong)' }}
              >{transcribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}</button>
            )}
          </div>
          {recording && (
            <p className={`mt-1 text-center text-xs ${AURA_MUTED}`}>
              ● {tt('aura.recording')} {recordSeconds}s
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuraFreeChat;
