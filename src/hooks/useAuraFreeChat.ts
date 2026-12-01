import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

export interface FreeConversation {
  id: string;
  title: string;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface FreeChatMessage {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface FreeChatError {
  code: 'rate_limit' | 'daily_limit' | 'paused' | 'disabled' | 'restricted' | 'offline' | 'timeout' | 'upstream' | 'generic';
  retryText?: string;
  detail?: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;
const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1/aura-chat`;
const MAX_MESSAGE_CHARS = 4000;

function mapHttpError(status: number, body: any): FreeChatError['code'] {
  const msg = String(body?.error || '');
  if (status === 429) {
    if (/daily/i.test(msg)) return 'daily_limit';
    return 'rate_limit';
  }
  if (status === 403) {
    if (body?.code === 'aura_not_eligible') return 'restricted';
    if (/paused/i.test(msg)) return 'paused';
    return 'restricted';
  }
  if (status === 503) return 'disabled';
  return 'generic';
}

async function readSseStream(
  response: Response,
  onEvent: (ev: any) => void,
): Promise<void> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('no_stream');
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    // SSE frames are separated by a blank line
    let idx: number;
    while ((idx = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      for (const line of frame.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) continue; // ping/comment
        if (trimmed.startsWith('data:')) {
          const payload = trimmed.slice(5).trim();
          if (!payload) continue;
          try { onEvent(JSON.parse(payload)); } catch { /* skip malformed */ }
        }
      }
    }
  }
}

export function useAuraFreeChat(initialConversationId?: string | null) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<FreeConversation[]>([]);
  const [conversationsLoading, setConversationsLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<FreeChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [pendingUserText, setPendingUserText] = useState<string | null>(null);
  const [streamText, setStreamText] = useState('');
  const [error, setError] = useState<FreeChatError | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeIdRef = useRef<string | null>(activeId);
  activeIdRef.current = activeId;

  const loadConversations = useCallback(async () => {
    if (!user) return;
    setConversationsLoading(true);
    const { data, error: err } = await supabase
      .from('aura_free_conversations')
      .select('id, title, archived, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(100);
    if (!err && data) setConversations(data as FreeConversation[]);
    setConversationsLoading(false);
  }, [user]);

  useEffect(() => { loadConversations(); }, [loadConversations]);

  const loadMessages = useCallback(async (conversationId: string) => {
    setMessagesLoading(true);
    const { data, error: err } = await supabase
      .from('aura_free_messages')
      .select('id, conversation_id, user_id, role, content, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (!err && data) setMessages(data as FreeChatMessage[]);
    setMessagesLoading(false);
  }, []);

  // Load messages whenever the active conversation changes
  useEffect(() => {
    if (activeId) loadMessages(activeId);
    else setMessages([]);
  }, [activeId, loadMessages]);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setPendingUserText(null);
    setStreamText('');
    setError(null);
    setGenerating(false);
  }, []);

  const openConversation = useCallback((id: string) => {
    if (generating) abortRef.current?.abort();
    setActiveId(id);
    setPendingUserText(null);
    setStreamText('');
    setError(null);
  }, [generating]);

  const send = useCallback(async (rawText: string) => {
    const text = rawText.trim();
    if (!text || text.length > MAX_MESSAGE_CHARS || generating) return;
    setError(null);
    setGenerating(true);
    setPendingUserText(text);
    setStreamText('');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw Object.assign(new Error('no_session'), { code: 'restricted' });

      const res = await fetch(FUNCTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'free_send',
          conversation_id: activeIdRef.current || undefined,
          message: text,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        let body: any = {};
        try { body = await res.json(); } catch { /* ignore */ }
        throw Object.assign(new Error('http_error'), {
          code: mapHttpError(res.status, body),
          status: res.status,
          detail: typeof body?.error === 'string' && body.error ? body.error : undefined,
        });
      }

      let convId = activeIdRef.current;
      let assistantDone = false;
      await readSseStream(res, (ev) => {
        if (ev?.type === 'meta' && ev.conversation_id) {
          convId = ev.conversation_id;
          if (!activeIdRef.current) {
            setActiveId(ev.conversation_id);
            // Optimistically list the new conversation; real title arrives on reload
            setConversations(prev => prev.some(c => c.id === ev.conversation_id)
              ? prev
              : [{ id: ev.conversation_id, title: text.slice(0, 40), archived: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as FreeConversation, ...prev]);
          }
        } else if (ev?.type === 'delta' && typeof ev.text === 'string') {
          setStreamText(prev => prev + ev.text);
        } else if (ev?.type === 'done') {
          assistantDone = true;
        } else if (ev?.type === 'error') {
          const code = ev.code === 'timeout' ? 'timeout' : 'upstream';
          setError({ code, retryText: text });
        }
      });

      // Sync truth from DB (persisted user + assistant rows)
      if (convId) {
        await loadMessages(convId);
        loadConversations();
      }
      if (!assistantDone && !error) {
        // Stream ended without done — surface as upstream unless we already errored
        setError(prev => prev || { code: 'upstream', retryText: text });
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        // Client stopped reading; the server may still finish + persist.
        // Reload shortly after to pick up the completed reply.
        const cid = activeIdRef.current;
        if (cid) {
          setTimeout(() => loadMessages(cid), 1500);
          setTimeout(() => loadMessages(cid), 6000);
        }
      } else if (err?.message === 'Failed to fetch' || err?.name === 'TypeError') {
        // Genuine network failure OR a CORS block (browser masks both as
        // TypeError). Log everything we know so production issues are
        // diagnosable from devtools instead of guessed.
        console.error('AuraAI free chat network failure:', {
          url: FUNCTIONS_URL,
          message: err?.message,
          cause: err?.cause?.message || String(err?.cause || ''),
        });
        setError({ code: 'offline', retryText: text });
      } else {
        const code = (err as any)?.code as FreeChatError['code'] | undefined;
        const detail = (err as any)?.detail as string | undefined;
        console.error('AuraAI free chat error:', {
          code, status: (err as any)?.status, detail, message: err?.message,
        });
        setError({ code: code || 'generic', retryText: text, detail });
      }
    } finally {
      setGenerating(false);
      setPendingUserText(null);
      setStreamText('');
      abortRef.current = null;
    }
  }, [generating, loadConversations, loadMessages]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const retry = useCallback(() => {
    if (error?.retryText) send(error.retryText);
  }, [error, send]);

  const regenerate = useCallback(() => {
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (lastUser && !generating) send(lastUser.content);
  }, [messages, generating, send]);

  const rename = useCallback(async (id: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const { error: err } = await supabase.functions.invoke('aura-chat', {
      body: { action: 'free_rename', conversation_id: id, title: clean },
    });
    if (!err) {
      setConversations(prev => prev.map(c => c.id === id ? { ...c, title: clean } : c));
    }
  }, []);

  const remove = useCallback(async (id: string) => {
    const { error: err } = await supabase.functions.invoke('aura-chat', {
      body: { action: 'free_delete', conversation_id: id },
    });
    if (!err) {
      setConversations(prev => prev.filter(c => c.id !== id));
      if (activeIdRef.current === id) newChat();
    }
  }, [newChat]);

  return {
    conversations,
    conversationsLoading,
    activeId,
    messages,
    messagesLoading,
    generating,
    pendingUserText,
    streamText,
    error,
    maxMessageChars: MAX_MESSAGE_CHARS,
    send,
    stop,
    retry,
    regenerate,
    rename,
    remove,
    newChat,
    openConversation,
    loadConversations,
  };
}
