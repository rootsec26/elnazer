import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../../contexts/LanguageContext';

const IntroScene = lazy(() => import('./IntroScene'));

const SESSION_KEY = 'al_nazir_intro_seen_v2';
const FADE_MS = 550;
const HARD_CAP_MS = 5100; // never block longer than ~5s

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
  const [flash, setFlash] = useState(false);
  const [skipVisible, setSkipVisible] = useState(false);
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
    try {
      if (sessionStorage.getItem(SESSION_KEY)) { onComplete(); return; }
    } catch { /* ignore */ }

    const reduced = prefersReducedMotion();
    const gl = webglAvailable();
    const next = reduced || !gl ? '2d' : '3d';
    setMode(next);
    later(() => setSkipVisible(true), 500);

    if (next === '2d') {
      later(() => setBrandIn(true), 350);
      later(finish, 2400);
    } else {
      later(() => setBrandIn(true), 3250);
      later(() => setFlash(true), 3750);
      later(finish, 4450);
    }
    later(finish, HARD_CAP_MS);

    return () => { timers.current.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => finish();

  const isAr = language === 'ar';
  const brandName = isAr ? 'الناظر' : 'Al-Nazir';
  const tagline = isAr
    ? 'منصة الإنجليزي الأولى لطلاب الثانوية'
    : 'The first English platform for secondary students';
  const word2 = isAr ? 'الناظر' : 'Al-Nazir';
  const isMobile = typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 768px)').matches;
  const particleCount = isMobile ? 11000 : 34000;

  return (
    <div
      className={`fixed inset-0 z-[9999] overflow-hidden bg-[#05050A] transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      dir={isAr ? 'rtl' : 'ltr'}
      role="dialog"
      aria-label={t('brandName')}
    >
      {/* ambient gold glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,185,66,0.10),transparent_55%)]" />

      {/* 3D scene (lazy chunk — the site keeps loading underneath) */}
      {mode === '3d' && (
        <Suspense
          fallback={
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-amber-400 shadow-[0_0_18px_6px_rgba(251,191,36,0.45)]" />
            </div>
          }
        >
          <div className="absolute inset-0">
            <IntroScene
              particleCount={particleCount}
              word1="Hello"
              word2={word2}
            />
          </div>
        </Suspense>
      )}

      {/* 2D fallback / reduced-motion: dark + gold glow + name fade */}
      {mode === '2d' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="h-16 w-16 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.5),transparent_70%)] blur-md"
          />
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="bg-gradient-to-b from-amber-200 to-amber-500 bg-clip-text text-5xl font-black tracking-tight text-transparent"
          >
            {brandName}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.5 }}
            className="text-sm font-semibold text-amber-100/50"
          >
            {tagline}
          </motion.p>
        </div>
      )}

      {/* Tagline + hairline gold progress (bottom) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-16 flex flex-col items-center gap-4 px-6">
        <motion.div
          initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
          animate={brandIn ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="text-center"
        >
          <div className="text-sm font-bold text-amber-100/90 sm:text-base">{tagline}</div>
        </motion.div>
        <div className="h-px w-40 overflow-hidden bg-amber-200/15 sm:w-52">
          <motion.div
            className="h-full bg-gradient-to-r from-transparent via-amber-400 to-transparent"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{ duration: mode === '2d' ? 1.6 : 3.6, ease: 'easeInOut' }}
          />
        </div>
      </div>

      {/* Golden bloom flash before the reveal */}
      {flash && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.85, 0] }}
          transition={{ duration: 0.9, times: [0, 0.45, 1], ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,236,190,0.95),rgba(245,185,66,0.35)_45%,transparent_75%)]"
        />
      )}

      {/* Skip */}
      <button
        type="button"
        onClick={skip}
        className={`absolute end-5 top-5 z-10 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-white/50 backdrop-blur transition-all duration-300 hover:border-amber-300/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60 ${
          skipVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {isAr ? 'تخطي' : 'Skip'}
      </button>
    </div>
  );
}
