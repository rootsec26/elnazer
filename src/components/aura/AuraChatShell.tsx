import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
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

function extractText(node: React.ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractText).join('');
  if (React.isValidElement(node)) {
    return extractText((node.props as { children?: React.ReactNode }).children);
  }
  return '';
}

const inlineCodeCls =
  'rounded-md border border-[var(--aura-card-border)] bg-[var(--aura-accent-soft)] px-1.5 py-0.5 text-[0.85em] font-mono text-[var(--aura-text)]';

const blockCodeCls =
  'block w-full overflow-x-auto rounded-xl border border-[var(--aura-card-border)] bg-[var(--aura-bg)] p-3 text-left font-mono text-[13px] leading-relaxed text-[var(--aura-text)]';

export function AuraMarkdown({ content, className = '' }: { content: string; className?: string }) {
  return (
    <div dir="auto" className={`text-[15px] leading-relaxed ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // react-markdown never renders raw HTML — safe by default.
          p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="my-2 list-disc ps-5 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal ps-5 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          h1: ({ children }) => <h1 className="aura-serif mt-3 mb-1.5 text-xl font-bold">{children}</h1>,
          h2: ({ children }) => <h2 className="aura-serif mt-3 mb-1.5 text-lg font-bold">{children}</h2>,
          h3: ({ children }) => <h3 className="aura-serif mt-2.5 mb-1 text-base font-bold">{children}</h3>,
          strong: ({ children }) => <strong className="font-bold text-[var(--aura-text)]">{children}</strong>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-s-4 border-[var(--aura-accent-line)] ps-3 text-[var(--aura-muted)]">
              {children}
            </blockquote>
          ),
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="font-medium text-[var(--aura-accent)] underline underline-offset-2 hover:opacity-80">
              {children}
            </a>
          ),
          hr: () => <hr className="my-3 border-[var(--aura-card-border)]" />,
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-xl border border-[var(--aura-card-border)]">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-[var(--aura-card-border)] bg-[var(--aura-accent-soft)] px-3 py-2 text-start font-bold">{children}</th>
          ),
          td: ({ children }) => (
            <td className="border-b border-[var(--aura-card-border)] px-3 py-2 align-top last:border-b-0">{children}</td>
          ),
          // `pre` is unwrapped so our `code` renderer owns block layout + copy.
          pre: ({ children }) => <>{children}</>,
          code: ({ className: codeCls, children, ...rest }) => {
            const text = extractText(children);
            const isBlock = /language-/.test(codeCls || '') || text.includes('\n');
            if (isBlock) {
              return (
                <span className="my-2 block">
                  <span className="group relative my-2 block">
                    <CopyButton text={text} className="absolute end-2 top-2 z-10 opacity-80 transition hover:opacity-100" />
                    <pre dir="ltr" className={blockCodeCls}>
                      <code className={codeCls}>{children}</code>
                    </pre>
                  </span>
                </span>
              );
            }
            return <code dir="ltr" className={inlineCodeCls} {...rest}>{children}</code>;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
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
