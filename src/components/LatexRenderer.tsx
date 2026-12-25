import React, { Suspense, lazy } from 'react';

// KaTeX is heavy (~280KB) — load it lazily so it stays out of the initial bundle.
// Until it resolves, render the raw text (same fallback the pre-split renderer used
// for non-math segments).
const LatexRendererInner = lazy(() => import('./LatexRendererInner'));

interface LatexRendererProps {
  text: string;
  className?: string;
}

export const LatexRenderer: React.FC<LatexRendererProps> = ({ text, className = '' }) => {
  return (
    <Suspense fallback={<span dir="auto" className={className}>{text}</span>}>
      <LatexRendererInner text={text} className={className} />
    </Suspense>
  );
};
