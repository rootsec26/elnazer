// Single source of truth for the intro timeline (seconds since scene mount).
export const INTRO_T = {
  gatherEnd: 1.15,   // particles fly in and form the neural orb
  m1End: 2.25,       // orb morphs into "Hello"
  m2End: 3.35,       // "Hello" morphs into the brand name
  fadeStart: 3.55,   // particles begin to dissolve
  fadeEnd: 4.05,
} as const;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const easeIO = (x: number) => {
  x = clamp01(x);
  return x * x * x * (x * (x * 6 - 15) + 10); // smootherstep
};

export interface IntroStage {
  gather: number; // 0..1 deep-space -> orb
  m1: number;     // 0..1 orb -> "Hello"
  m2: number;     // 0..1 "Hello" -> brand name
  fade: number;   // 0..1 particle dissolve before the flash
}

export function introStage(t: number): IntroStage {
  const { gatherEnd, m1End, m2End, fadeStart, fadeEnd } = INTRO_T;
  return {
    gather: easeIO(t / gatherEnd),
    m1: easeIO((t - gatherEnd) / (m1End - gatherEnd)),
    m2: easeIO((t - m1End) / (m2End - m1End)),
    fade: easeIO((t - fadeStart) / (fadeEnd - fadeStart)),
  };
}
