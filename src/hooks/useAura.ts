import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import toast from 'react-hot-toast';

export interface AuraLesson {
  id: string;
  title: string;
  level: string;
  is_draft?: boolean;
}

export interface AuraMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface AuraSession {
  id: string;
  lesson_id: string;
  persona: 'peer' | 'examiner';
  mode: 'english_only' | 'arabic_assist';
  status: 'active' | 'awaiting_verdict' | 'completed' | 'abandoned';
  round_count: number;
}

interface StartResult {
  session_id: string;
  status: AuraSession['status'];
  round_count: number;
  opening: string;
  resumed?: boolean;
}

interface SendResult {
  reply_text: string;
  round_count: number;
  status: AuraSession['status'];
}

export interface AuraVerdict {
  verdict_id: string;
  scores: {
    accuracy: number;
    simplicity: number;
    defense: number;
    examples: number;
    language_quality: number;
  };
  overall: number;
  badge_awarded: boolean;
  badge_newly_awarded: boolean;
  preview: boolean | null;
  already_existed?: boolean;
  strengths: string[];
  gaps: string[];
  model_explanation: string;
  improvement_plan: string[];
  reasons: string[];
  unresolved_critical_count?: number;
}

async function invokeAura(body: Record<string, any>): Promise<any> {
  const { data, error } = await supabase.functions.invoke('aura-chat', { body });
  if (error) {
    let payload: any = {};
    try { payload = await (error as any).context?.json?.() ?? {}; } catch { /* ignore */ }
    console.error('AuraAI invoke failed:', {
      status: (error as any).context?.status,
      message: error.message,
      error: payload?.error,
      code: payload?.code,
    });
    const err: any = new Error(payload?.error || error.message || 'Request failed');
    err.status = (error as any).context?.status;
    err.data = payload;
    throw err;
  }
  return data;
}

export interface AuraAccessInfo {
  has_paid_course: boolean;
  account_age_days: number;
  session_count_30d: number;
  can_access: boolean;
}

