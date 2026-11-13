import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import * as THREE from 'three';
import { NeuralOrb } from './NeuralOrb';
import { ParticleMorph } from './ParticleMorph';
import { OrbitalRings } from './OrbitalRings';
import { DustField } from './DustField';
import { introStage, sceneTime, TIMELINE } from './introTimeline';
import { ensureFontsReady, sampleTextToPoints, type TextSamples } from './textSampler';

export type IntroQuality = 'high' | 'low';

function detectQuality(): IntroQuality {
  if (typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as any).deviceMemory || 8;
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
  if (mobile || cores <= 4 || mem <= 4) return 'low';
  return 'high';
}

// FPS probe: if the first seconds stutter, drop post FX (particles stay)
function FpsProbe({ onLow }: { onLow: () => void }) {
  const frames = useRef(0);
  const elapsed = useRef(0);
  const done = useRef(false);
  useFrame((_, dt) => {
    if (done.current) return;
    elapsed.current += dt;
    frames.current += 1;
    if (elapsed.current > 1.4) {
      done.current = true;
      if (frames.current / elapsed.current < 42) onLow();
    }
  });
  return null;
}

// camera: slow push-out + barely-there pointer parallax
function CameraRig() {
  const { camera, pointer } = useThree();
  const tmp = useRef(new THREE.Vector3());
  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const z = THREE.MathUtils.lerp(4.9, 7.1, s.push) + Math.sin(t * 0.4) * 0.05;
    tmp.current.set(pointer.x * 0.35, 0.15 + pointer.y * 0.22, z);
    camera.position.lerp(tmp.current, 0.06);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

// eases bloom intensity to 0 during the final calm fade — nothing ever
// gets brighter than its resting level
function BloomDriver({ bloom, dim }: { bloom: React.RefObject<any>; dim: boolean }) {
  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const base = dim ? 0.45 : 0.6;
    const fx = bloom.current;
    if (fx && typeof fx.intensity === 'number') {
      fx.intensity = base * (1 - s.out);
    }
  });
  return null;
}

interface IntroSceneProps {
  particleCount: number;
  helloText: string;
  nameText: string;
  onReady?: () => void;
}

export default function IntroScene({ particleCount, helloText, nameText, onReady }: IntroSceneProps) {
  const quality = useMemo(detectQuality, []);
  const isMobile = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches,
    []
  );
  const [samples, setSamples] = useState<{ hello: TextSamples; name: TextSamples } | null>(null);
  const [fxLow, setFxLow] = useState(quality === 'low');
  const bloomRef = useRef<any>(null);

  const fontHello = '700 170px system-ui, -apple-system, "Segoe UI", sans-serif';
  const fontName = '700 190px "Segoe UI", Tahoma, "Noto Naskh Arabic", system-ui, sans-serif';

  // fonts + glyph sampling BEFORE the timeline starts
  useEffect(() => {
    let alive = true;
    (async () => {
      await ensureFontsReady();
      const hello = sampleTextToPoints(helloText, { font: fontHello, worldWidth: 5.6, maxSamples: 24000 });
      const name = sampleTextToPoints(nameText, { font: fontName, worldWidth: 6.4, maxSamples: 16000 });
      if (!alive) return;
      setSamples({ hello, name });
      onReady?.();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLow = useCallback(() => setFxLow(true), []);

  return (
    <Canvas
      camera={{ position: [0, 0.15, 4.9], fov: 45 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      style={{ background: '#07070C' }}
    >
      <color attach="background" args={['#07070C']} />
      <CameraRig />
      <FpsProbe onLow={handleLow} />
      <BloomDriver bloom={bloomRef} dim={fxLow} />

      <DustField />
      <OrbitalRings />
      <NeuralOrb nodeCount={fxLow ? 90 : 140} />
      {samples && (
        <ParticleMorph count={particleCount} hello={samples.hello} name={samples.name} />
      )}

      <EffectComposer multisampling={0}>
        <Bloom
          ref={bloomRef}
          intensity={fxLow ? 0.45 : 0.6}
          luminanceThreshold={0.5}
          luminanceSmoothing={0.4}
          mipmapBlur
          radius={0.7}
        />
        <Vignette offset={0.22} darkness={0.6} />
        {!fxLow && <Noise opacity={0.02} />}
      </EffectComposer>
    </Canvas>
  );
}

export { TIMELINE };
