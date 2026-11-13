import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';

const NODE_COUNT = 140;
const HUB_COUNT = 14;
const PULSE_COUNT = 64;
const CORE_COUNT = 520;
const ORB_R = 1.62;

function fibSphere(i: number, n: number, r: number, out: Float32Array, o: number) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  out[o] = r * Math.sin(phi) * Math.cos(theta);
  out[o + 1] = r * Math.cos(phi);
  out[o + 2] = r * Math.sin(phi) * Math.sin(theta);
}

// ── Nodes: per-point size (hubs glow bigger) via custom shader ────────────
const NODE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAlpha;
  uniform float uAssemble; // 0 hidden -> 1 fully formed
  attribute float aSize;
  attribute float aSeed;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.75 + 0.25 * sin(uTime * 2.4 + aSeed * 39.0);
    gl_PointSize = aSize * uPR * (300.0 / max(1.0, -mv.z)) * tw;
    vA = uAlpha * uAssemble * tw;
  }
`;
const NODE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.08, d) * vA;
    if (a < 0.004) discard;
    vec3 col = mix(vec3(0.98, 0.70, 0.28), vec3(1.0, 0.93, 0.80), 0.5);
    gl_FragColor = vec4(col * a, a);
  }
`;

// ── Edges: KNN lines, alpha varies with distance, ShaderMaterial ──────────
const EDGE_VERT = /* glsl */ `
  attribute float aAlpha;
  uniform float uAlpha;
  varying float vA;
  void main() {
    vA = aAlpha * uAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const EDGE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    gl_FragColor = vec4(vec3(0.96, 0.68, 0.26) * vA, vA);
  }
`;

// ── Pulses: glowing signals travelling node -> node ───────────────────────
const PULSE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAlpha;
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aOffset;
  attribute float aSpeed;
  varying float vA;
  void main() {
    float t = fract(uTime * aSpeed + aOffset);
    vec3 p = mix(aFrom, aTo, t);
    // slight perpendicular wobble so signals feel alive, not mechanical
    p += vec3(sin(t * 20.0 + aOffset * 40.0), cos(t * 17.0 + aOffset * 31.0), sin(t * 23.0)) * 0.012;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = sin(t * 3.14159);
    gl_PointSize = (1.8 + 4.5 * s) * uPR * (170.0 / max(1.0, -mv.z));
    vA = s * uAlpha;
  }
`;
const PULSE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.04, d) * vA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vec3(1.0, 0.88, 0.58) * a, a);
  }
`;

// ── Inner core: smaller, brighter point cloud for depth ───────────────────
const CORE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAlpha;
  attribute float aSeed;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.7 + 0.3 * sin(uTime * 3.1 + aSeed * 51.0);
    gl_PointSize = (1.4 + aSeed * 1.6) * uPR * (300.0 / max(1.0, -mv.z)) * tw;
    vA = uAlpha * tw;
  }
