import * as THREE from 'three';

// Shared sky layout — words, constellation edges and the particle-morph
// start volume all derive from this so everything lines up.

export const SKY_WORDS = [
  'Hello', 'Read', 'Write', 'Listen', 'Speak', 'Grammar', 'Vocabulary',
  'Fluent', 'Confident', 'Practice', 'Learn', 'Story', 'Think', 'Grow',
  'Dream', 'Success', 'Pronunciation', 'Reading', 'Writing', 'Words',
  'Ideas', 'Voice',
];

export interface SkyWord {
  text: string;
  pos: THREE.Vector3;
  seed: number;
  amber: boolean;
}

export interface SkyEdge {
  ax: number; ay: number; az: number;
  bx: number; by: number; bz: number;
  alpha: number;
  reveal: number;
}

export interface SkyData {
  stars: { pos: Float32Array; seed: Float32Array; count: number };
  words: SkyWord[];
  edges: SkyEdge[];
  /** positions the morph particles start from (words + star subsample) */
  skyPoints: Float32Array;
}

const STAR_COUNT_DESKTOP = 1500;
const STAR_COUNT_MOBILE = 500;
const WORD_COUNT_DESKTOP = 22;
const WORD_COUNT_MOBILE = 10;

// deterministic-ish rng so layout is stable per mount
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildSky(mobile: boolean): SkyData {
  const rand = mulberry32(mobile ? 7 : 42);

  // ── stars: wide 3D volume, varied depths ──
  const sc = mobile ? STAR_COUNT_MOBILE : STAR_COUNT_DESKTOP;
  const spos = new Float32Array(sc * 3);
  const sseed = new Float32Array(sc);
  for (let i = 0; i < sc; i++) {
    spos[i * 3] = (rand() - 0.5) * 20;
    spos[i * 3 + 1] = (rand() - 0.5) * 11;
    spos[i * 3 + 2] = -2 - rand() * 13; // depth -2 .. -15
    sseed[i] = rand();
  }

  // ── words: scattered, non-overlapping, depth-varied ──
  const wc = mobile ? WORD_COUNT_MOBILE : WORD_COUNT_DESKTOP;
  const wordList = mobile
    ? SKY_WORDS.filter((_, i) => i % 2 === 0).slice(0, WORD_COUNT_MOBILE)
    : SKY_WORDS.slice(0, WORD_COUNT_DESKTOP);
  const words: SkyWord[] = [];
  const minDist = mobile ? 1.9 : 1.6;
  let guard = 0;
  while (words.length < wc && guard++ < 8000) {
    const x = (rand() - 0.5) * 15;
    const y = (rand() - 0.5) * 7.5;
    const z = -3.2 - rand() * 7.5;
    let ok = true;
    for (const w of words) {
      const dx = w.pos.x - x, dy = w.pos.y - y, dz = (w.pos.z - z) * 0.6;
      if (dx * dx + dy * dy + dz * dz < minDist * minDist) { ok = false; break; }
    }
    if (!ok) continue;
    words.push({
      text: wordList[words.length % wordList.length],
      pos: new THREE.Vector3(x, y, z),
      seed: rand(),
      amber: rand() < 0.22,
    });
  }

  // ── constellation edges: each word -> 2 nearest words ──
  const pairSet = new Set<string>();
  const edges: SkyEdge[] = [];
  words.forEach((w, i) => {
    const dists = words
      .map((o, j) => ({ j, d: w.pos.distanceToSquared(o.pos) }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const { j } of dists) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (pairSet.has(key)) continue;
      pairSet.add(key);
      const o = words[j];
      const dist = Math.sqrt(w.pos.distanceToSquared(o.pos));
      edges.push({
        ax: w.pos.x, ay: w.pos.y, az: w.pos.z,
        bx: o.pos.x, by: o.pos.y, bz: o.pos.z,
        alpha: Math.min(0.18, Math.max(0.08, 0.5 - dist * 0.03)),
        reveal: rand(),
      });
    }
  });
  // shuffle reveal thresholds so lines draw on organically
  edges.forEach((e) => { e.reveal = rand(); });

  // ── morph start volume: word positions (dense) + star subsample ──
  const pts: number[] = [];
  words.forEach((w) => {
    for (let k = 0; k < 90; k++) pts.push(w.pos.x, w.pos.y, w.pos.z);
  });
  for (let i = 0; i < sc; i += 3) pts.push(spos[i * 3], spos[i * 3 + 1], spos[i * 3 + 2]);

  return {
    stars: { pos: spos, seed: sseed, count: sc },
    words,
    edges,
    skyPoints: new Float32Array(pts),
  };
}
