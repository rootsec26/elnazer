import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  BRONZE_COLOR,
  BRONZE_MATERIAL,
  TOWER,
  widthAt,
  columnOffsetAt,
  columnRadiusAt,
  lowerLevels,
  upperLevels,
  buildLatticeSegments,
  baseLevels,
  lightPositions,
  accentLightPositions,
  type BeamSegment,
} from "./eiffelProfile";
import { towerParts } from "./towerParts";
import {
  useTowerStore,
  registerProxy,
  unregisterProxy,
  registerStructurePart,
  unregisterStructurePart,
} from "./towerStore";

const UP = new THREE.Vector3(0, 1, 0);
const tmpDir = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpScale = new THREE.Vector3();
const tmpMatrix = new THREE.Matrix4();

const PART_IDS = towerParts.map((p) => p.id);
const ACCENT_COLORS = new Map(towerParts.map((p) => [p.id, new THREE.Color(p.accent)]));
const BLACK = new THREE.Color("#000000");

function segmentMatrix(seg: BeamSegment, out: THREE.Matrix4) {
  const ax = seg.a[0], ay = seg.a[1], az = seg.a[2];
  const bx = seg.b[0], by = seg.b[1], bz = seg.b[2];
  tmpDir.set(bx - ax, by - ay, bz - az);
  const len = tmpDir.length();
  tmpDir.normalize();
  tmpMid.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  tmpQuat.setFromUnitVectors(UP, tmpDir);
  tmpScale.set(seg.r, len, seg.r);
  out.compose(tmpMid, tmpQuat, tmpScale);
  return out;
}

function makePartMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: BRONZE_COLOR,
    metalness: BRONZE_MATERIAL.metalness,
    roughness: BRONZE_MATERIAL.roughness,
    envMapIntensity: BRONZE_MATERIAL.envMapIntensity,
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
  });
}

/** Smoothly lerps a part material's emissive toward its accent when active.
 *  Selected part gets a subtler glow so close-up details stay readable. */
function PartGlow({
  material,
  partId,
  hovered,
  selected,
}: {
  material: THREE.MeshStandardMaterial;
  partId: string;
  hovered: boolean;
  selected: boolean;
}) {
  const accent = ACCENT_COLORS.get(partId) ?? new THREE.Color("#ffffff");
  const targetColor = useRef(new THREE.Color("#000000"));
  const targetIntensity = selected ? 0.14 : hovered ? 0.38 : 0;
  useFrame((_, delta) => {
    targetColor.current.copy(hovered || selected ? accent : BLACK);
    const k = 1 - Math.exp(-delta * 7);
    material.emissive.lerp(targetColor.current, k);
    material.emissiveIntensity += (targetIntensity - material.emissiveIntensity) * k;
  });
  return null;
}

/** Invisible hit proxy — generous box covering one tower part. */
function HitProxy({
  partId,
  position,
  args,
  rotation,
}: {
  partId: string;
  position: [number, number, number];
  args: [number, number, number];
  rotation?: [number, number, number];
}) {
  const setHovered = useTowerStore((s) => s.setHovered);
  const select = useTowerStore((s) => s.select);
  const selectedPartId = useTowerStore((s) => s.selectedPartId);
  const meshRef = useRef<THREE.Mesh>(null!);

  // register for camera-fit bounds computation
  useEffect(() => {
    const obj = meshRef.current;
    if (!obj) return;
    registerProxy(partId, obj);
    return () => unregisterProxy(partId, obj);
  }, [partId]);

  const handlers = {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (selectedPartId) return; // hover disabled while a part is selected
      setHovered(partId);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (selectedPartId) return;
      setHovered(null);
      document.body.style.cursor = "auto";
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 4) return; // was a drag to rotate, not a click
      // clicking the already-selected part toggles back to the overview
      select(selectedPartId === partId ? null : partId);
    },
  };

  return (
    <mesh ref={meshRef} position={position} rotation={rotation} userData={{ partId, hitProxy: true }} {...handlers}>
      <boxGeometry args={args} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

/** Real structure group registered for the overview bounds solver. */
function StructurePart({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null!);

  useEffect(() => {
    const obj = ref.current;
    if (!obj) return;
    registerStructurePart(id, obj);
    return () => unregisterStructurePart(id, obj);
  }, [id]);

  return (
    <group ref={ref} userData={{ partId: id }}>
      {children}
    </group>
  );
}

/** Instanced cylinders for lattice beams / braces. Raycast disabled — hit proxies handle picking. */
function BeamInstances({
  segments,
  material,
}: {
  segments: BeamSegment[];
  material: THREE.Material;
}) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 6, 1), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < segments.length; i++) {
      segmentMatrix(segments[i], tmpMatrix);
      mesh.setMatrixAt(i, tmpMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [segments]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, segments.length]}
      castShadow
      receiveShadow
      raycast={() => null}
    />
  );
}

