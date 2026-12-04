import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { Logo } from '../Logo';

const SESSION_KEY = 'al_nazir_intro_seen_v2';
const DURATION_MS = 2400;

function forceReplay() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('intro') === '1';
  } catch {
    return false;
  }
}

interface IntroSplashProps {
  onComplete: () => void;
}

/**
 * Lightweight branded splash — pure CSS transitions, no canvas/WebGL.
 * Auto-completes after a short beat; Esc / Enter / Skip button bypass it.
 */
export function IntroSplash({ onComplete }: IntroSplashProps) {
  const { language } = useLanguage();
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const finished = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isAr = language === 'ar';
  const brandName = isAr ? 'الناظر' : 'Al-Nazir';
  const tagline = isAr
    ? 'منصة الإنجليزي الأولى لطلاب الثانوية'
    : 'The first English platform for secondary students';

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    setPhase('out');
    later(() => {
      try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* private mode */ }
      onComplete();
    }, 350);
  }, [onComplete]);

  useEffect(() => {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      timers.current.forEach(clearTimeout);
    };
  }, []);

  useEffect(() => {
    const forced = forceReplay();
    if (!forced) {
      try {
        if (sessionStorage.getItem(SESSION_KEY)) { onComplete(); return; }
      } catch { /* ignore */ }
    }
    later(finish, DURATION_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') finish();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [finish]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center gap-5 bg-[#090d16] px-6 transition-opacity duration-300 ${
        phase === 'out' ? 'opacity-0' : 'opacity-100'
      }`}
      dir={isAr ? 'rtl' : 'ltr'}
      role="dialog"
      aria-label={brandName}
    >
      {/* faint teal ambience */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(43,181,160,0.07),transparent_55%)]" />

      <div
        className={`transition-all duration-700 ease-out ${
          phase === 'in' ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-80'
        }`}
      >
        <Logo size={72} onDark alt={brandName} />
      </div>

      <h1
        className={`bg-gradient-to-b from-teal-200 to-teal-500 bg-clip-text text-5xl font-black tracking-tight text-transparent transition-all delay-100 duration-700 ease-out ${
          phase === 'in' ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-80'
        }`}
      >
        {brandName}
      </h1>

      <p
        className={`text-sm font-semibold text-teal-200/60 transition-opacity delay-200 duration-700 ${
          phase === 'in' ? 'opacity-100' : 'opacity-70'
        }`}
      >
        {tagline}
      </p>

      {/* hairline progress bar */}
      <div className="mt-4 h-px w-44 overflow-hidden bg-teal-200/15 sm:w-60">
        <div
          className="h-full bg-gradient-to-r from-transparent via-teal-300 to-transparent"
          style={{ animation: 'intro-progress 2.2s linear forwards' }}
        />
      </div>

      <style>{`@keyframes intro-progress { from { width: 0%; } to { width: 100%; } }`}</style>

      {/* Skip */}
      <button
        type="button"
        onClick={finish}
        className="absolute end-5 top-5 rounded-full border border-teal-300/20 bg-teal-400/5 px-4 py-1.5 text-xs font-semibold text-teal-100/60 backdrop-blur transition-colors duration-300 hover:border-amber-300/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
      >
        {isAr ? 'تخطي' : 'Skip'}
      </button>
    </div>
  );
}
