import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/**
 * Minimal "hologram dock" under the tower — just two thin, low-opacity
 * concentric rings lying flat, slowly pulsing. No disc, no glow ball,
 * no beam — it must never look like a sphere.
 * The tower itself is NOT animated so camera framing and hit proxies stay stable.
 */

const REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function HoloDock() {
  const ringBlue = useRef<THREE.Mesh>(null!);
  const ringGold = useRef<THREE.Mesh>(null!);

  useFrame((state) => {
    if (REDUCED) return;
    const t = state.clock.elapsedTime;
    if (ringBlue.current) {
      (ringBlue.current.material as THREE.MeshBasicMaterial).opacity =
        0.2 + 0.1 * Math.sin(t * 1.2);
    }
    if (ringGold.current) {
      (ringGold.current.material as THREE.MeshBasicMaterial).opacity =
        0.14 + 0.08 * Math.sin(t * 0.9 + 1.7);
    }
  });

  return (
    <group raycast={() => null}>
      {/* brand blue ring */}
      <mesh
        ref={ringBlue}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.03, 0]}
        renderOrder={-40}
        raycast={() => null}
      >
        <ringGeometry args={[6.9, 6.98, 96]} />
        <meshBasicMaterial
          color="#2563eb"
          transparent
          opacity={0.28}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* faint gold ring */}
      <mesh
        ref={ringGold}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.045, 0]}
        renderOrder={-40}
        raycast={() => null}
      >
        <ringGeometry args={[8.1, 8.16, 96]} />
        <meshBasicMaterial
          color="#d4a24e"
          transparent
          opacity={0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
