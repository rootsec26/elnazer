import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '../../contexts/LanguageContext';
import { IntroText } from './IntroText';
import { Logo } from '../Logo';
import { TIMELINE, debugClock, easeIO } from './introTimeline';

const IntroScene = lazy(() => import('./IntroScene'));
// Dev-only: resolves to null in production builds so the panel is
// tree-shaken out of the bundle entirely.
const IntroDebugPanel = import.meta.env.DEV
  ? lazy(() => import('./IntroDebugPanel'))
  : null;

const SESSION_KEY = 'al_nazir_intro_seen_v2';
const IRIS_MS = 1200;          // soft circular reveal of the home page
const HARD_CAP_MS = 10000;     // absolute ceiling — intro never blocks longer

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

function forceReplay() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('intro') === '1' || q.get('introDebug') === '1';
  } catch {
    return false;
  }
}

function debugEnabled() {
  if (!import.meta.env.DEV) return false;
  try {
    return new URLSearchParams(window.location.search).get('introDebug') === '1';
  } catch {
    return false;
  }
}

interface IntroSplashProps {
  onComplete: () => void;
}

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const { language } = useLanguage();
  const [mode, setMode] = useState<'boot' | '3d' | '2d'>('boot');
  const [revealing, setRevealing] = useState(false);
  const [iris, setIris] = useState(0);
  const [brandIn, setBrandIn] = useState(false);
  const [progress, setProgress] = useState(0);
  const [skipVisible, setSkipVisible] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const isDebug = useRef(debugEnabled()).current;
  const finished = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const raf = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  // soft iris reveal: circular mask opens from center -> home shows through
  const runIris = useCallback(() => {
    setRevealing(true);
    const t0 = performance.now();
    const tick = () => {
      const p = Math.min(1, (performance.now() - t0) / IRIS_MS);
      const e = easeIO(p);
      setIris(e);
      const el = rootRef.current;
      if (el) {
        const r = e * 100;
        const mask = `radial-gradient(farthest-corner circle at 50% 50%, transparent ${r}%, black ${Math.min(100, r + 9)}%)`;
        el.style.maskImage = mask;
        el.style.webkitMaskImage = mask;
      }
      if (p < 1) {
        raf.current = requestAnimationFrame(tick);
      } else {
        try { sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* private mode */ }
        onComplete();
      }
    };
    raf.current = requestAnimationFrame(tick);
  }, [onComplete]);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    runIris();
  }, [runIris]);

  const skip = useCallback(() => finish(), [finish]);

  // lock scroll while the intro owns the screen
  useEffect(() => {
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, []);

  // skip via Esc / Enter
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [skip]);

  const isAr = language === 'ar';
  const brandName = isAr ? 'الناظر' : 'Al-Nazir';
  const tagline = isAr
    ? 'منصة الإنجليزي الأولى لطلاب الثانوية'
    : 'The first English platform for secondary students';
  const word2 = isAr ? 'الناظر' : 'Al-Nazir';
  const isMobile = typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 768px)').matches;
  const particleCount = isMobile ? 8000 : 22000;

  useEffect(() => {
    const forced = forceReplay();
    if (!forced) {
      try {
        if (sessionStorage.getItem(SESSION_KEY)) { onComplete(); return; }
      } catch { /* ignore */ }
    }

    const reduced = prefersReducedMotion();
    const gl = webglAvailable();
    const next = reduced || !gl ? '2d' : '3d';
    setMode(next);
    later(() => setSkipVisible(true), 600);
    if (isDebug) {
      // manual timeline — no auto-finish, no wall-clock DOM timers
      debugClock.active = true;
      debugClock.paused = false;
      debugClock.time = 0;
    } else {
      later(finish, HARD_CAP_MS);
    }

    if (next === '2d') {
      later(() => setBrandIn(true), 350);
      later(finish, 2600);
    }
    // 3d timers are armed when the scene reports ready (fonts + glyphs sampled)
    return () => {
      timers.current.forEach(clearTimeout);
      cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // once the scene is ready, run the DOM half of the timeline in sync
  useEffect(() => {
    if (mode !== '3d' || !sceneReady || finished.current) return;
    const T = TIMELINE;

    if (isDebug) {
      // DOM mirrors debugClock.time so scrubbing moves text/bar too
      const loop = () => {
        if (finished.current) return;
        const t = debugClock.time;
        setBrandIn(t > T.nameEnd + 0.1);
        setProgress(Math.min(1, Math.max(0, (t - T.nameEnd) / (T.fadeEnd - T.nameEnd))));
        raf.current = requestAnimationFrame(loop);
      };
      raf.current = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf.current);
    }

    later(() => setBrandIn(true), (T.nameEnd + 0.15) * 1000);
    later(finish, (T.fadeEnd + 0.1) * 1000);

    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      setProgress(Math.min(1, Math.max(0, (t - T.nameEnd) / (T.fadeEnd - T.nameEnd))));
      if (!finished.current && t < T.fadeEnd + 0.5) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, sceneReady]);

  const maskStyle = revealing
    ? {
        maskImage: `radial-gradient(farthest-corner circle at 50% 50%, transparent ${iris * 100}%, black ${Math.min(100, iris * 100 + 9)}%)`,
        WebkitMaskImage: `radial-gradient(farthest-corner circle at 50% 50%, transparent ${iris * 100}%, black ${Math.min(100, iris * 100 + 9)}%)`,
      }
    : undefined;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[9999] overflow-hidden bg-[#07070C]"
      style={maskStyle}
      dir={isAr ? 'rtl' : 'ltr'}
      role="dialog"
      aria-label={brandName}
    >
      {/* faint teal ambience */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(43,181,160,0.07),transparent_55%)]" />

      {/* 3D scene — lazy chunk; golden pulsing dot until fonts+glyphs are ready */}
      {mode === '3d' && (
        <Suspense
          fallback={
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal-400 shadow-[0_0_18px_6px_rgba(43,181,160,0.35)]" />
            </div>
          }
        >
          <div className="absolute inset-0">
            <IntroScene
              particleCount={particleCount}
              nameText={word2}
              mobile={isMobile}
              onReady={() => setSceneReady(true)}
            />
          </div>
        </Suspense>
      )}

      {/* 2D fallback / reduced-motion / no-WebGL */}
      {mode === '2d' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="h-16 w-16 rounded-full bg-[radial-gradient(circle,rgba(43,181,160,0.35),transparent_70%)] blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1, ease: 'easeOut' }}
          >
            <Logo size={64} onDark alt={brandName} />
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="bg-gradient-to-b from-teal-200 to-teal-500 bg-clip-text text-5xl font-black tracking-tight text-transparent"
          >
            {brandName}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.5 }}
            className="text-sm font-semibold text-teal-200/60"
          >
            {tagline}
          </motion.p>
        </div>
      )}

      {/* DOM timeline: tagline + hairline gold bar (3d) — synced to scene clock */}
      {mode === '3d' && (
        <IntroText tagline={tagline} visible={brandIn} progress={progress} />
      )}

      {/* Dev-only debug console (scrub / pause / restart / fps) */}
      {isDebug && mode === '3d' && IntroDebugPanel && (
        <Suspense fallback={null}>
          <IntroDebugPanel particleCount={particleCount} />
        </Suspense>
      )}

      {/* Skip — capsule, appears after 0.6s, click / Esc / Enter */}
      <button
        type="button"
        onClick={skip}
        className={`absolute end-5 top-5 z-10 rounded-full border border-teal-300/20 bg-teal-400/5 px-4 py-1.5 text-xs font-semibold text-teal-100/60 backdrop-blur transition-all duration-300 hover:border-amber-300/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
          skipVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {isAr ? 'تخطي' : 'Skip'}
      </button>
    </div>
  );
}
