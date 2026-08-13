import { useRef, useEffect, useState, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

function WebGLGuard() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };

    const handleContextRestored = () => {
      gl.setAnimationLoop(null);
    };

    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      gl.dispose();
    };
  }, [gl, scene]);

  return null;
}

function TrophyMesh() {
  const groupRef = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  const targetRot = useRef({ x: 0, y: 0 });

  useFrame((state) => {
    if (!groupRef.current) return;

    const t = state.clock.getElapsedTime();

    groupRef.current.position.y = Math.sin(t * 0.8) * 0.15;

    groupRef.current.rotation.y += 0.008;

    targetRot.current.x = pointer.y * 0.3;
    targetRot.current.y = pointer.x * 0.3;

    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRot.current.x,
      0.04
    );
  });

  const cupMat = (
    <meshStandardMaterial
      color="#F59E0B"
      metalness={0.9}
      roughness={0.1}
      emissive="#FCD34D"
      emissiveIntensity={0.2}
    />
  );

  return (
    <group ref={groupRef}>
      <mesh position={[0, -0.8, 0]}>
        <cylinderGeometry args={[0.5, 0.6, 0.15, 28]} />
        {cupMat}
      </mesh>

      <mesh position={[0, -0.3, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 0.8, 12]} />
        {cupMat}
      </mesh>

      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.25, 0.5, 0.55, 28, 1, true]} />
        {cupMat}
      </mesh>

      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 0.05, 28]} />
        {cupMat}
      </mesh>

      <mesh position={[-0.38, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.15, 0.04, 8, 14, Math.PI]} />
        {cupMat}
      </mesh>

      <mesh position={[0.38, 0.2, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.15, 0.04, 8, 14, Math.PI]} />
        {cupMat}
      </mesh>
    </group>
  );
}

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export function Leaderboard3DTrophy() {
  const [isMounted, setIsMounted] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    setIsMounted(true);
    setWebglSupported(supportsWebGL());
  }, []);

  if (!isMounted) {
    return <div className="w-full h-full bg-transparent" />;
  }

  if (!webglSupported) {
    return (
      <div className="w-full h-full rounded-full bg-gradient-to-br from-amber-500/20 via-yellow-500/10 to-amber-500/5" />
    );
  }

  return (
    <div className="relative w-full h-full">
      <Canvas camera={{ position: [0, 0, 3], fov: 38 }}>
        <Suspense fallback={null}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 5, 5]} intensity={1.5} />
          <pointLight position={[-3, 3, 3]} intensity={0.6} color="#fbbf24" />
          <WebGLGuard />
          <TrophyMesh />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default Leaderboard3DTrophy;
