import { useMemo, useRef, useEffect, useState, Suspense, ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, RoundedBox, Edges } from '@react-three/drei';
import * as THREE from 'three';

/* ────────────────────────────────────────────────────────────
   Shared WebGL safety guard (context-lost + disposal hygiene)
   ──────────────────────────────────────────────────────────── */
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

function supportsWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('webgl2'));
  } catch {
    return false;
  }
}

/* ────────────────────────────────────────────────────────────
   Luxurious colored glass material
   ──────────────────────────────────────────────────────────── */
function GlassMat({
  color,
  opacity = 0.42,
  transmission = 0.75,
  ...props
}: {
  color: string;
  opacity?: number;
  transmission?: number;
  [key: string]: any;
}) {
  return (
    <meshPhysicalMaterial
      color={color}
      transparent
      opacity={opacity}
      roughness={0.04}
      metalness={0.12}
      clearcoat={1}
      clearcoatRoughness={0.08}
      transmission={transmission}
      thickness={0.8}
      ior={1.5}
      envMapIntensity={1.35}
      {...props}
    />
  );
}

/* Idle float + slow spin + subtle pointer parallax */
function SpinGroup({ children, speed = 0.009 }: { children: ReactNode; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  const { pointer } = useThree();

  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const t = state.clock.getElapsedTime();
    g.position.y = Math.sin(t * 0.9) * 0.1;
    g.rotation.y += speed;
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, pointer.y * 0.22, 0.05);
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, pointer.x * 0.14, 0.05);
  });

  return <group ref={ref}>{children}</group>;
}

/* Shared lighting + studio environment for glass reflections */
function GlassLights() {
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 6, 4]} intensity={1.5} />
      <directionalLight position={[-4, 2, -5]} intensity={0.45} />
      <pointLight position={[0, 4, 2]} intensity={0.6} />
      <Environment resolution={256}>
        <Lightformer intensity={2.2} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[9, 9, 1]} />
        <Lightformer intensity={1} position={[-4, 1, 0]} rotation-y={Math.PI / 2} scale={[14, 0.6, 1]} />
        <Lightformer intensity={1} position={[4, 1, 0]} rotation-y={-Math.PI / 2} scale={[14, 0.6, 1]} />
        <Lightformer intensity={0.6} position={[0, -4, 0]} rotation-x={-Math.PI / 2} scale={[9, 9, 1]} />
      </Environment>
    </>
  );
}

/* ────────────────────────────────────────────────────────────
   1st Secondary — Detailed BLUE glass school building
   ──────────────────────────────────────────────────────────── */
function SchoolMesh() {
  const roofShape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.44, 0);
    s.lineTo(0, 0.46);
    s.lineTo(0.44, 0);
    s.closePath();
    return s;
  }, []);

  const B = '#3b82f6'; // bright blue
  const D = '#1d4ed8'; // deep blue
  const L = '#bfdbfe'; // light blue

  return (
    <group>
      {/* Base platform */}
      <RoundedBox args={[1.2, 0.12, 0.95]} radius={0.05} position={[0, -0.74, 0]}>
        <GlassMat color={D} opacity={0.38} />
        <Edges color="#93c5fd" />
      </RoundedBox>

      {/* Main body */}
      <RoundedBox args={[0.85, 0.56, 0.6]} radius={0.04} position={[0, -0.29, 0]}>
        <GlassMat color={B} opacity={0.4} />
        <Edges color="#93c5fd" />
      </RoundedBox>

      {/* Triangular prism roof */}
      <mesh position={[0, 0.02, -0.33]}>
        <extrudeGeometry args={[roofShape, { depth: 0.66, bevelEnabled: false }]} />
        <GlassMat color={D} opacity={0.46} />
      </mesh>

      {/* Door */}
      <RoundedBox args={[0.17, 0.25, 0.05]} radius={0.04} position={[0, -0.4, 0.33]}>
        <GlassMat color={D} opacity={0.6} />
      </RoundedBox>

      {/* Windows */}
      <RoundedBox args={[0.13, 0.16, 0.04]} radius={0.02} position={[-0.21, -0.22, 0.33]}>
        <GlassMat color={L} opacity={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.13, 0.16, 0.04]} radius={0.02} position={[0.21, -0.22, 0.33]}>
        <GlassMat color={L} opacity={0.5} />
      </RoundedBox>

      {/* Flag pole + flag */}
      <mesh position={[0.36, 0.28, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.42, 8]} />
        <GlassMat color="#1e293b" opacity={0.7} />
      </mesh>
      <mesh position={[0.47, 0.42, 0]}>
        <boxGeometry args={[0.13, 0.08, 0.008]} />
        <GlassMat color="#f59e0b" opacity={0.75} transmission={0.2} />
      </mesh>
    </group>
  );
}

