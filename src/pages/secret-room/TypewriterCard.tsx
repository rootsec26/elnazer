import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';

// ─────────────────────────────────────────────────────────────
// Constants — tweak copy/speed here, no need to touch JSX
// ─────────────────────────────────────────────────────────────
export const TYPEWRITER_SPEED_MS = 38; // 30–45ms per char
export const TYPEWRITER_START_GAP_MS = 450; // delay before the second card starts

const FALLBACK_CARD_TEXTS = {
  vault: {
    title: 'الخزنة',
    body: 'الغرفة دي سرية، فيها فيديوهات وملفات ومحتوى مش موجود غير للطلبة العبقرية',
  },
  daily: {
    title: 'سر اليوم',
    body: 'كل يوم فيه سر جديد هنا، كلمة أو تعبير إنجليزي مش هتلاقيه في أي مكان تاني. ارجع كل يوم وماتفوتش سرك',
  },
};

export interface SecretCardTextData {
  title: string;
  body: string;
}

interface TypewriterCardProps {
  cardKey: 'vault' | 'daily';
  /** DB-driven texts; falls back to built-in defaults */
  text?: SecretCardTextData;
  /** Whether this card is allowed to start typing (sequential) */
  active: boolean;
  /** Delay before this card starts typing (used for the 2nd card) */
  startDelayMs?: number;
  badge?: string | null;
  onNavigate: () => void;
  onDone?: () => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function TypewriterCard({
  cardKey,
  text,
  active,
  startDelayMs = 0,
  badge,
  onNavigate,
  onDone,
}: TypewriterCardProps) {
  const resolved = text ?? FALLBACK_CARD_TEXTS[cardKey];
  const title = resolved.title || FALLBACK_CARD_TEXTS[cardKey].title;
  const body = resolved.body || FALLBACK_CARD_TEXTS[cardKey].body;

  const [charCount, setCharCount] = useState(0);
  const [typing, setTyping] = useState(false);
  const doneRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navigateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const clearTimers = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (navigateTimerRef.current) clearTimeout(navigateTimerRef.current);
    timerRef.current = null;
    navigateTimerRef.current = null;
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    doneRef.current = true;
    setCharCount(body.length);
    setTyping(false);
    onDoneRef.current?.();
  }, [body.length, clearTimers]);

  // Sequential typewriter — runs once when this card becomes active
  useEffect(() => {
    if (!active || doneRef.current) return;

    if (prefersReducedMotion()) {
      finish();
      return;
    }

    setTyping(true);
    let i = 0;
    const tick = () => {
      i += 1;
      setCharCount(i);
      if (i >= body.length) {
        doneRef.current = true;
        setTyping(false);
        onDoneRef.current?.();
        return;
      }
      timerRef.current = setTimeout(tick, TYPEWRITER_SPEED_MS);
    };
    timerRef.current = setTimeout(tick, startDelayMs);

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // Click: if still typing → complete instantly, then enter after a beat.
  // Card is clickable from the first moment.
  const handleActivate = useCallback(() => {
    const wasTyping = !doneRef.current;
    if (wasTyping) {
      finish();
    }
    navigateTimerRef.current = setTimeout(onNavigate, wasTyping ? 350 : 120);
  }, [finish, onNavigate]);

  useEffect(() => clearTimers, [clearTimers]);

  const isDone = charCount >= body.length;
  const visibleText = body.slice(0, charCount);

  return (
    <button
      type="button"
      className={`sr-card ${isDone ? 'sr-card--ready' : ''} ${typing ? 'sr-card--typing' : ''}`}
      onClick={handleActivate}
      aria-label={`${title} — ${body}`}
    >
      <span className="sr-card__inner">
        {badge && <span className="sr-card__badge">{badge}</span>}
        <span className="sr-card__title">{title}</span>
        <span className="sr-card__body" dir="auto">
          {visibleText}
          {typing && <span className="sr-caret" aria-hidden="true" />}
        </span>
        <span className="sr-card__cta">
          {cardKey === 'vault' ? 'ادخل الخزنة' : 'اكشف السر'}
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

export { FALLBACK_CARD_TEXTS };
export default TypewriterCard;
