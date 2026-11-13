import { useEffect, useRef, useState } from 'react';
import { debugClock } from './introTimeline';
import { TIMELINE } from './introTimeline';

interface IntroDebugPanelProps {
  particleCount: number;
}

const MAX_T = TIMELINE.sceneDone;

// Dev-only scrubbing console for the intro timeline.
// Mounted exclusively when import.meta.env.DEV && ?introDebug=1,
// so production builds tree-shake this file away entirely.
export default function IntroDebugPanel({ particleCount }: IntroDebugPanelProps) {
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(false);
  const [fps, setFps] = useState(0);
  const frames = useRef(0);
  const lastFpsTick = useRef(0);

  // scrub slider -> manual clock
  useEffect(() => {
    debugClock.active = true;
    debugClock.paused = false;
    debugClock.time = 0;
    const id = setInterval(() => {
      setTime(debugClock.time);
      setPaused(debugClock.paused);
    }, 100);
    return () => {
      clearInterval(id);
      debugClock.active = false;
    };
  }, []);

  // live FPS
  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      frames.current += 1;
      if (now - lastFpsTick.current >= 500) {
        setFps(Math.round((frames.current * 1000) / (now - lastFpsTick.current)));
        frames.current = 0;
        lastFpsTick.current = now;
      }
      raf = requestAnimationFrame(loop);
    };
    lastFpsTick.current = performance.now();
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const scrub = (v: number) => {
    debugClock.time = v;
    debugClock.paused = true; // hold while dragging
    setTime(v);
    setPaused(true);
  };

  const togglePause = () => {
    debugClock.paused = !debugClock.paused;
    setPaused(debugClock.paused);
  };

  const restart = () => {
    debugClock.time = 0;
    debugClock.paused = false;
    debugClock.epoch += 1;
    setTime(0);
    setPaused(false);
  };

  return (
    <div className="absolute bottom-4 start-4 z-20 w-64 rounded-2xl border border-amber-300/30 bg-black/70 p-3 font-mono text-[11px] text-amber-100/90 backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-bold tracking-wide text-amber-300">INTRO DEBUG</span>
        <span className="text-amber-100/60">{fps} fps</span>
      </div>
      <input
        type="range"
        min={0}
        max={MAX_T}
        step={0.01}
        value={time}
        onChange={(e) => scrub(parseFloat(e.target.value))}
        className="mb-2 w-full accent-amber-400"
        aria-label="Timeline scrub"
      />
      <div className="mb-2 flex justify-between text-amber-100/50">
        <span>{time.toFixed(2)}s</span>
        <span>{particleCount.toLocaleString()} pts</span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={togglePause}
          className="flex-1 rounded-lg border border-amber-300/30 bg-amber-400/10 px-2 py-1 font-semibold text-amber-200 transition-colors hover:bg-amber-400/20"
        >
          {paused ? '▶ Play' : '❚❚ Pause'}
        </button>
        <button
          type="button"
          onClick={restart}
          className="flex-1 rounded-lg border border-amber-300/30 bg-amber-400/10 px-2 py-1 font-semibold text-amber-200 transition-colors hover:bg-amber-400/20"
        >
          ↺ Restart
        </button>
      </div>
    </div>
  );
}
