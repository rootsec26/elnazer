// ── Intro timeline: single source of truth (seconds) ─────────────────────
// Adjust these values to retime the whole cinematic sequence.
export const TIMELINE = {
  dotPulseEnd: 0.8,   // calm teal dot heartbeat + halo
  appearEnd: 2.6,     // neural network layers + edges draw on (L -> R)
  wordsEnd: 3.2,      // English input words finish appearing
  wavesStart: 3.0,    // forward-pass signal waves begin
  wavesEnd: 5.0,      // last wave reaches the output layer
  nameEnd: 6.0,       // network morphs into "الناظر"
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
// When active, sceneTime() returns the manual clock instead of the R3F
// elapsed time, so the whole GPU timeline can be scrubbed/paused.
export const debugClock = {
  active: false,
  paused: false,
  time: 0,
  epoch: 0, // bumped on restart so one-shot effects can retrigger
};

export function sceneTime(elapsed: number, dt: number): number {
  if (!debugClock.active) return elapsed;
  if (!debugClock.paused) debugClock.time += dt;
  return debugClock.time;
}

export interface IntroStage {
  /** 0..1 network layers/edges draw on */
  appear: number;
  /** 0..1 input English words fade/scale in */
  words: number;
  /** 0..1 forward-pass wave clock */
  wave: number;
  /** 0..1 network -> "الناظر" morph */
  morph: number;
  /** 0..1 final calm fade-out */
  out: number;
  /** camera push-out progress */
  push: number;
}

export function introStage(t: number): IntroStage {
  const { appearEnd, wordsEnd, wavesStart, wavesEnd, nameEnd, holdEnd, fadeEnd } = TIMELINE;
  return {
    appear: seg(t, 0.8, appearEnd),
    words: seg(t, 2.0, wordsEnd),
    wave: seg(t, wavesStart, wavesEnd),
    morph: seg(t, nameEnd - 0.4, nameEnd + 0.4),
    out: seg(t, holdEnd, fadeEnd),
    push: seg(t, 0.8, appearEnd),
  };
}