// AuraAI is gated server-side by the check_auraai_access RPC:
//   1) active paid course enrollment/subscription
//   2) account age >= 30 days AND >= 6 platform opens in the last 30 days
// Staff always pass. This hook is UX only — the edge function re-checks.
export function useAuraEligibility() {
  const { user, isAdmin, isAdminLoading, adminRole } = useAuth();
  const [eligible, setEligible] = useState(false);
  const [eligibilityLoading, setEligibilityLoading] = useState(true);
  const [access, setAccess] = useState<AuraAccessInfo | null>(null);

  useEffect(() => {
    if (isAdminLoading) return;
    const staff = isAdmin || !!adminRole;
    if (!user) {
      setEligible(false);
      setAccess(null);
      setEligibilityLoading(false);
      return;
    }
    if (staff) {
      setEligible(true);
      setAccess(null);
      setEligibilityLoading(false);
      return;
    }
    let cancelled = false;
    setEligibilityLoading(true);
    (async () => {
      const { data, error } = await supabase.rpc('check_auraai_access', { p_user_id: user.id });
      if (cancelled) return;
      if (error) {
        console.error('AuraAI: check_auraai_access failed', error);
        setEligible(false);
        setAccess(null);
      } else {
        const info = (data || null) as AuraAccessInfo | null;
        setAccess(info);
        setEligible(info?.can_access === true);
      }
      setEligibilityLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user, isAdmin, isAdminLoading, adminRole]);

  return { eligible, eligibilityLoading, access };
}

export function useAura() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { eligible, eligibilityLoading, access } = useAuraEligibility();
  const [lessons, setLessons] = useState<AuraLesson[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [session, setSession] = useState<AuraSession | null>(null);
  const [messages, setMessages] = useState<AuraMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [verdict, setVerdict] = useState<AuraVerdict | null>(null);
  const [verdictLoading, setVerdictLoading] = useState(false);

  const loadLessons = useCallback(async () => {
    setLessonsLoading(true);
    try {
      const { data, error } = await supabase.rpc('aura_list_lessons');
      if (error) throw error;
      setLessons((data || []) as AuraLesson[]);
    } catch (err: any) {
      console.error('AuraAI: failed to load lessons', err);
      toast.error(err?.message || 'Failed to load lessons');
    } finally {
      setLessonsLoading(false);
    }
  }, [t]);

  useEffect(() => { loadLessons(); }, [loadLessons]);

  const loadSessionMessages = useCallback(async (sessionId: string) => {
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from('aura_messages')
        .select('id, role, content, created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });
      if (error) throw error;
      setMessages((data || []) as AuraMessage[]);
    } catch (err: any) {
      console.error('AuraAI: failed to load messages', err);
      toast.error(err?.message || 'Failed to load conversation');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const startSession = useCallback(async (
    lessonId: string,
    persona: 'peer' | 'examiner',
    mode: 'english_only' | 'arabic_assist',
  ): Promise<StartResult | null> => {
    try {
      const result = (await invokeAura({ action: 'start', lesson_id: lessonId, persona, mode })) as StartResult;
      setSession({
        id: result.session_id,
        lesson_id: lessonId,
        persona,
        mode,
        status: result.status,
        round_count: result.round_count,
      });
      setMessages([{ id: 'opening', role: 'assistant', content: result.opening, created_at: new Date().toISOString() }]);
      if (!result.resumed) {
        // Reload real messages so the opening row has a proper id/order
        await loadSessionMessages(result.session_id);
      } else {
        await loadSessionMessages(result.session_id);
      }
      return result;
    } catch (err: any) {
      const msg = err?.data?.error || err?.message || 'Failed to start session';
      if (err?.status === 403) {
        toast.error(err?.data?.code === 'aura_not_eligible' ? t('aura.notEligible') : t('aura.restricted'));
      } else if (err?.status === 429) {
        toast.error(t('aura.rateLimited'));
      } else {
        toast.error(msg);
      }
      return null;
    }
  }, [loadSessionMessages, t]);

  const sendMessage = useCallback(async (text: string): Promise<SendResult | null> => {
    if (!session || session.status !== 'active' || sending) return null;
    const trimmed = text.trim();
    if (!trimmed) return null;

    setSending(true);
    // Optimistic user bubble
    const optimistic: AuraMessage = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const result = (await invokeAura({ action: 'send', session_id: session.id, message: trimmed })) as SendResult;
      setSession(prev => prev ? { ...prev, round_count: result.round_count, status: result.status } : prev);
      setMessages(prev => [
        ...prev.filter(m => m.id !== optimistic.id),
        optimistic,
        { id: `reply-${Date.now()}`, role: 'assistant', content: result.reply_text, created_at: new Date().toISOString() },
      ]);
      // Re-sync with server truth (real ids/order)
      await loadSessionMessages(session.id);
      return result;
    } catch (err: any) {
      // Roll back optimistic bubble
      setMessages(prev => prev.filter(m => m.id !== optimistic.id));
      const msg = err?.data?.error || err?.message || 'AuraAI is unavailable right now';
      if (err?.status === 429) {
        toast.error(t('aura.rateLimited'));
      } else if (err?.status === 403) {
        toast.error(err?.data?.code === 'aura_not_eligible' ? t('aura.notEligible') : t('aura.restricted'));
      } else if (err?.status === 409) {
        toast.error(msg);
        if (session) {
          const { data } = await supabase.from('aura_sessions').select('status, round_count').eq('id', session.id).single();
          if (data) setSession(prev => prev ? { ...prev, status: data.status as any, round_count: data.round_count } : prev);
        }
      } else {
        toast.error(msg);
      }
      return null;
    } finally {
      setSending(false);
    }
  }, [session, sending, loadSessionMessages, t]);

  const getVerdict = useCallback(async (): Promise<AuraVerdict | null> => {
    if (!session || session.status !== 'awaiting_verdict' || verdictLoading) return null;
    setVerdictLoading(true);
    try {
      const result = (await invokeAura({ action: 'verdict', session_id: session.id })) as AuraVerdict;
      setVerdict(result);
      setSession(prev => prev ? { ...prev, status: 'completed' } : prev);
      return result;
    } catch (err: any) {
      const msg = err?.data?.error || err?.message || 'Could not get your result';
      if (err?.status === 429) {
        toast.error(t('aura.rateLimited'));
      } else {
        toast.error(msg);
      }
      return null;
    } finally {
      setVerdictLoading(false);
    }
  }, [session, verdictLoading, t]);

  const transcribe = useCallback(async (audioBase64: string, mimeType: string): Promise<string | null> => {
    try {
      const result = await invokeAura({
        action: 'transcribe', audio_base64: audioBase64, mime_type: mimeType, mode: session?.mode || 'english_only',
      });
      return typeof result?.transcript === 'string' ? result.transcript : null;
    } catch (err: any) {
      const msg = err?.data?.error || err?.message || 'Transcription failed';
      toast.error(msg);
      return null;
    }
  }, [session?.mode]);

  const resetSession = useCallback(() => {
    setSession(null);
    setMessages([]);
    setVerdict(null);
  }, []);

  return {
    user,
    eligible,
    eligibilityLoading,
    access,
    lessons,
    lessonsLoading,
    session,
    messages,
    sending,
    loadingHistory,
    verdict,
    verdictLoading,
    loadLessons,
    startSession,
    sendMessage,
    getVerdict,
    transcribe,
    resetSession,
  };
}
