import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BookOpen } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const IntroScene3D = lazy(() => import('./IntroScene3D'));

const SESSION_KEY = 'al_nazir_intro_seen_v1';
const FADE_MS = 600;
const HARD_CAP_MS = 3300; // never stay longer than ~4s total

function prefersReducedMotion() {
  return typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const { t, language } = useLanguage();
  const [mode, setMode] = useState<'boot' | '3d' | '2d'>('boot');
  const [fading, setFading] = useState(false);
  const [brandIn, setBrandIn] = useState(false);
  const finished = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* private mode */ }
    setFading(true);
    later(() => onComplete(), FADE_MS);
  }, [onComplete]);

  useEffect(() => {
    // Once per session only
    try {
      if (sessionStorage.getItem(SESSION_KEY)) { onComplete(); return; }
    } catch { /* ignore */ }

    const reduced = prefersReducedMotion();
    const gl = webglAvailable();
    const next = reduced || !gl ? '2d' : '3d';
    setMode(next);

    if (next === '2d') {
      later(() => setBrandIn(true), 500);
      later(finish, 2300);
    } else {
      later(() => setBrandIn(true), 2500);
    }
    // Hard cap: intro never blocks longer than ~4s
    later(finish, HARD_CAP_MS);

    return () => { timers.current.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => finish();

  const tagline = language === 'ar'
    ? 'منصة الإنجليزي الأولى لطلاب الثانوية'
    : 'The first English platform for secondary students';

  return (
    <div
      className={`fixed inset-0 z-[9999] overflow-hidden bg-[#FAF7F2] dark:bg-[#1a1512] transition-all duration-500 ${
        fading ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      role="dialog"
      aria-label={t('brandName')}
    >
      {/* ambient amber glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.22),transparent_60%)]" />

      {/* 3D scene (lazy chunk — site keeps loading underneath) */}
      {mode === '3d' && (
        <Suspense fallback={null}>
          <div className="absolute inset-0">
            <IntroScene3D />
          </div>
        </Suspense>
      )}

      {/* 2D fallback / reduced-motion: logo + name, gentle fade/scale */}
      {mode === '2d' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-amber-600 shadow-xl shadow-amber-500/25"
          >
            <BookOpen className="h-12 w-12 text-amber-950" aria-hidden="true" />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="text-4xl font-black tracking-tight text-amber-700 dark:text-amber-300"
          >
            {t('brandName')}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.35 }}
            className="text-sm font-semibold text-slate-500 dark:text-slate-400"
          >
            {tagline}
          </motion.p>
        </div>
      )}

      {/* Brand reveal + loading bar (bottom) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-14 flex flex-col items-center gap-3 px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={brandIn ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="text-center"
        >
          <div className="text-3xl font-black tracking-tight text-amber-700 dark:text-amber-300 sm:text-4xl">
            {t('brandName')}
          </div>
          <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400 sm:text-sm">
            {tagline}
          </div>
        </motion.div>
        <div className="h-1 w-44 overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-500/20">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-400"
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: mode === '2d' ? 1.8 : 3.1, ease: 'linear' }}
          />
        </div>
      </div>

      {/* Skip */}
      <button
        type="button"
        onClick={skip}
        className="absolute end-5 top-5 z-10 rounded-full border border-amber-300/60 bg-card/80 px-4 py-1.5 text-xs font-bold text-amber-800 backdrop-blur transition-colors hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-500/40 dark:bg-card/60 dark:text-amber-200 dark:hover:bg-amber-500/10"
      >
        {language === 'ar' ? 'تخطي' : 'Skip'}
      </button>
    </div>
  );
}
