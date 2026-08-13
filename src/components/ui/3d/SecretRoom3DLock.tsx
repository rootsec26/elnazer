import { useRef, useState, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface SecretRoom3DLockProps {
  isUnlocked?: boolean;
}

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

function LockMesh({ isUnlocked }: { isUnlocked: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const shackleRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const targetRot = useRef({ x: 0, y: 0 });
  const { pointer } = useThree();

  useFrame((state) => {
    if (!groupRef.current) return;

    if (isUnlocked) {
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x, Math.PI * 4, 0.03
      );
      groupRef.current.rotation.y += 0.03;
    } else {
      if (hovered) {
        targetRot.current.x = pointer.y * 0.5;
        targetRot.current.y = pointer.x * 0.5;
      }
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x, targetRot.current.x, 0.08
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y, targetRot.current.y, 0.08
      );
    }

    if (shackleRef.current) {
      const targetY = isUnlocked ? 0.8 : 0.55;
      const targetRotX = isUnlocked ? -Math.PI / 2 : Math.PI / 2;
      shackleRef.current.position.y = THREE.MathUtils.lerp(
        shackleRef.current.position.y, targetY, 0.06
      );
      shackleRef.current.rotation.x = THREE.MathUtils.lerp(
        shackleRef.current.rotation.x, targetRotX, 0.06
      );
    }
  });

  return (
    <group
      ref={groupRef}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        targetRot.current = { x: 0, y: 0 };
      }}
    >
      <mesh
        ref={shackleRef}
        position={[0, 0.55, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[0.35, 0.07, 12, 20, Math.PI]} />
        <meshStandardMaterial
          color="#d97706"
          metalness={0.7}
          roughness={0.2}
        />
      </mesh>

      <RoundedBox args={[0.7, 0.5, 0.35]} radius={0.06} smoothness={4}>
        <meshStandardMaterial
          color="#d97706"
          metalness={0.6}
          roughness={0.3}
          emissive="#d97706"
          emissiveIntensity={isUnlocked ? 0.3 : 0.05}
        />
      </RoundedBox>

      <mesh position={[0, -0.04, 0.19]}>
        <circleGeometry args={[0.07, 12]} />
        <meshStandardMaterial color="#1a1a2e" />
      </mesh>

      {/* Metallic Gold Circular Disc Base */}
      <mesh position={[0, -0.38, 0]}>
        <cylinderGeometry args={[0.7, 0.75, 0.1, 32]} />
        <meshStandardMaterial
          color="#f59e0b"
          metalness={0.9}
          roughness={0.15}
        />
      </mesh>
      <mesh position={[0, -0.32, 0]}>
        <cylinderGeometry args={[0.58, 0.62, 0.04, 32]} />
        <meshStandardMaterial
          color="#fbbf24"
          metalness={0.95}
          roughness={0.1}
        />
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

export function SecretRoom3DLock({ isUnlocked = false }: SecretRoom3DLockProps) {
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
      <div className="w-full h-full rounded-xl bg-gradient-to-br from-amber-600/20 via-yellow-600/10 to-amber-600/5" />
    );
  }

  return (
    <div className="relative w-full h-full">
      <Canvas camera={{ position: [0, 0, 2.5], fov: 40 }}>
        <Suspense fallback={null}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 5, 5]} intensity={1.5} />
          <pointLight position={[-2, 2, 2]} intensity={0.5} color="#fbbf24" />
          <WebGLGuard />
          <LockMesh isUnlocked={isUnlocked} />
        </Suspense>
      </Canvas>
    </div>
  );
}

export default SecretRoom3DLock;
