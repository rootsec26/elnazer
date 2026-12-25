import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CopyButton } from './AuraChatShell';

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


export default function AuraMarkdown({ content, className = '' }: { content: string; className?: string }) {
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
