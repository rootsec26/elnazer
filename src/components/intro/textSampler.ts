// Pixel-sample rendered text into 3D point positions.
// Canvas 2D handles Arabic shaping correctly (unlike Text3D), so the
// brand name is always formed from real glyph pixels.

export interface TextSamples {
  /** xyz triplets, centered on origin, y-up world space */
  positions: Float32Array;
  count: number;
}

export interface SampleOptions {
  /** CSS font shorthand, e.g. '700 150px "Segoe UI", Tahoma, sans-serif' */
  font: string;
  canvasWidth?: number;
  canvasHeight?: number;
  /** world-space width the text should span */
  worldWidth?: number;
  /** max points to keep (rest are randomly resampled over) */
  maxSamples?: number;
  alphaThreshold?: number;
}

const FONTS_TIMEOUT_MS = 1500;

export async function ensureFontsReady(): Promise<void> {
  try {
    if (typeof document === 'undefined' || !document.fonts) return;
    await Promise.race([
      document.fonts.ready,
      new Promise((r) => setTimeout(r, FONTS_TIMEOUT_MS)),
    ]);
  } catch {
    /* fonts API unavailable — proceed anyway */
  }
}

export function sampleTextToPoints(text: string, opts: SampleOptions): TextSamples {
  const w = opts.canvasWidth ?? 2048;
  const h = opts.canvasHeight ?? 512;
  const worldW = opts.worldWidth ?? 6.0;
  const maxSamples = opts.maxSamples ?? 20000;
  const alphaThreshold = opts.alphaThreshold ?? 120;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, w, h);
  ctx.font = opts.font;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000'; // alpha mask only — color is irrelevant
  ctx.fillText(text, w / 2, h / 2 + h * 0.04);

  const { data } = ctx.getImageData(0, 0, w, h);
  const pts: number[] = [];
  let minX = w, maxX = 0, minY = h, maxY = 0;
  const step = 2; // 2px sampling is plenty dense at this resolution
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        pts.push(x, y);
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (pts.length === 0) {
    return { positions: new Float32Array(0), count: 0 };
  }

  const wpx = Math.max(1, maxX - minX);
  const hpx = Math.max(1, maxY - minY);
  const worldH = worldW * (hpx / wpx);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const n = pts.length / 2;

  // reservoir-style uniform pick of up to maxSamples
  const out = new Float32Array(maxSamples * 3);
  const take = Math.min(n, maxSamples);
  const stride = n / take;
  let k = 0;
  for (let s = 0; s < take; s++) {
    const i = Math.min(n - 1, Math.floor(s * stride));
    const px = pts[i * 2];
    const py = pts[i * 2 + 1];
    out[k * 3] = ((px - cx) / wpx) * worldW;
    out[k * 3 + 1] = -((py - cy) / hpx) * worldH; // canvas y-down -> world y-up
    out[k * 3 + 2] = (Math.random() - 0.5) * 0.12;
    k++;
  }
  return { positions: out.subarray(0, k * 3), count: k };
}