/** Instanced warm golden spheres — the tower's night lighting. */
function GlowInstances({ positions }: { positions: Array<[number, number, number]> }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geometry = useMemo(() => new THREE.SphereGeometry(1, 8, 8), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#000000",
        emissive: "#ffab5e",
        emissiveIntensity: 7.2,
        roughness: 0.4,
      }),
    []
  );

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const s = new THREE.Vector3(0.06, 0.06, 0.06);
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      m.compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(), s);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, positions.length]}
      userData={{ excludeFromOverview: true }}
      raycast={() => null}
    />
  );
}

/**
 * One corner column: 4 bundled tube beams forming a square section,
 * following the concave profile curve. `y0..y1` splits legs vs upper shaft.
 */
function CornerColumns({
  y0,
  y1,
  material,
}: {
  y0: number;
  y1: number;
  material: THREE.Material;
}) {
  const geometries = useMemo(() => {
    const geos: THREE.TubeGeometry[] = [];
    const SAMPLES_Y = 22;
    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        for (const ox of [-1, 1] as const) {
          for (const oz of [-1, 1] as const) {
            const pts: THREE.Vector3[] = [];
            for (let i = 0; i <= SAMPLES_Y; i++) {
              const y = y0 + ((y1 - y0) * i) / SAMPLES_Y;
              const w = widthAt(y);
              const off = columnOffsetAt(y);
              pts.push(new THREE.Vector3(sx * w + ox * off, y, sz * w + oz * off));
            }
            const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
            const midY = (y0 + y1) / 2;
            geos.push(
              new THREE.TubeGeometry(curve, 56, columnRadiusAt(midY), 6, false)
            );
          }
        }
      }
    }
    return geos;
  }, [y0, y1]);

  return (
    <>
      {geometries.map((g, i) => (
        <mesh key={i} geometry={g} material={material} castShadow receiveShadow raycast={() => null} />
      ))}
    </>
  );
}

/** Semicircular decorative arch on one face; group is rotated per face. */
function ArchFace({ material }: { material: THREE.Material }) {
  const { outer, inner } = useMemo(() => {
    const mk = (zOff: number, xScale: number, radius: number) => {
      const pts = [
        [-6.15, 0.55, 6.05 + zOff],
        [-3.7, 2.9, 5.85 + zOff],
        [0, 4.75, 5.7 + zOff],
        [3.7, 2.9, 5.85 + zOff],
        [6.15, 0.55, 6.05 + zOff],
      ].map(([x, y, z]) => new THREE.Vector3(x * xScale, y, z));
      const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
      return new THREE.TubeGeometry(curve, 56, radius, 8, false);
    };
    return { outer: mk(0, 1, 0.11), inner: mk(-0.38, 0.86, 0.06) };
  }, []);

  return (
    <>
      <mesh geometry={outer} material={material} castShadow raycast={() => null} />
      <mesh geometry={inner} material={material} castShadow raycast={() => null} />
    </>
  );
}

