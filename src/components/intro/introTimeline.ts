// ── Intro timeline: single source of truth (seconds) ─────────────────────
// Adjust these values to retime the whole cinematic sequence.
export const TIMELINE = {
  dotPulseEnd: 0.8,   // calm teal dot heartbeat + halo
  starsEnd: 2.0,      // starfield fades in, camera starts dolly
  wordsEnd: 4.0,      // English words appear one by one (1.6 -> 4.0)
  linesEnd: 4.6,      // constellation lines draw on + pulses (2.6 -> 4.6)
  nameEnd: 6.0,       // sky morphs into "الناظر" (4.6 -> 6.0)
  holdEnd: 7.4,       // name + tagline hold, readable (>=1.2s)
  fadeEnd: 8.0,       // particles calm down, bloom -> 0
  irisEnd: 9.2,       // ~1.2s soft iris reveal of the home page
} as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
// smootherstep — slow, confident, cinematic
export const easeIO = (x: number) => {
  x = clamp01(x);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const seg = (t: number, a: number, b: number) => easeIO((t - a) / (b - a));

// ── Dev-only debug clock (?introDebug=1, development builds only) ─────────
export const debugClock = {
  active: false,
  paused: false,
  time: 0,
  epoch: 0,
};

export function sceneTime(elapsed: number, dt: number): number {
  if (!debugClock.active) return elapsed;
  if (!debugClock.paused) debugClock.time += dt;
  return debugClock.time;
}

export interface IntroStage {
  /** 0..1 starfield fade-in */
  stars: number;
  /** 0..1 word labels appearing */
  words: number;
  /** 0..1 constellation draw-on */
  lines: number;
  /** 0..1 sky -> "الناظر" morph */
  morph: number;
  /** 0..1 final calm fade-out */
  out: number;
  /** camera dolly progress */
  push: number;
}

export function introStage(t: number): IntroStage {
  const { starsEnd, wordsEnd, linesEnd, nameEnd, holdEnd, fadeEnd } = TIMELINE;
  return {
    stars: seg(t, 0.8, starsEnd),
    words: seg(t, 1.6, wordsEnd),
    lines: seg(t, 2.6, linesEnd),
    morph: seg(t, nameEnd - 0.6, nameEnd + 0.2),
    out: seg(t, holdEnd, fadeEnd),
    push: seg(t, 0.8, 5.4),
  };
}
