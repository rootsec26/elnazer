import * as THREE from "three";

/**
 * Procedural Eiffel Tower profile.
 * Scale: 1 unit = 10 m. Total height 33 units (330 m incl. antenna).
 */

export const BRONZE_COLOR = "#5f4e43";
export const BRONZE_MATERIAL = {
  metalness: 0.8,
  roughness: 0.38,
  envMapIntensity: 1.45,
} as const;

/** Main iron members read ~38% chunkier so the tower is not a wireframe. */
const STRUCTURE_THICKNESS = 1.38;

export const TOWER = {
  /** half-width (corner beam distance from axis) at ground, units */
  groundHalfWidth: 6.25,
  floor1: { y: 5.7, halfWidth: 3.25 },
  floor2: { y: 11.5, halfWidth: 1.5 },
  floor3: { y: 27.6, halfWidth: 0.8 },
  lantern: { y: 30, halfWidth: 0.25 },
  tip: 33,
} as const;

/** [y, halfWidth] control points — produces the real concave leg curve. */
const PROFILE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 6.25],
  [5.7, 3.25],
  [11.5, 1.5],
  [20, 1.05],
  [27.6, 0.8],
  [30, 0.25],
  [32.6, 0.06],
];

const profileCurve = new THREE.CatmullRomCurve3(
  PROFILE_POINTS.map(([y, w]) => new THREE.Vector3(y, w, 0)),
  false,
  "catmullrom",
  0.5
);

const SAMPLES = 640;
const YS: number[] = [];
const WS: number[] = [];
{
  const pairs = profileCurve
    .getPoints(SAMPLES)
    .map((p) => [p.x, p.y] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  for (const [y, w] of pairs) {
    YS.push(y);
    WS.push(Math.max(0.03, w));
  }
}

/** Half-width of the tower's corner-beam square at height y (units). */
export function widthAt(y: number): number {
  if (y <= YS[0]) return WS[0];
  if (y >= YS[YS.length - 1]) return WS[WS.length - 1];
  let lo = 0;
  let hi = YS.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (YS[mid] <= y) lo = mid;
    else hi = mid;
  }
  const t = (y - YS[lo]) / (YS[hi] - YS[lo]);
  return WS[lo] + (WS[hi] - WS[lo]) * t;
}

/** Half-size of a corner column's square cross-section at height y. */
export function columnOffsetAt(y: number): number {
  const w = widthAt(y);
  return Math.min(0.22, Math.max(0.05, w * 0.055));
}

/** Radius of a corner column tube at height y. */
export function columnRadiusAt(y: number): number {
  return (0.035 + 0.07 * Math.max(0, 1 - y / 30)) * STRUCTURE_THICKNESS;
}

/** Radius of a lattice brace at height y. */
export function braceRadiusAt(y: number): number {
  return 0.045 + 0.095 * Math.max(0, 1 - y / 28);
}

export interface BeamSegment {
  a: [number, number, number];
  b: [number, number, number];
  r: number;
}

/** The 4 tower corners at height y, ordered as a loop: (-,+) (+,+) (+,-) (-,-). */
export function cornersAt(y: number): Array<[number, number]> {
  const w = widthAt(y);
  return [
    [-w, w],
    [w, w],
    [w, -w],
    [-w, -w],
  ];
}

/** Lattice ring levels: dense near the bottom, sparser toward the top. */
export function lowerLevels(): number[] {
  const levels: number[] = [];
  let y = 0.7;
  while (y < 11.3) {
    levels.push(y);
    y += 0.26 + 0.032 * y;
  }
  if (levels[levels.length - 1] < 11.15) levels.push(11.3);
  return levels;
}

/**
 * Base zone (ground → just under floor 1): ONLY 3 ring levels so the X
 * cross-bracing reads as dominant iron lattice, not wooden slats.
 */
export function baseLevels(): number[] {
  return [0.8, 2.6, 5.5];
}

export function upperLevels(): number[] {
  const levels: number[] = [];
  let y = 12.0;
  while (y < 27.2) {
    levels.push(y);
    y += 0.95 + 0.025 * (y - 11.5);
  }
  if (levels[levels.length - 1] < 27.1) levels.push(27.3);
  return levels;
}