function Platform({
  y,
  deckHalf,
  material,
}: {
  y: number;
  deckHalf: number;
  material: THREE.Material;
}) {
  const railY = y + 0.24;
  const railLen = deckHalf * 2 - 0.15;
  const railPos: Array<[number, number, number]> = [
    [0, railY, deckHalf - 0.06],
    [0, railY, -(deckHalf - 0.06)],
    [deckHalf - 0.06, railY, 0],
    [-(deckHalf - 0.06), railY, 0],
  ];
  const railRot: Array<[number, number, number]> = [
    [0, 0, 0],
    [0, 0, 0],
    [0, Math.PI / 2, 0],
    [0, Math.PI / 2, 0],
  ];

  // railing posts around the deck perimeter
  const posts = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const step = 0.75;
    const inset = deckHalf - 0.06;
    const per = Math.floor((inset * 4) / step);
    for (let i = 0; i < per; i++) {
      const t = (i / per) * 4;
      const side = Math.floor(t);
      const f = t - side;
      let x = 0, z = 0;
      if (side === 0) { x = -inset + f * inset * 2; z = inset; }
      else if (side === 1) { x = inset; z = inset - f * inset * 2; }
      else if (side === 2) { x = inset - f * inset * 2; z = -inset; }
      else { x = -inset; z = -inset + f * inset * 2; }
      pts.push([x, y + 0.13, z]);
    }
    return pts;
  }, [deckHalf, y]);

  const postRef = useRef<THREE.InstancedMesh>(null!);
  const postGeo = useMemo(() => new THREE.CylinderGeometry(0.022, 0.022, 0.24, 5), []);

  useLayoutEffect(() => {
    const mesh = postRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i];
      m.makeTranslation(p[0], p[1], p[2]);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [posts]);

  return (
    <group>
      {/* deck */}
      <mesh material={material} position={[0, y, 0]} castShadow receiveShadow raycast={() => null}>
        <boxGeometry args={[deckHalf * 2, 0.2, deckHalf * 2]} />
      </mesh>
      {/* decorative belt under the deck edge */}
      <mesh material={material} position={[0, y - 0.17, 0]} castShadow raycast={() => null}>
        <boxGeometry args={[deckHalf * 2 + 0.22, 0.22, deckHalf * 2 + 0.22]} />
      </mesh>
      {/* top rails */}
      {railPos.map((p, i) => (
        <mesh
          key={i}
          material={material}
          position={p}
          rotation={railRot[i]}
          castShadow
          raycast={() => null}
        >
          <boxGeometry args={[railLen, 0.05, 0.05]} />
        </mesh>
      ))}
      {/* posts */}
      <instancedMesh ref={postRef} args={[postGeo, material as THREE.Material, posts.length]} castShadow raycast={() => null} />
    </group>
  );
}

/** Blinking red beacon at the antenna tip. */
function Beacon() {
  const matRef = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    const m = matRef.current;
    if (m) {
      const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.1);
      m.emissiveIntensity = 1.2 + 4.2 * pulse;
    }
  });
  return (
    <mesh position={[0, TOWER.tip, 0]} userData={{ excludeFromOverview: true }} raycast={() => null}>
      <sphereGeometry args={[0.09, 10, 8]} />
      <meshStandardMaterial
        ref={matRef}
        color="#000000"
        emissive="#ff3b30"
        emissiveIntensity={3}
      />
    </mesh>
  );
}

