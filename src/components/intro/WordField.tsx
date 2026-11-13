import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime, easeIO, clamp01 } from './introTimeline';
import { TIMELINE } from './introTimeline';
import type { SkyData, SkyWord } from './skyLayout';
import { INK } from './introPalette';

// Canvas-texture billboards: word + a tiny sharp star dot beside it.
const texCache = new Map<string, THREE.CanvasTexture>();
function getLabelTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `${text}|${color}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 640; c.height = 200;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  // tiny sharp star dot at the left
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(46, 100, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 74px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.fillText(text, 76, 106);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

export function WordField({ sky, mobile }: { sky: SkyData; mobile: boolean }) {
  const spriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const spriteMats = useRef<(THREE.SpriteMaterial | null)[]>([]);

  const zMin = -10.7, zMax = -3.2;

  const textures = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    sky.words.forEach((w) => {
      const col = w.amber ? INK.amber : INK.tealBright;
      map.set(`${w.text}|${w.amber}`, getLabelTexture(w.text, col));
    });
    return map;
  }, [sky]);

  useEffect(() => () => {
    spriteMats.current.forEach((m) => m?.dispose());
    // textures are cached module-wide; dispose only our own would break reuse
  }, []);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const morphDissolve = s.morph; // words shrink to dots as the morph begins

    sky.words.forEach((w: SkyWord, i: number) => {
      const spr = spriteRefs.current[i];
      const mat = spriteMats.current[i];
      if (!spr || !mat) return;

      // staggered appear inside the words window
      const stag = w.seed * 1.6;
      const ap = easeIO(clamp01((t - (TIMELINE.wordsEnd - 2.4 + stag)) / 0.9));

      // depth of field: near = bigger + slightly lighter, far = smaller + dimmer
      const nearF = clamp01((w.pos.z - zMin) / (zMax - zMin)); // 0 far .. 1 near
      const baseScale = mobile ? 1.35 : 1.0;
      const scale = baseScale * (0.72 + 0.5 * nearF) * (0.55 + 0.45 * ap) * (1 - morphDissolve * 0.92);
      const depthOp = 0.38 + 0.32 * (1 - nearF);
      const opacity = ap * depthOp * 0.75 * (1 - morphDissolve);

      // slow independent float
      spr.position.set(
        w.pos.x,
        w.pos.y + Math.sin(t * 0.35 + w.seed * 9) * 0.07,
        w.pos.z
      );
      spr.scale.set(scale * 2.6, scale * 0.82, 1);
      mat.opacity = opacity;
      spr.visible = opacity > 0.01 && ap > 0.01;
    });
  });

  return (
    <group>
      {sky.words.map((w, i) => (
        <sprite
          key={`${w.text}-${i}`}
          ref={(el) => { spriteRefs.current[i] = el; }}
          position={w.pos.toArray()}
          scale={0.001}
        >
          <spriteMaterial
            ref={(el) => { spriteMats.current[i] = el; }}
            map={textures.get(`${w.text}|${w.amber}`)}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}
