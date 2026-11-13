import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { NeuralOrb } from './NeuralOrb';
import { ParticleMorph } from './ParticleMorph';

function isWeakDevice() {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as any).deviceMemory || 8;
  return cores <= 4 || mem <= 4;
}

// gentle pointer parallax on the camera
function CameraRig() {
  const { camera, pointer } = useThree();
  const target = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    target.current.set(pointer.x * 0.45, pointer.y * 0.3, 7);
    camera.position.lerp(target.current, Math.min(1, dt * 2.2));
    camera.lookAt(0, 0, 0);
  });
  return null;
}

interface IntroSceneProps {
  particleCount: number;
  word1: string;
  word2: string;
}

export default function IntroScene({ particleCount, word1, word2 }: IntroSceneProps) {
  const weak = useMemo(isWeakDevice, []);
  const isMobile = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches,
    []
  );

  const font1 = '700 120px system-ui, -apple-system, "Segoe UI", sans-serif';
  const font2 = '700 150px "Segoe UI", Tahoma, "Noto Naskh Arabic", system-ui, sans-serif';

  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 42 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
      style={{ background: '#05050A' }}
    >
      <color attach="background" args={['#05050A']} />
      <CameraRig />
      <NeuralOrb />
      <ParticleMorph
        count={particleCount}
        word1={word1}
        word2={word2}
        font1={font1}
        font2={font2}
      />
      {!weak && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={1.15}
            luminanceThreshold={0.12}
            luminanceSmoothing={0.25}
            mipmapBlur
            radius={0.72}
          />
          <Vignette offset={0.22} darkness={0.72} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
