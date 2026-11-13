import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage } from './introTimeline';

const NODE_COUNT = 130;
const PULSE_COUNT = 56;

function fibSphere(i: number, n: number, r: number, out: Float32Array, o: number) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  out[o] = r * Math.sin(phi) * Math.cos(theta);
  out[o + 1] = r * Math.cos(phi);
  out[o + 2] = r * Math.sin(phi) * Math.sin(theta);
}

// ── Nodes + connective edges ─────────────────────────────────────────────
function useOrbGeometry() {
  return useMemo(() => {
    const nodes = new Float32Array(NODE_COUNT * 3);
    for (let i = 0; i < NODE_COUNT; i++) fibSphere(i, NODE_COUNT, 1.62, nodes, i * 3);

    // edges: each node connects to its 2 nearest neighbours
    const pairs: number[] = [];
    const seen = new Set<string>();
    const v = new THREE.Vector3();
    for (let i = 0; i < NODE_COUNT; i++) {
      const dists: { j: number; d: number }[] = [];
      for (let j = 0; j < NODE_COUNT; j++) {
        if (i === j) continue;
        v.set(nodes[i * 3] - nodes[j * 3], nodes[i * 3 + 1] - nodes[j * 3 + 1], nodes[i * 3 + 2] - nodes[j * 3 + 2]);
        dists.push({ j, d: v.lengthSq() });
      }
      dists.sort((a, b) => a.d - b.d);
      for (const { j } of dists.slice(0, 2)) {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(key)) { seen.add(key); pairs.push(i, j); }
      }
    }
    const segments: number[] = [];
    for (let k = 0; k < pairs.length; k += 2) {
      const a = pairs[k], b = pairs[k + 1];
      segments.push(nodes[a * 3], nodes[a * 3 + 1], nodes[a * 3 + 2], nodes[b * 3], nodes[b * 3 + 1], nodes[b * 3 + 2]);
    }
    return { nodes, segments };
  }, []);
}

const PULSE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aOffset;
  attribute float aSpeed;
  varying float vA;
  void main() {
    float t = fract(uTime * aSpeed + aOffset);
    vec3 p = mix(aFrom, aTo, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = sin(t * 3.14159);
    gl_PointSize = (2.0 + 5.0 * s) * uPR * (160.0 / max(1.0, -mv.z));
    vA = s;
  }
`;
const PULSE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d) * vA;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * a, a);
  }
`;

export function NeuralOrb() {
  const group = useRef<THREE.Group>(null!);
  const nodesMat = useRef<THREE.PointsMaterial>(null!);
  const linesMat = useRef<THREE.LineBasicMaterial>(null!);
  const pulseMat = useRef<THREE.ShaderMaterial>(null!);
  const { nodes, segments } = useOrbGeometry();

  const nodeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(nodes, 3));
    return g;
  }, [nodes]);

  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segments), 3));
    return g;
  }, [segments]);

  const pulse = useMemo(() => {
    // pick random edges for pulses
    const edgeCount = segments.length / 6;
    const from = new Float32Array(PULSE_COUNT * 3);
    const to = new Float32Array(PULSE_COUNT * 3);
    const off = new Float32Array(PULSE_COUNT);
    const spd = new Float32Array(PULSE_COUNT);
    for (let i = 0; i < PULSE_COUNT; i++) {
      const e = Math.floor(Math.random() * edgeCount);
      from[i * 3] = segments[e * 6]; from[i * 3 + 1] = segments[e * 6 + 1]; from[i * 3 + 2] = segments[e * 6 + 2];
      to[i * 3] = segments[e * 6 + 3]; to[i * 3 + 1] = segments[e * 6 + 4]; to[i * 3 + 2] = segments[e * 6 + 5];
      off[i] = Math.random();
      spd[i] = 0.25 + Math.random() * 0.5;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PULSE_COUNT * 3), 3));
    g.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
    g.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
    g.setAttribute('aOffset', new THREE.BufferAttribute(off, 1));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(spd, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: PULSE_VERT,
      fragmentShader: PULSE_FRAG,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { g, m };
  }, [segments]);

  useEffect(() => () => {
    nodeGeo.dispose(); lineGeo.dispose(); pulse.g.dispose(); pulse.m.dispose();
  }, [nodeGeo, lineGeo, pulse]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = introStage(t);
    const g = group.current;
    g.rotation.y = t * 0.22;
    g.rotation.x = Math.sin(t * 0.31) * 0.12;
    const breathe = 1 + Math.sin(t * 1.5) * 0.018;
    g.scale.setScalar(breathe * (1 - s.m2 * 0.85));
    const orbFade = 1 - s.m2;
    nodesMat.current.opacity = 0.95 * orbFade;
    linesMat.current.opacity = 0.13 * orbFade;
    pulse.m.uniforms.uTime.value = t;
    pulse.m.uniforms.uPR.value = state.gl.getPixelRatio();
  });

  return (
    <group ref={group}>
      <points geometry={nodeGeo}>
        <pointsMaterial
          ref={nodesMat}
          color="#ffd9a0"
          size={0.055}
          transparent
          opacity={0.95}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
      <lineSegments geometry={lineGeo}>
        <lineBasicMaterial
          ref={linesMat}
          color="#f5b942"
          transparent
          opacity={0.13}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>
      <points geometry={pulse.g} material={pulse.m} frustumCulled={false} />
    </group>
  );
}