export function EiffelTower() {
  // One cloned material per part so hover/selection can highlight independently.
  const partMaterials = useMemo(() => {
    const map = {} as Record<string, THREE.MeshStandardMaterial>;
    for (const id of PART_IDS) map[id] = makePartMaterial();
    return map;
  }, []);

  const hoveredPartId = useTowerStore((s) => s.hoveredPartId);
  const selectedPartId = useTowerStore((s) => s.selectedPartId);

  const lowerLv = useMemo(() => lowerLevels(), []);
  const upperLv = useMemo(() => upperLevels(), []);
  const baseLv = useMemo(() => baseLevels(), []);
  // Base zone (ground → under floor 1): only 3 ring levels, thin rings,
  // X braces dominant — reads as iron lattice, not wooden slats.
  const baseSegs = useMemo(
    () => buildLatticeSegments(baseLv, 1, undefined, { ringMul: 0.4, braceMul: 0.35 }),
    [baseLv]
  );
  // Between floor 1 and floor 2: keep the previous sparse-ring look.
  const midSegs = useMemo(
    () =>
      buildLatticeSegments(
        lowerLv.filter((y) => y > TOWER.floor1.y + 0.1),
        1,
        [TOWER.floor1.y + 0.2, TOWER.floor2.y - 0.3]
      ),
    [lowerLv]
  );
  const lowerSegs = useMemo(() => [...baseSegs, ...midSegs], [baseSegs, midSegs]);
  const upperSegs = useMemo(() => buildLatticeSegments(upperLv, 2), [upperLv]);
  const lowerLights = useMemo(() => lightPositions(lowerLv), [lowerLv]);
  const upperLights = useMemo(() => lightPositions(upperLv), [upperLv]);
  const accentLights = useMemo(() => accentLightPositions(), []);
  const allLights = useMemo(
    () => [...lowerLights, ...upperLights, ...accentLights],
    [lowerLights, upperLights, accentLights]
  );

  const midLegs = TOWER.floor2.y;
  const midShaft = TOWER.lantern.y - 0.15;

  return (
    <group>
      {PART_IDS.map((id) => (
        <PartGlow
          key={id}
          material={partMaterials[id]}
          partId={id}
          hovered={hoveredPartId === id}
          selected={selectedPartId === id}
        />
      ))}

      {/* ── legs: corner columns + dense lower lattice (ground → floor 2) ── */}
      <StructurePart id="legs">
        <CornerColumns y0={0} y1={midLegs} material={partMaterials.legs} />
        <BeamInstances segments={lowerSegs} material={partMaterials.legs} />
        {/* 4 corner-leg proxies below the arches */}
        {([
          [-4.9, 2.2, -4.9],
          [4.9, 2.2, -4.9],
          [4.9, 2.2, 4.9],
          [-4.9, 2.2, 4.9],
        ] as Array<[number, number, number]>).map((p, i) => (
          <HitProxy key={i} partId="legs" position={p} args={[2.6, 4.4, 2.6]} />
        ))}
      </StructurePart>

      {/* ── arches: 4 semicircular braces below floor 1 ── */}
      <StructurePart id="arches">
        {[0, 1, 2, 3].map((k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
            <ArchFace material={partMaterials.arches} />
          </group>
        ))}
        {[0, 1, 2, 3].map((k) => (
          <HitProxy
            key={`p${k}`}
            partId="arches"
            position={[0, 2.4, 5.6]}
            args={[10.6, 3.6, 1.9]}
            rotation={[0, (k * Math.PI) / 2, 0]}
          />
        ))}
      </StructurePart>

      {/* ── floor 1 (widest platform) ── */}
      <StructurePart id="floor1">
        <Platform y={TOWER.floor1.y} deckHalf={TOWER.floor1.halfWidth + 0.6} material={partMaterials.floor1} />
        <HitProxy partId="floor1" position={[0, 6.6, 0]} args={[8.2, 3.8, 8.2]} />
      </StructurePart>

      {/* ── floor 2 ── */}
      <StructurePart id="floor2">
        <Platform y={TOWER.floor2.y} deckHalf={TOWER.floor2.halfWidth + 0.55} material={partMaterials.floor2} />
        <HitProxy partId="floor2" position={[0, 10.75, 0]} args={[4.8, 4.6, 4.8]} />
      </StructurePart>

      {/* ── upper shaft: columns + lattice between floor 2 and floor 3 ── */}
      <StructurePart id="upperShaft">
        <CornerColumns y0={midLegs} y1={midShaft} material={partMaterials.upperShaft} />
        <BeamInstances segments={upperSegs} material={partMaterials.upperShaft} />
        <HitProxy partId="upperShaft" position={[0, 19.7, 0]} args={[3.0, 13.6, 3.0]} />
      </StructurePart>

      {/* ── floor 3 (summit platform) ── */}
      <StructurePart id="floor3">
        <Platform y={TOWER.floor3.y} deckHalf={TOWER.floor3.halfWidth + 0.5} material={partMaterials.floor3} />
        <HitProxy partId="floor3" position={[0, 27.8, 0]} args={[3.0, 2.7, 3.0]} />
      </StructurePart>

      {/* ── lantern + antenna ── */}
      <StructurePart id="antenna">
        {/* lantern cupola */}
        <mesh material={partMaterials.antenna} position={[0, 30.45, 0]} castShadow raycast={() => null}>
          <cylinderGeometry args={[0.2, 0.5, 0.9, 12]} />
        </mesh>
        <mesh position={[0, 30.95, 0]} userData={{ excludeFromOverview: true }} raycast={() => null}>
          <sphereGeometry args={[0.2, 12, 10]} />
          <meshStandardMaterial
            color="#ffd9a0"
            emissive="#ff9d4d"
            emissiveIntensity={1.6}
            transparent
            opacity={0.9}
          />
        </mesh>
        {/* antenna mast */}
        <mesh material={partMaterials.antenna} position={[0, 31.9, 0]} castShadow raycast={() => null}>
          <cylinderGeometry args={[0.028, 0.045, 1.9, 6]} />
        </mesh>
        <Beacon />
        <HitProxy partId="antenna" position={[0, 31.1, 0]} args={[1.6, 4.4, 1.6]} />
      </StructurePart>

      {/* golden accents distributed along the full height */}
      <GlowInstances positions={allLights} />
    </group>
  );
}
