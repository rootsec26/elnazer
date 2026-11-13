import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import * as THREE from 'three';

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ── Textures: words rendered to canvas (no external font fetch) ──────────
const texCache = new Map<string, THREE.CanvasTexture>();
function getWordTexture(text: string): THREE.CanvasTexture {
  const hit = texCache.get(text);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = '700 58px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(245, 158, 11, 0.95)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  texCache.set(text, tex);
  return tex;
}

// ── 3D Book: back cover + pages + hinged front cover ─────────────────────
function Book() {
  const root = useRef<THREE.Group>(null!);
  const cover = useRef<THREE.Group>(null!);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    // gentle sway that settles over time
    const sway = Math.sin(t * 0.9) * 0.16 * Math.max(0, 1 - t / 2.2);
    root.current.rotation.y = sway + t * 0.15 * ss(0, 0.8, t) * (1 - ss(2.4, 3.4, t) * 0.6);
    root.current.position.y = Math.sin(t * 1.25) * 0.06;
    root.current.rotation.x = Math.sin(t * 0.7) * 0.05;
    // cover opens between ~0.9s and ~1.7s
    const open = ss(0.9, 1.7, t);
    cover.current.rotation.y = -open * 1.85;
  });

  return (
    <group ref={root}>
      {/* back cover board */}
      <mesh position={[0, 0, -0.09]}>
        <boxGeometry args={[2.34, 3.14, 0.08]} />
        <meshStandardMaterial color="#4e3018" roughness={0.8} />
      </mesh>
      {/* page block */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[2.14, 2.94, 0.52]} />
        <meshStandardMaterial color="#f3e7cf" roughness={0.92} />
      </mesh>
      {/* page edge accent */}
      <mesh position={[0, 0, 0.28]}>
        <boxGeometry args={[2.14, 2.94, 0.02]} />
        <meshStandardMaterial color="#e8d9bd" roughness={0.95} />
      </mesh>
      {/* front cover — hinged at the spine (left edge) */}
      <group ref={cover} position={[-1.17, 0, 0.29]}>
        <mesh position={[1.17, 0, 0]}>
          <boxGeometry args={[2.34, 3.14, 0.07]} />
          <meshStandardMaterial color="#7c4a26" roughness={0.62} metalness={0.05} />
        </mesh>
        {/* gold frame line on the cover */}
        <mesh position={[1.17, 0, 0.041]}>
          <planeGeometry args={[2.0, 2.8]} />
          <meshStandardMaterial color="#8a5527" roughness={0.6} />
        </mesh>
        <mesh position={[1.17, 0, 0.045]}>
          <planeGeometry args={[1.86, 2.66]} />
          <meshStandardMaterial color="#7c4a26" roughness={0.62} />
        </mesh>
      </group>
    </group>
  );
}

// ── Floating glowing English words on orbit ──────────────────────────────
interface WordCfg { text: string; radius: number; speed: number; phase: number; y: number; scale: number }
const ALL_WORDS: WordCfg[] = [
  { text: 'A',         radius: 2.5, speed: 0.55, phase: 0.0,  y:  0.9, scale: 0.9 },
  { text: 'B',         radius: 3.0, speed: 0.42, phase: 1.3,  y: -0.7, scale: 0.9 },
  { text: 'C',         radius: 2.7, speed: 0.62, phase: 2.4,  y:  0.2, scale: 0.9 },
  { text: 'Hello',     radius: 3.2, speed: 0.36, phase: 0.7,  y:  1.2, scale: 1.15 },
  { text: 'Grammar',   radius: 3.4, speed: 0.30, phase: 1.9,  y: -1.0, scale: 1.15 },
  { text: 'Speak',     radius: 2.9, speed: 0.50, phase: 3.0,  y:  0.6, scale: 1.0 },
  { text: 'Write',     radius: 3.3, speed: 0.40, phase: 4.1,  y: -0.4, scale: 1.0 },
  { text: 'Read',      radius: 2.6, speed: 0.58, phase: 5.0,  y:  1.4, scale: 1.0 },
  { text: 'Vocabulary',radius: 3.5, speed: 0.26, phase: 2.2,  y: -1.3, scale: 1.2 },
  { text: 'English',   radius: 3.1, speed: 0.34, phase: 4.6,  y:  0.0, scale: 1.15 },
];
const MOBILE_WORDS = ALL_WORDS.filter((_, i) => i % 2 === 0 || i === 9); // 6 words on mobile

function FloatingWord({ cfg, convergeAt }: { cfg: WordCfg; convergeAt: number }) {
  const ref = useRef<THREE.Group>(null!);
  const tex = useMemo(() => getWordTexture(cfg.text), [cfg.text]);
  const w = 1.55 * cfg.scale;
  const h = w / 4;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const emerge = ss(1.75, 2.15, t);              // words fly out of the pages
    const converge = ss(convergeAt, convergeAt + 0.7, t); // gather toward center
    const a = cfg.phase + t * cfg.speed;
    const orbit = new THREE.Vector3(
      Math.cos(a) * cfg.radius,
      cfg.y + Math.sin(t * 0.8 + cfg.phase) * 0.18,
      Math.sin(a) * cfg.radius * 0.8
    );
    const target = new THREE.Vector3(0, 0.15, 0.9);
    orbit.lerp(target, converge);
    ref.current.position.copy(orbit);
    const s = emerge * (1 - converge * 0.65);
    ref.current.scale.setScalar(Math.max(0.001, s));
    ref.current.rotation.z = Math.sin(t * 0.6 + cfg.phase) * 0.08;
  });

  return (
    <Billboard ref={ref}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

function FloatingWords({ isMobile }: { isMobile: boolean }) {
  const words = isMobile ? MOBILE_WORDS : ALL_WORDS;
  return (
    <group>
      {words.map((cfg) => (
        <FloatingWord key={cfg.text} cfg={cfg} convergeAt={2.35} />
      ))}
    </group>
  );
}

// ── Amber/gold particles ─────────────────────────────────────────────────
function Particles({ count }: { count: number }) {
  const points = useRef<THREE.Points>(null!);
  const { positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 1.8 + Math.random() * 2.4;
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      positions[i * 3 + 2] = Math.sin(a) * r * 0.8;
      seeds[i] = Math.random() * 6.28;
    }
    return { positions, seeds };
  }, [count]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const attr = points.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      attr.setY(i, ((positions[i * 3 + 1] + t * 0.22 + seeds[i]) % 3.6) - 1.8);
    }
    attr.needsUpdate = true;
    points.current.rotation.y = t * 0.06;
  });

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#f59e0b"
        size={0.055}
        transparent
        opacity={0.85}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// ── Scene root ───────────────────────────────────────────────────────────
export default function IntroScene3D() {
  const isMobile = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches,
    []
  );

  return (
    <Canvas
      camera={{ position: [0, 0.25, 6.4], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      dpr={isMobile ? [1, 1.5] : [1, 2]}
    >
      <ambientLight intensity={1.0} color="#fff6e6" />
      <directionalLight position={[3, 4, 5]} intensity={0.7} color="#ffe9c4" />
      <pointLight position={[0, 0.4, 1.6]} intensity={2.4} color="#f59e0b" />
      <group position={[0, -0.15, 0]}>
        <Book />
        <FloatingWords isMobile={isMobile} />
        <Particles count={isMobile ? 35 : 90} />
      </group>
    </Canvas>
  );
}
