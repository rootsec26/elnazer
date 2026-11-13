// ── Intro timeline: single source of truth (seconds) ─────────────────────
// Adjust these values to retime the whole cinematic sequence.
export const TIMELINE = {
  dotPulseEnd: 0.8,     // golden dot heartbeat + halo
  inflowEnd: 2.4,       // spiral particle inflow -> neural orb
  morphHelloEnd: 3.4,   // orb -> "Hello"
  morphNameEnd: 4.6,    // "Hello" -> brand name
  textInEnd: 5.2,       // tagline fade/blur + progress bar
  flashEnd: 6.0,        // golden flash fills screen
  sceneDone: 6.2,       // particles fully resolved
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
  /** 0..1 final dissolve under the flash */
  out: number;
  /** 0..1 golden flash intensity (for bloom/CA boost) */
  flash: number;
  /** camera push-out progress */
  push: number;
}

export function introStage(t: number): IntroStage {
  const { dotPulseEnd, inflowEnd, morphHelloEnd, morphNameEnd, textInEnd, flashEnd } = TIMELINE;
  const gather = seg(t, dotPulseEnd, inflowEnd);
  const p1 = seg(t, inflowEnd + 0.0, morphHelloEnd);
  // brief liquid pause between the two morphs
  const p2 = seg(t, morphHelloEnd + 0.2, morphNameEnd);
  const out = seg(t, flashEnd - 0.5, flashEnd + 0.2);
  // flash ramps in fast then releases
  const flashIn = easeIO((t - (textInEnd - 0.1)) / 0.55);
  const flashOut = 1 - easeIO((t - (flashEnd - 0.35)) / 0.65);
  const flash = Math.max(0, Math.min(flashIn, flashOut));
  return {
    gather,
    p1,
    p2,
    out,
    flash,
    push: gather,
  };
}