`;

function useOrbData(nodeCount: number) {
  return useMemo(() => {
    const nodes = new Float32Array(nodeCount * 3);
    const sizes = new Float32Array(nodeCount);
    const seeds = new Float32Array(nodeCount);
    const hubIdx = new Set<number>();
    while (hubIdx.size < Math.min(HUB_COUNT, nodeCount)) hubIdx.add(Math.floor(Math.random() * nodeCount));

    for (let i = 0; i < nodeCount; i++) {
      fibSphere(i, nodeCount, ORB_R, nodes, i * 3);
      seeds[i] = Math.random();
      sizes[i] = hubIdx.has(i) ? 5.5 + Math.random() * 4.0 : 1.6 + Math.random() * 2.6;
    }

    // KNN edges (k=2) with per-vertex distance alpha
    const k = 2;
    const segPos: number[] = [];
    const segAlpha: number[] = [];
    const edgePairs: [number, number][] = [];
    const v = new THREE.Vector3();
    const seen = new Set<string>();
    for (let i = 0; i < nodeCount; i++) {
      const dists: { j: number; d: number }[] = [];
      for (let j = 0; j < nodeCount; j++) {
        if (i === j) continue;
        v.set(nodes[i * 3] - nodes[j * 3], nodes[i * 3 + 1] - nodes[j * 3 + 1], nodes[i * 3 + 2] - nodes[j * 3 + 2]);
        dists.push({ j, d: v.length() });
      }
      dists.sort((a, b) => a.d - b.d);
      for (const { j, d } of dists.slice(0, k)) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        edgePairs.push([i, j]);
        const a = 1 - Math.min(1, d / 0.9); // closer nodes -> brighter thread
        segPos.push(nodes[i * 3], nodes[i * 3 + 1], nodes[i * 3 + 2], nodes[j * 3], nodes[j * 3 + 1], nodes[j * 3 + 2]);
        segAlpha.push(a, a);
      }
    }
    return { nodes, sizes, seeds, segPos, segAlpha, edgePairs };
  }, [nodeCount]);
}

export function NeuralOrb({ nodeCount = NODE_COUNT }: { nodeCount?: number }) {
  const group = useRef<THREE.Group>(null!);
  const nodeMat = useRef<THREE.ShaderMaterial>(null!);
  const edgeMat = useRef<THREE.ShaderMaterial>(null!);
  const pulseMat = useRef<THREE.ShaderMaterial>(null!);
  const coreMat = useRef<THREE.ShaderMaterial>(null!);

  const data = useOrbData(nodeCount);

  const nodeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(data.nodes, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(data.sizes, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(data.seeds, 1));
    return g;
  }, [data]);

  const edgeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.segPos), 3));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(data.segAlpha), 1));
    return g;
  }, [data]);

  const coreGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(CORE_COUNT * 3);
    const seeds = new Float32Array(CORE_COUNT);
    for (let i = 0; i < CORE_COUNT; i++) {
      fibSphere(i, CORE_COUNT, 0.85, pos, i * 3);
      seeds[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    return g;
  }, []);

  const pulseGeo = useMemo(() => {
    const from = new Float32Array(PULSE_COUNT * 3);
    const to = new Float32Array(PULSE_COUNT * 3);
    const off = new Float32Array(PULSE_COUNT);
    const spd = new Float32Array(PULSE_COUNT);
    const { nodes, edgePairs } = data;
    for (let i = 0; i < PULSE_COUNT; i++) {
      const [a, b] = edgePairs[Math.floor(Math.random() * edgePairs.length)];
      from[i * 3] = nodes[a * 3]; from[i * 3 + 1] = nodes[a * 3 + 1]; from[i * 3 + 2] = nodes[a * 3 + 2];
      to[i * 3] = nodes[b * 3]; to[i * 3 + 1] = nodes[b * 3 + 1]; to[i * 3 + 2] = nodes[b * 3 + 2];
      off[i] = Math.random();
      spd[i] = 0.22 + Math.random() * 0.55;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PULSE_COUNT * 3), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
    g.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
    g.setAttribute('aOffset', new THREE.BufferAttribute(off, 1));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1));
    return g;
  }, [data]);

  useEffect(() => () => {
    nodeGeo.dispose(); edgeGeo.dispose(); coreGeo.dispose(); pulseGeo.dispose();
  }, [nodeGeo, edgeGeo, coreGeo, pulseGeo]);

  const makeMat = (vert: string, frag?: string) =>
    new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag ?? NODE_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPR: { value: 1 },
        uAlpha: { value: 0 },
        ...(vert === NODE_VERT || vert === CORE_VERT ? { uAssemble: { value: 0 } } : {}),
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

  const nodeMaterial = useMemo(() => makeMat(NODE_VERT), []);
  const edgeMaterial = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: EDGE_VERT,
      fragmentShader: EDGE_FRAG,
      uniforms: { uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    []
  );
  const pulseMaterial = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: PULSE_VERT,
      fragmentShader: PULSE_FRAG,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    []
  );
  const coreMaterial = useMemo(() => makeMat(CORE_VERT), []);

  useEffect(() => () => {
    nodeMaterial.dispose(); edgeMaterial.dispose(); pulseMaterial.dispose(); coreMaterial.dispose();
  }, [nodeMaterial, edgeMaterial, pulseMaterial, coreMaterial]);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const g = group.current;
    g.rotation.y = t * 0.18;
    g.rotation.x = Math.sin(t * 0.27) * 0.1;
    const breathe = 1 + Math.sin(t * 1.4) * 0.02; // 1 -> ~1.02 breathing
    g.scale.setScalar(breathe * (1 - s.p1 * 0.4 - s.p2 * 0.55));

    const pr = state.gl.getPixelRatio();
    const alive = (1 - s.p1 * 0.85 - s.p2 * 0.15) * 0.7; // orb dissolves into "Hello", dimmed
    nodeMaterial.uniforms.uTime.value = t;
    nodeMaterial.uniforms.uPR.value = pr;
    nodeMaterial.uniforms.uAlpha.value = Math.max(0, alive);
    nodeMaterial.uniforms.uAssemble.value = s.gather;
    edgeMaterial.uniforms.uAlpha.value = Math.max(0, alive) * 0.6;
    pulseMaterial.uniforms.uTime.value = t;
    pulseMaterial.uniforms.uPR.value = pr;
    pulseMaterial.uniforms.uAlpha.value = Math.max(0, alive) * 0.7;
    coreMaterial.uniforms.uTime.value = t;
    coreMaterial.uniforms.uPR.value = pr;
    coreMaterial.uniforms.uAlpha.value = Math.max(0, alive) * 0.85;
    coreMaterial.uniforms.uAssemble.value = s.gather;
  });

  return (
    <group ref={group}>
      <points geometry={nodeGeo} material={nodeMaterial} frustumCulled={false} />
      <lineSegments geometry={edgeGeo} material={edgeMaterial} frustumCulled={false} />
      <points geometry={coreGeo} material={coreMaterial} frustumCulled={false} />
      <points geometry={pulseGeo} material={pulseMaterial} frustumCulled={false} />
    </group>
  );
}