/**
 * Build lattice members (horizontal rings + X cross-bracing on all 4 faces)
 * for consecutive level pairs. Radius tapers with height.
 * `ringEvery` keeps horizontal rings only at key levels (X braces stay dense)
 * so the legs don't read as wooden slats.
 */
export function buildLatticeSegments(
  levels: number[],
  ringEvery = 1,
  /** optional explicit ring heights — rings are only added at the nearest level to each */
  ringHeights?: number[],
  /** radius multipliers — base zone uses thin rings + slightly thicker X braces */
  opts?: { ringMul?: number; braceMul?: number }
): BeamSegment[] {
  const segs: BeamSegment[] = [];
  const ringMul = opts?.ringMul ?? 1;
  const braceMul = opts?.braceMul ?? 1;
  const ringRadius = (y: number) => braceRadiusAt(y) * 0.55 * ringMul;

  const ringIdx = new Set<number>();
  if (ringHeights) {
    for (const target of ringHeights) {
      let best = 0;
      let bestD = Infinity;
      levels.forEach((y, i) => {
        const d = Math.abs(y - target);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      ringIdx.add(best);
    }
    ringIdx.add(levels.length - 1);
  }

  levels.forEach((y, i) => {
    const isRing = ringHeights ? ringIdx.has(i) : i % ringEvery === 0 || i === levels.length - 1;
    if (!isRing) return;
    const r = ringRadius(y);
    const c = cornersAt(y);
    for (let k = 0; k < 4; k++) {
      const [x1, z1] = c[k];
      const [x2, z2] = c[(k + 1) % 4];
      segs.push({ a: [x1, y, z1], b: [x2, y, z2], r });
    }
  });

  for (let i = 0; i < levels.length - 1; i++) {
    const ya = levels[i];
    const yb = levels[i + 1];
    const ca = cornersAt(ya);
    const cb = cornersAt(yb);
    const r = braceRadiusAt(yb) * braceMul * STRUCTURE_THICKNESS;

    // Per face: two diagonals forming an X between level a and level b.
    // Face z=+: corners index 0 (-,+) and 1 (+,+)
    // Face x=+: corners index 1 (+,+) and 2 (+,-)
    // Face z=-: corners index 2 (+,-) and 3 (-,-)
    // Face x=-: corners index 3 (-,-) and 0 (-,+)
    for (let f = 0; f < 4; f++) {
      const i0 = f;
      const i1 = (f + 1) % 4;
      const a0: [number, number, number] = [ca[i0][0], ya, ca[i0][1]];
      const a1: [number, number, number] = [ca[i1][0], ya, ca[i1][1]];
      const b0: [number, number, number] = [cb[i0][0], yb, cb[i0][1]];
      const b1: [number, number, number] = [cb[i1][0], yb, cb[i1][1]];
      segs.push({ a: a0, b: b1, r });
      segs.push({ a: a1, b: b0, r });
    }
  }

  return segs;
}

/** Warm golden light positions: 4 per lattice level + arch apexes. */
export function lightPositions(levels: number[]): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  for (const y of levels) {
    const w = widthAt(y) * 0.985;
    pts.push([-w, y, w], [w, y, w], [w, y, -w], [-w, y, -w]);
  }
  return pts;
}

/** Extra golden accents concentrated on the platforms and lantern so the
 *  silhouette reads from the base all the way to the antenna tip. */
export function accentLightPositions(): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  const ring = (y: number, radius: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      pts.push([Math.cos(a) * radius, y, Math.sin(a) * radius]);
    }
  };

  ring(TOWER.floor1.y + 0.38, TOWER.floor1.halfWidth + 0.55, 8);
  ring(TOWER.floor2.y + 0.38, TOWER.floor2.halfWidth + 0.5, 8);
  ring(TOWER.floor3.y + 0.38, TOWER.floor3.halfWidth + 0.45, 8);
  ring(TOWER.lantern.y + 0.55, 0.85, 6);
  ring(31.7, 0.3, 4);
  ring(32.45, 0.12, 4);
  return pts;
}