/* ────────────────────────────────────────────────────────────
   2nd Secondary — Detailed GREEN glass book with ribbon
   ──────────────────────────────────────────────────────────── */
function BookMesh() {
  const G = '#10b981'; // emerald
  const D = '#047857'; // deep emerald
  const L = '#a7f3d0'; // light mint

  return (
    <group>
      {/* Base platform */}
      <RoundedBox args={[1.28, 0.1, 0.98]} radius={0.05} position={[0, -0.78, 0]}>
        <GlassMat color={D} opacity={0.34} />
        <Edges color="#6ee7b7" />
      </RoundedBox>

      {/* Closed cover beneath */}
      <RoundedBox args={[1.06, 0.09, 0.8]} radius={0.03} position={[0, -0.44, 0]}>
        <GlassMat color={D} opacity={0.42} />
        <Edges color="#6ee7b7" />
      </RoundedBox>

      {/* Open pages — left side */}
      <RoundedBox args={[0.52, 0.065, 0.72]} radius={0.015} position={[-0.26, 0.1, 0]} rotation={[0, 0, -0.42]}>
        <GlassMat color={G} opacity={0.42} />
        <Edges color="#a7f3d0" />
      </RoundedBox>
      <RoundedBox args={[0.52, 0.04, 0.72]} radius={0.015} position={[-0.27, 0.155, 0]} rotation={[0, 0, -0.42]}>
        <GlassMat color={L} opacity={0.4} />
      </RoundedBox>

      {/* Open pages — right side */}
      <RoundedBox args={[0.52, 0.065, 0.72]} radius={0.015} position={[0.26, 0.1, 0]} rotation={[0, 0, 0.42]}>
        <GlassMat color={G} opacity={0.42} />
        <Edges color="#a7f3d0" />
      </RoundedBox>
      <RoundedBox args={[0.52, 0.04, 0.72]} radius={0.015} position={[0.27, 0.155, 0]} rotation={[0, 0, 0.42]}>
        <GlassMat color={L} opacity={0.4} />
      </RoundedBox>

      {/* Ribbon bookmark hanging from spine */}
      <mesh position={[0, -0.02, 0.37]} rotation={[0, 0, 0.08]}>
        <boxGeometry args={[0.06, 0.5, 0.02]} />
        <GlassMat color={D} opacity={0.75} transmission={0.25} />
      </mesh>
      <mesh position={[0.03, -0.24, 0.37]}>
        <boxGeometry args={[0.07, 0.07, 0.02]} />
        <GlassMat color="#f59e0b" opacity={0.8} transmission={0.2} />
      </mesh>
    </group>
  );
}

/* ────────────────────────────────────────────────────────────
   3rd Secondary — Detailed ORANGE / GOLD glass graduation cap
   ──────────────────────────────────────────────────────────── */
function GraduationCapMesh() {
  const O = '#f59e0b'; // amber
  const D = '#d97706'; // deep amber
  const L = '#fde68a'; // light gold

  const tasselSteps = Array.from({ length: 7 });

  return (
    <group>
      {/* Base platform */}
      <RoundedBox args={[1.15, 0.1, 1.15]} radius={0.05} position={[0, -0.8, 0]}>
        <GlassMat color={D} opacity={0.34} />
        <Edges color="#fcd34d" />
      </RoundedBox>

      {/* Skull (dome) */}
      <mesh position={[0, -0.05, 0]}>
        <sphereGeometry args={[0.32, 24, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <GlassMat color={O} opacity={0.44} />
      </mesh>
      <mesh position={[0, -0.34, 0]}>
        <cylinderGeometry args={[0.32, 0.36, 0.14, 24]} />
        <GlassMat color={D} opacity={0.42} />
      </mesh>

      {/* Mortarboard */}
      <RoundedBox args={[0.98, 0.05, 0.98]} radius={0.015} position={[0, 0.22, 0]} rotation={[0, 0, -0.06]}>
        <GlassMat color={O} opacity={0.5} />
        <Edges color="#fcd34d" />
      </RoundedBox>

      {/* Center button */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.055, 0.055, 0.05, 16]} />
        <GlassMat color={L} opacity={0.85} transmission={0.2} />
      </mesh>

      {/* Tassel — arc of beads ending in a gold bulb */}
      {tasselSteps.map((_, i) => {
        const t = (i + 1) / tasselSteps.length;
        const x = 0.05 + 0.3 * t;
        const y = 0.26 - 0.22 * t * t;
        const z = 0.12 + 0.22 * t;
        return (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[i === tasselSteps.length - 1 ? 0.075 : 0.03, 12, 12]} />
            <GlassMat color={i === tasselSteps.length - 1 ? L : D} opacity={0.8} transmission={0.25} />
          </mesh>
        );
      })}
    </group>
  );
}

