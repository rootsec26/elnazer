import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise } from '@react-three/postprocessing';
import * as THREE from 'three';
import { StarField } from './StarField';
import { WordField } from './WordField';
import { Constellation } from './Constellation';
import { ParticleMorph } from './ParticleMorph';
import { introStage, sceneTime, TIMELINE } from './introTimeline';
import { ensureFontsReady, sampleTextToPoints, type TextSamples } from './textSampler';
import { buildSky, type SkyData } from './skyLayout';
import { INK } from './introPalette';

export type IntroQuality = 'high' | 'low';

function detectQuality(): IntroQuality {
  if (typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as any).deviceMemory || 8;
  const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
  if (mobile || cores <= 4 || mem <= 4) return 'low';
  return 'high';
}

// FPS probe: if the first seconds stutter, drop Noise (scene stays)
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

// camera: slow confident dolly forward into the sky + light pointer parallax
function CameraRig() {
  const { camera, pointer } = useThree();
  const tmp = useRef(new THREE.Vector3());
  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const z = THREE.MathUtils.lerp(11.5, 6.6, s.push) + Math.sin(t * 0.3) * 0.08;
    tmp.current.set(pointer.x * 0.3, pointer.y * 0.18, z);
    camera.position.lerp(tmp.current, 0.05);
    camera.lookAt(0, 0, -3);
  });
  return null;
}

// eases bloom to 0 during the final calm fade — never brighter than rest
function BloomDriver({ bloom, dim }: { bloom: React.RefObject<any>; dim: boolean }) {
  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const base = dim ? 0.2 : 0.3;
    const fx = bloom.current;
    if (fx && typeof fx.intensity === 'number') {
      fx.intensity = base * (1 - s.out);
    }
  });
  return null;
}

interface IntroSceneProps {
  particleCount: number;
  nameText: string;
  mobile: boolean;
  onReady?: () => void;
}

export default function IntroScene({ particleCount, nameText, mobile, onReady }: IntroSceneProps) {
  const quality = useMemo(detectQuality, []);
  const isMobile = mobile;
  const [nameSamples, setNameSamples] = useState<TextSamples | null>(null);
  const [fxLow, setFxLow] = useState(quality === 'low');
  const bloomRef = useRef<any>(null);
  const count = useMemo(
    () => Math.max(3000, Math.round(particleCount * (quality === 'low' ? 0.6 : 1))),
    [particleCount, quality]
  );
  const sky: SkyData = useMemo(() => buildSky(isMobile), [isMobile]);

  const fontName = '700 190px "Segoe UI", Tahoma, "Noto Naskh Arabic", system-ui, sans-serif';

  // fonts + glyph sampling BEFORE the timeline starts
  useEffect(() => {
    let alive = true;
    (async () => {
      await ensureFontsReady();
      // Fit the brand name inside the camera frustum — on narrow/portrait
      // screens a fixed 6.2 world width gets clipped to just a couple
      // of letters, so scale it to the visible width at hold distance.
      const aspect = typeof window !== 'undefined' && window.innerHeight > 0
        ? window.innerWidth / window.innerHeight
        : 1;
      const halfW = Math.tan(THREE.MathUtils.degToRad(45 / 2)) * aspect;
      const fitWidth = 2 * halfW * 6.6 * 0.85; // visible span at closest dolly (z≈6.6), 85% safe margin
      const worldWidth = Math.min(6.2, Math.max(2.0, fitWidth));
      const name = sampleTextToPoints(nameText, { font: fontName, worldWidth, maxSamples: 14000 });
      if (!alive) return;
      setNameSamples(name);
      onReady?.();
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLow = useCallback(() => setFxLow(true), []);

  return (
    <Canvas
      camera={{ position: [0, 0, 11.5], fov: 45 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      style={{ background: INK.bg }}
    >
      <color attach="background" args={[INK.bg]} />
      <CameraRig />
      <FpsProbe onLow={handleLow} />
      <BloomDriver bloom={bloomRef} dim={fxLow} />

      <StarField sky={sky} />
      <WordField sky={sky} mobile={isMobile} />
      <Constellation sky={sky} />
      {nameSamples && (
        <ParticleMorph count={count} name={nameSamples} skyPoints={sky.skyPoints} />
      )}

      <EffectComposer multisampling={0}>
        <Bloom
          ref={bloomRef}
          intensity={fxLow ? 0.2 : 0.3}
          luminanceThreshold={0.6}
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
