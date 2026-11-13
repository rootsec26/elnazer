// ── Intro timeline: single source of truth (seconds) ─────────────────────
// Adjust these values to retime the whole cinematic sequence.
export const TIMELINE = {
  dotPulseEnd: 0.8,   // calm golden dot heartbeat + halo
  inflowEnd: 2.6,     // spiral particle inflow -> neural orb
  helloEnd: 3.6,      // orb -> "Hello"
  nameEnd: 4.8,       // "Hello" -> brand name (morph starts ~3.8)
  holdEnd: 6.0,       // name + tagline hold, readable
  fadeEnd: 6.6,       // particles calm down and fade out
  irisEnd: 7.8,       // ~1.2s soft iris reveal of the home page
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
  /** 0..1 particles fly in and form the orb */
  gather: number;
  /** 0..1 orb -> "Hello" */
  p1: number;
  /** 0..1 "Hello" -> brand name */
  p2: number;
  /** 0..1 final calm fade-out (no flash — gentle only) */
  out: number;
  /** camera push-out progress */
  push: number;
}

export function introStage(t: number): IntroStage {
  const { dotPulseEnd, inflowEnd, helloEnd, nameEnd, holdEnd, fadeEnd } = TIMELINE;
  const gather = seg(t, dotPulseEnd, inflowEnd);
  const p1 = seg(t, inflowEnd, helloEnd);
  // brief liquid pause between the two morphs
  const p2 = seg(t, helloEnd + 0.2, nameEnd);
  const out = seg(t, holdEnd, fadeEnd);
  return {
    gather,
    p1,
    p2,
    out,
    push: gather,
  };
}