/* ────────────────────────────────────────────────────────────
   Featured-materials empty state — faint glass paper / summary
   ──────────────────────────────────────────────────────────── */
function PaperMesh() {
  const S = '#94a3b8'; // slate tint
  const L = '#e2e8f0';

  return (
    <group>
      <group rotation={[0, -0.35, 0.06]} position={[0, 0, 0]}>
        <RoundedBox args={[0.62, 0.82, 0.06]} radius={0.03} position={[0, 0, 0]}>
          <GlassMat color={S} opacity={0.3} transmission={0.6} />
          <Edges color="#cbd5e1" />
        </RoundedBox>

        {/* Folded corner */}
        <mesh position={[0.24, 0.37, 0.04]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.1, 0.1, 0.02]} />
          <GlassMat color={L} opacity={0.5} transmission={0.4} />
        </mesh>

        {/* Text lines */}
        <mesh position={[-0.12, 0.18, 0.06]}>
          <boxGeometry args={[0.36, 0.025, 0.015]} />
          <GlassMat color={L} opacity={0.55} transmission={0.3} />
        </mesh>
        <mesh position={[-0.12, 0.05, 0.06]}>
          <boxGeometry args={[0.28, 0.025, 0.015]} />
          <GlassMat color={L} opacity={0.45} transmission={0.3} />
        </mesh>
        <mesh position={[-0.12, -0.08, 0.06]}>
          <boxGeometry args={[0.34, 0.025, 0.015]} />
          <GlassMat color={L} opacity={0.45} transmission={0.3} />
        </mesh>
      </group>
    </group>
  );
}

/* ────────────────────────────────────────────────────────────
   Canvas shell wrapper
   ──────────────────────────────────────────────────────────── */
function GlassCanvas({
  children,
  fallbackClassName,
}: {
  children: ReactNode;
  fallbackClassName: string;
}) {
  const [isMounted, setIsMounted] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    setIsMounted(true);
    setWebglSupported(supportsWebGL());
  }, []);

  if (!isMounted) {
    return <div className="w-full h-full" />;
  }

  if (!webglSupported) {
    return <div className={`w-full h-full ${fallbackClassName}`} />;
  }

  return (
    <div className="relative w-full h-full">
      <Canvas camera={{ position: [0, 0, 3.1], fov: 38 }} dpr={[1, 2]}>
        <Suspense fallback={null}>
          <GlassLights />
          <WebGLGuard />
          {children}
        </Suspense>
      </Canvas>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────
   Public exports
   ──────────────────────────────────────────────────────────── */
export function School3DGlass() {
  return (
    <GlassCanvas fallbackClassName="rounded-[20px] bg-gradient-to-br from-blue-400/30 via-blue-300/15 to-blue-500/10">
      <SpinGroup>
        <SchoolMesh />
      </SpinGroup>
    </GlassCanvas>
  );
}

export function Book3DGlass() {
  return (
    <GlassCanvas fallbackClassName="rounded-[20px] bg-gradient-to-br from-emerald-400/30 via-emerald-300/15 to-emerald-500/10">
      <SpinGroup>
        <BookMesh />
      </SpinGroup>
    </GlassCanvas>
  );
}

export function GraduationCap3DGlass() {
  return (
    <GlassCanvas fallbackClassName="rounded-[20px] bg-gradient-to-br from-amber-400/30 via-amber-300/15 to-amber-500/10">
      <SpinGroup>
        <GraduationCapMesh />
      </SpinGroup>
    </GlassCanvas>
  );
}

export function Paper3DGlass() {
  return (
    <GlassCanvas fallbackClassName="rounded-[20px] bg-gradient-to-br from-slate-300/30 via-slate-200/15 to-slate-400/10">
      <SpinGroup speed={0.006}>
        <PaperMesh />
      </SpinGroup>
    </GlassCanvas>
  );
}
