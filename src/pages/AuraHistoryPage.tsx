import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import AuraMark from '../components/AuraMark';
import { BRAND } from '../lib/brand';
import { ArrowLeft, Award, Loader2 } from 'lucide-react';

interface HistoryRow {
  session_id: string;
  lesson_title: string;
  status: string;
  round_count: number;
  created_at: string;
  persona: string;
  mode: string;
  verdict: {
    overall: number;
    scores: Record<string, number>;
    badge_awarded: boolean;
    strengths: string[];
    gaps: string[];
    model_explanation: string;
    improvement_plan: string[];
    created_at: string;
  } | null;
}

const AURA_CARD = 'bg-[var(--aura-card)] border-[var(--aura-card-border)]';
const AURA_TEXT = 'text-[var(--aura-text)]';
const AURA_MUTED = 'text-[var(--aura-muted)]';
const AURA_IDLE = 'border-[var(--aura-card-border)] bg-[var(--aura-card)] hover:border-[var(--aura-accent-line)]';

export const AuraHistoryPage: React.FC = () => {
  const { user } = useAuth();
  const { t: tt } = useLanguage();
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data: sessions } = await supabase
        .from('aura_sessions')
        .select('id, lesson_id, persona, mode, status, round_count, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      const { data: verdicts } = await supabase
        .from('aura_verdicts')
        .select('session_id, overall, scores, badge_awarded, feedback, created_at')
        .eq('user_id', user.id);
      const vMap = new Map((verdicts || []).map((v: any) => [v.session_id, v]));
      const lessonIds = [...new Set((sessions || []).map((s: any) => s.lesson_id))];
      const { data: specs } = lessonIds.length
        ? await supabase.from('aura_lesson_specs').select('id, title').in('id', lessonIds)
        : { data: [] };
      // lesson titles: students can't read specs (RLS) — fall back to generic label
      const titleMap = new Map((specs || []).map((s: any) => [s.id, s.title]));
      setRows((sessions || []).map((s: any) => {
        const v: any = vMap.get(s.id);
        return {
          session_id: s.id,
          lesson_title: titleMap.get(s.lesson_id) || tt('aura.historyTitle'),
          status: s.status, round_count: s.round_count, created_at: s.created_at,
          persona: s.persona, mode: s.mode,
          verdict: v ? {
            overall: v.overall, scores: v.scores || {}, badge_awarded: v.badge_awarded,
            strengths: v.feedback?.strengths || [], gaps: v.feedback?.gaps || [],
            model_explanation: v.feedback?.model_explanation || '',
            improvement_plan: v.feedback?.improvement_plan || [],
            created_at: v.created_at,
          } : null,
        };
      }));
      setLoading(false);
    })();
  }, [user, tt]);

  // score-over-time per lesson (from verdicts)
  const scoreSeries = rows.filter(r => r.verdict).map(r => ({
    title: r.lesson_title, score: r.verdict!.overall, at: r.verdict!.created_at,
  })).sort((a, b) => a.at.localeCompare(b.at));

  return (
    <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Link to="/aura" className={`p-2 rounded-xl border ${AURA_IDLE} ${AURA_MUTED} transition`}>
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </Link>
          <div>
            <h1 className={`aura-serif text-2xl font-black ${AURA_TEXT}`}><span dir="ltr">{BRAND}</span> — {tt('aura.historyTitle')}</h1>
          </div>
        </div>

        {loading ? (
          <div className={`flex justify-center py-12 ${AURA_MUTED}`}><Loader2 className="w-6 h-6 animate-spin" /></div>
        ) : rows.length === 0 ? (
          <div className={`rounded-3xl border ${AURA_CARD} p-8 text-center ${AURA_MUTED}`}>
            <AuraMark className="w-8 h-8 mx-auto mb-3 opacity-60" />
            {tt('aura.historyEmpty')}
            <div className="mt-4"><Link to="/aura" className="text-sm font-medium" style={{ color: 'var(--aura-accent)' }}>{tt('aura.title')}</Link></div>
          </div>
        ) : (
          <>
            {/* score over time */}
            {scoreSeries.length > 1 && (
              <section className={`rounded-3xl border ${AURA_CARD} p-5`}>
                <h2 className={`font-bold aura-serif ${AURA_TEXT} mb-3`}>{tt('aura.scoreOverTime')}</h2>
                <div className="flex items-end gap-1 h-20">
                  {scoreSeries.map((p, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${p.title}: ${p.score}`}>
                      <div className="w-full rounded-t" style={{ height: `${Math.max(4, p.score)}%`, background: 'var(--aura-accent)', minHeight: 4, maxHeight: '100%' }} />
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="space-y-3">
              {rows.map(r => (
                <div key={r.session_id} className={`rounded-2xl border ${AURA_CARD} overflow-hidden`}>
                  <button onClick={() => setOpenId(openId === r.session_id ? null : r.session_id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-start">
                    <div className="w-9 h-9 rounded-xl bg-[var(--aura-accent-soft)] flex items-center justify-center shrink-0">
                      <AuraMark className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium text-sm truncate ${AURA_TEXT}`}>{r.lesson_title}</p>
                      <p className={`text-xs ${AURA_MUTED}`}>
                        {new Date(r.created_at).toLocaleDateString()} · {r.persona} · {r.round_count} {tt('aura.round').toLowerCase()}
                      </p>
                    </div>
                    {r.verdict ? (
                      <span className="px-2 py-1 text-xs font-bold rounded-full" style={{ background: 'var(--aura-accent-soft)', color: 'var(--aura-accent)' }}>
                        {Math.round(r.verdict.overall)}
                      </span>
                    ) : (
                      <span className={`text-xs ${AURA_MUTED}`}>{r.status}</span>
                    )}
                  </button>
                  {openId === r.session_id && r.verdict && (
                    <div className="border-t border-[var(--aura-card-border)] px-4 py-4 space-y-3">
                      <div className="flex flex-wrap gap-4 text-sm">
                        {Object.entries(r.verdict.scores).map(([k, v]) => (
                          <div key={k} className="text-xs"><span className={AURA_MUTED}>{k}: </span><b className={AURA_TEXT}>{v}</b></div>
                        ))}
                      </div>
                      {r.verdict.badge_awarded && (
                        <p className="text-xs font-semibold flex items-center gap-1" style={{ color: 'var(--aura-accent)' }}>
                          <Award className="w-3.5 h-3.5" /> {tt('aura.badgeStatus')}: {tt('aura.badgeEarned')}
                        </p>
                      )}
                      {r.verdict.strengths.length > 0 && (
                        <div><p className={`text-xs font-semibold ${AURA_TEXT}`}>{tt('aura.strengths')}</p>
                          <ul className={`text-xs ${AURA_MUTED} list-disc ps-4`}>{r.verdict.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                      )}
                      {r.verdict.gaps.length > 0 && (
                        <div><p className={`text-xs font-semibold ${AURA_TEXT}`}>{tt('aura.gapsToImprove')}</p>
                          <ul className={`text-xs ${AURA_MUTED} list-disc ps-4`}>{r.verdict.gaps.map((s, i) => <li key={i}>{s}</li>)}</ul></div>
                      )}
                      {r.verdict.model_explanation && (
                        <div><p className={`text-xs font-semibold ${AURA_TEXT}`}>{tt('aura.modelAnswer')}</p>
                          <p className={`text-xs ${AURA_MUTED} whitespace-pre-wrap`}>{r.verdict.model_explanation}</p></div>
                      )}
                    </div>
                  )}
                  {openId === r.session_id && !r.verdict && (
                    <div className={`border-t border-[var(--aura-card-border)] px-4 py-3 text-xs ${AURA_MUTED}`}>{r.status}</div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
