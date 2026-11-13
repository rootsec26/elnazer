import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';

const DUST_COUNT = 650;

// soft far-field dust — barely-there warm specks with slow parallax drift
export function DustField() {
  const points = useRef<THREE.Points>(null!);
  const mat = useRef<THREE.PointsMaterial>(null!);

  const positions = useMemo(() => {
    const arr = new Float32Array(DUST_COUNT * 3);
    for (let i = 0; i < DUST_COUNT; i++) {
      const r = 9 + Math.random() * 9;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(ph) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
      arr[i * 3 + 2] = r * Math.cos(ph) * 0.5 - 4;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const g = points.current;
    g.rotation.y = t * 0.012;
    g.rotation.x = Math.sin(t * 0.05) * 0.03;
    // dust drifts slightly with camera parallax (pointer.x adds depth cue)
    g.position.x = state.pointer.x * 0.6;
    g.position.y = -state.pointer.y * 0.35;
    mat.current.opacity = 0.4 * (1 - s.p1 * 0.6) * (1 - s.out);
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={mat}
        color="#a68a5e"
        size={0.035}
        transparent
        opacity={0.4}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}
