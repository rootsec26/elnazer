import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';
import type { TextSamples } from './textSampler';

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uGather;
  uniform float uP1;
  uniform float uP2;
  uniform float uOut;
  attribute vec3 aOrb;
  attribute vec3 aHello;
  attribute vec3 aName;
  attribute float aSeed;
  attribute float aSize;
  attribute float aTint;
  attribute float aEvap; // 1 = no pixel slot in final text -> evaporates
  varying float vTint;
  varying float vAlpha;

  float eio(float x){ x = clamp(x, 0.0, 1.0); return x*x*x*(x*(x*6.0-15.0)+10.0); }

  void main() {
    float d = aSeed * 0.32;
    float g  = eio((uGather - d * 0.38) / 0.62);
    float p1 = eio((uP1 - d * 0.22) / 0.78);
    float p2 = eio((uP2 - d * 0.22) / 0.78);

    // deep-space start -> orb, with a tangential spiral swirl while inbound
    vec3 p = mix(position, aOrb, g);
    float infl = sin(g * 3.14159);
    float ang = aSeed * 40.0 + uTime * 0.5;
    p += vec3(cos(ang), sin(ang * 0.7), sin(ang * 1.3)) * 0.6 * infl;

    // liquid curl while morphing (organic, not linear)
    float m1w = p1 * (1.0 - p1) * 4.0;
    float m2w = p2 * (1.0 - p2) * 4.0;
    float sw = uTime * 2.1 + aSeed * 47.0;
    vec3 curl = vec3(
      sin(sw + p.y * 2.6),
      cos(sw * 0.83 + p.x * 2.6),
      sin(sw * 1.29 + p.z * 2.6)
    ) * (0.16 * m1w + 0.10 * m2w);
    p += curl;

    p = mix(p, aHello, p1);
    p = mix(p, aName, p2);

    // final settle: particles pull slightly toward camera plane & shrink
    p.z += p2 * 0.35;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float settle = 1.0 - 0.32 * p2; // letters read crisper when smaller
    gl_PointSize = aSize * uPR * (380.0 / max(1.0, -mv.z)) * settle;

    // alpha: gentle ceiling so additive blending never blows out to white,
    // excess particles evaporate during morph 2, calm fade at the end
    float evap = mix(1.0, 1.0 - p2, aEvap);
    vAlpha = (0.08 + 0.40 * g) * evap * (1.0 - uOut);
    vTint = aTint;
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying float vTint;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    // soft round point with a warm core — capped so it never reaches white
    float core = smoothstep(0.26, 0.0, d);
    float halo = smoothstep(0.5, 0.12, d) * 0.4;
    float a = (core * 0.55 + halo) * vAlpha;
    if (a < 0.004) discard;
    vec3 gold = vec3(0.92, 0.62, 0.22);
    vec3 warm = vec3(0.98, 0.82, 0.55);
    vec3 col = min(mix(gold, warm, vTint) + vec3(0.12, 0.06, 0.0) * core * vTint,
                   vec3(1.0, 0.74, 0.34));
    gl_FragColor = vec4(col * a, a);
  }
`;

function fibSphere(i: number, n: number, r: number, out: Float32Array, o: number) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  out[o] = r * Math.sin(phi) * Math.cos(theta);
  out[o + 1] = r * Math.cos(phi);
  out[o + 2] = r * Math.sin(phi) * Math.sin(theta);
}

function pick(samples: Float32Array, count: number, i: number, jitter: number): [number, number, number] {
  const n = Math.max(1, count);
  const s = Math.floor(Math.random() * n);
  return [
    samples[s * 3] + (Math.random() - 0.5) * jitter,
    samples[s * 3 + 1] + (Math.random() - 0.5) * jitter,
    samples[s * 3 + 2] + (Math.random() - 0.5) * jitter * 0.4,
  ];
}

function buildParticles(count: number, hello: TextSamples, name: TextSamples) {
  const pos = new Float32Array(count * 3);
  const aOrb = new Float32Array(count * 3);
  const aHello = new Float32Array(count * 3);
  const aName = new Float32Array(count * 3);
  const aSeed = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aTint = new Float32Array(count);
  const aEvap = new Float32Array(count);

  const nameCount = name.count;
  for (let i = 0; i < count; i++) {
    // deep-space start: far behind the orb, spread wide, tiny
    const r = 15 + Math.random() * 15;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
    pos[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 7;

    fibSphere(i, count, 1.62, aOrb, i * 3);

    if (hello.count > 0) {
      const [x, y, z] = pick(hello.positions, hello.count, i, 0.045);
      aHello[i * 3] = x; aHello[i * 3 + 1] = y; aHello[i * 3 + 2] = z;
    } else {
      aHello[i * 3] = aOrb[i * 3]; aHello[i * 3 + 1] = aOrb[i * 3 + 1]; aHello[i * 3 + 2] = aOrb[i * 3 + 2];
    }

    // final text: first `nameCount` particles claim a pixel slot (extra
    // particles reuse slots for density but still evaporate)
    if (nameCount > 0) {
      const hasSlot = i < nameCount;
      const [x, y, z] = pick(name.positions, nameCount, i, 0.04);
      aName[i * 3] = x; aName[i * 3 + 1] = y; aName[i * 3 + 2] = z;
      aEvap[i] = hasSlot ? 0 : 1;
    } else {
      aName[i * 3] = aHello[i * 3]; aName[i * 3 + 1] = aHello[i * 3 + 1]; aName[i * 3 + 2] = aHello[i * 3 + 2];
      aEvap[i] = 0;
    }

    aSeed[i] = Math.random();
    aSize[i] = 1.0 + Math.random() * 2.4;
    aTint[i] = Math.random() < 0.25 ? Math.random() * 0.35 : 0.35 + Math.random() * 0.65;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aOrb', new THREE.BufferAttribute(aOrb, 3));
  geo.setAttribute('aHello', new THREE.BufferAttribute(aHello, 3));
  geo.setAttribute('aName', new THREE.BufferAttribute(aName, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));
  geo.setAttribute('aEvap', new THREE.BufferAttribute(aEvap, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPR: { value: 1 },
      uGather: { value: 0 },
      uP1: { value: 0 },
      uP2: { value: 0 },
      uOut: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { geo, mat };
}

interface ParticleMorphProps {
  count: number;
  hello: TextSamples;
  name: TextSamples;
}

export function ParticleMorph({ count, hello, name }: ParticleMorphProps) {
  const { geo, mat } = useMemo(
    () => buildParticles(count, hello, name),
    [count, hello, name]
  );

  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    mat.uniforms.uTime.value = t;
    mat.uniforms.uPR.value = state.gl.getPixelRatio();
    mat.uniforms.uGather.value = s.gather;
    mat.uniforms.uP1.value = s.p1;
    mat.uniforms.uP2.value = s.p2;
    mat.uniforms.uOut.value = s.out;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
