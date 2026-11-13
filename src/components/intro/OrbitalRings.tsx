import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';

interface RingCfg {
  radius: number;
  tiltX: number;
  tiltZ: number;
  speed: number;
  opacity: number;
}

const RINGS: RingCfg[] = [
  { radius: 2.05, tiltX: Math.PI / 2.15, tiltZ: 0.35, speed: 0.32, opacity: 0.10 },
  { radius: 2.55, tiltX: Math.PI / 1.8, tiltZ: -0.5, speed: -0.22, opacity: 0.07 },
  { radius: 3.05, tiltX: Math.PI / 2.4, tiltZ: 0.15, speed: 0.15, opacity: 0.045 },
];

function OrbitalRing({ cfg }: { cfg: RingCfg }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.MeshBasicMaterial>(null!);
  const geo = useMemo(
    () => new THREE.TorusGeometry(cfg.radius, 0.0035, 6, 160),
    [cfg.radius]
  );

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    ref.current.rotation.z = t * cfg.speed;
    // rings exist only while the orb does
    mat.current.opacity = cfg.opacity * (1 - s.p1) * s.gather;
  });

  return (
    <mesh ref={ref} geometry={geo} rotation={[cfg.tiltX, 0, cfg.tiltZ]}>
      <meshBasicMaterial
        ref={mat}
        color="#f5b942"
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </mesh>
  );
}

export function OrbitalRings() {
  return (
    <group>
      {RINGS.map((r, i) => (
        <OrbitalRing key={i} cfg={r} />
      ))}
    </group>
  );
}
