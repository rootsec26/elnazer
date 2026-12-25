import React, { useState } from 'react';
import { Check, CheckCircle2, Copy, Lock, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { Button } from '../ui/Button';
import type { AuraAccessInfo } from '../../hooks/useAura';

// Shared building blocks for AuraAI chat UIs — theme comes from
// .aura-theme CSS vars, so these work in both light and dark.

export function CopyButton({ text, className = '' }: { text: string; className?: string }) {
  const { t: tt } = useLanguage();
  const [copied, setCopied] = useState(false);
  const handle = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <button
      type="button"
      onClick={handle}
      title={copied ? tt('aura.free.copied') : tt('aura.free.copy')}
      className={`inline-flex items-center gap-1 rounded-lg border border-[var(--aura-card-border)] bg-[var(--aura-card)] px-2 py-1 text-[11px] font-semibold text-[var(--aura-muted)] transition hover:border-[var(--aura-accent-line)] hover:text-[var(--aura-text)] ${className}`}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? tt('aura.free.copied') : tt('aura.free.copy')}
    </button>
  );
}
// react-markdown is heavy — lazy-load it so the chat shell renders instantly.
const AuraMarkdownInner = React.lazy(() => import('./AuraMarkdown'));

export function AuraMarkdown({ content, className = '' }: { content: string; className?: string }) {
  return (
    <React.Suspense fallback={<div dir="auto" className={`text-[15px] leading-relaxed whitespace-pre-wrap ${className}`}>{content}</div>}>
      <AuraMarkdownInner content={content} className={className} />
    </React.Suspense>
  );
}

export function AuraTypingDots() {
  return (
    <span className="aura-typing-dots" aria-hidden="true">
      <span /><span /><span />
    </span>
  );
}

function GateCondition({
  met,
  title,
  detail,
}: {
  met: boolean;
  title: string;
  detail?: string;
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--aura-card-border)] bg-[var(--aura-bg)] p-3.5 text-start">
      {met ? (
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" style={{ color: 'var(--aura-accent)' }} />
      ) : (
        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
      )}
      <div className="min-w-0">
        <p className="text-sm font-bold" style={{ color: 'var(--aura-text)' }}>{title}</p>
        {detail && <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--aura-muted)' }}>{detail}</p>}
      </div>
    </div>
  );
}

// Detailed "access locked" notice — shown in place of the chat cards when the
// student hasn't met the AuraAI conditions yet. `access` carries the live
// numbers returned by check_auraai_access so the student sees exactly what's
// missing.
export function AuraAccessNotice({ access }: { access?: AuraAccessInfo | null }) {
  const { t: tt } = useLanguage();
  const subscribed = access?.has_paid_course === true;
  const ageOk = (access?.account_age_days ?? 0) >= 30;
  const opens = access?.session_count_30d ?? 0;
  const opensOk = opens >= 6;

  const cond2Status = access
    ? tt('aura.gateCond2Status')
        .replace('{days}', String(access.account_age_days))
        .replace('{count}', String(opens))
    : undefined;

  return (
    <div className="w-full rounded-3xl border border-[var(--aura-accent-line)] bg-[var(--aura-card)] p-6 space-y-5 text-center shadow-lg">
      <div className="w-14 h-14 rounded-2xl bg-[var(--aura-accent-soft)] border border-[var(--aura-accent-line)] flex items-center justify-center mx-auto">
        <Lock className="w-6 h-6" style={{ color: 'var(--aura-accent)' }} />
      </div>
      <div className="space-y-1.5">
        <h2 className="aura-serif text-xl font-black" style={{ color: 'var(--aura-text)' }}>
          {tt('aura.gateTitle')}
        </h2>
        <p className="text-sm" style={{ color: 'var(--aura-muted)' }}>{tt('aura.gateSubtitle')}</p>
      </div>

      <div className="space-y-2.5 text-start">
        <GateCondition
          met={subscribed}
          title={tt('aura.gateCond1')}
          detail={access ? (subscribed ? tt('aura.gateCond1Done') : tt('aura.gateCond1Pending')) : undefined}
        />
        <GateCondition
          met={ageOk && opensOk}
          title={tt('aura.gateCond2')}
          detail={cond2Status}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
        <Link to="/courses">
          <Button className="text-white px-6 w-full sm:w-auto" style={{ backgroundColor: 'var(--aura-accent-strong)' }}>
            {tt('aura.gateCtaSubscribe')}
          </Button>
        </Link>
        <Link to="/student-dashboard">
          <Button variant="outline" className="px-6 w-full sm:w-auto border-[var(--aura-card-border)]" style={{ color: 'var(--aura-text)' }}>
            {tt('aura.gateCtaProgress')}
          </Button>
        </Link>
      </div>
    </div>
  );
}

// Always-visible summary of the AuraAI access rules — rendered on the /aura
// tab whether the chat is locked or open.
export function AuraTermsNote() {
  const { t: tt } = useLanguage();
  return (
    <div className="rounded-2xl border border-[var(--aura-card-border)] bg-[var(--aura-card)] p-4">
      <p className="text-sm font-bold mb-2" style={{ color: 'var(--aura-text)' }}>
        {tt('aura.termsTitle')}
      </p>
      <ul className="space-y-1 text-sm leading-relaxed" style={{ color: 'var(--aura-muted)' }}>
        <li>{tt('aura.termsLine1')}</li>
        <li>{tt('aura.termsLine2')}</li>
      </ul>
    </div>
  );
}

// Shared "not eligible" screen for every AuraAI mode (tutor picker, free
// chat). Mirrors the gate shown on the tutor setup screen.
export function AuraLockedScreen({ access }: { access?: AuraAccessInfo | null }) {
  return (
    <div className="aura-theme min-h-[calc(100vh-5rem)] px-4 py-16">
      <div className="max-w-lg mx-auto">
        <AuraAccessNotice access={access} />
      </div>
    </div>
  );
}
