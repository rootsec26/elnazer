import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';
import type { TextSamples } from './textSampler';
import { GLSL_CAP_TEAL, GLSL_CAP_AMBER } from './introPalette';

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAppear;
  uniform float uMorph;
  uniform float uOut;
  attribute vec3 aCloud;
  attribute vec3 aName;
  attribute float aSeed;
  attribute float aSize;
  attribute float aTint;
  attribute float aEvap;
  varying float vTint;
  varying float vMorph;
  varying float vAlpha;

  float eio(float x){ x = clamp(x, 0.0, 1.0); return x*x*x*(x*(x*6.0-15.0)+10.0); }

  void main() {
    float d = aSeed * 0.32;
    float g = eio((uAppear - d * 0.35) / 0.65);
    float m = eio((uMorph - d * 0.25) / 0.75);

    // deep-space start -> network volume cloud (spiral inflow)
    vec3 p = mix(position, aCloud, g);
    float infl = sin(g * 3.14159);
    float ang = aSeed * 40.0 + uTime * 0.5;
    p += vec3(cos(ang), sin(ang * 0.7), sin(ang * 1.3)) * 0.55 * infl;

    // liquid curl while morphing network -> name
    float mw = m * (1.0 - m) * 4.0;
    float sw = uTime * 2.1 + aSeed * 47.0;
    p += vec3(
      sin(sw + p.y * 2.6),
      cos(sw * 0.83 + p.x * 2.6),
      sin(sw * 1.29 + p.z * 2.6)
    ) * 0.14 * mw;

    p = mix(p, aName, m);
    p.z += m * 0.35; // settle toward camera plane

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float settle = 1.0 - 0.34 * m;
    gl_PointSize = aSize * uPR * (360.0 / max(1.0, -mv.z)) * settle;

    float evap = mix(1.0, 1.0 - m, aEvap);
    vMorph = m;
    vTint = aTint;
    vAlpha = (0.05 + 0.30 * g) * (0.45 + 0.55 * m) * evap * (1.0 - uOut);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform float uMorph;
  varying float vTint;
  varying float vMorph;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = smoothstep(0.26, 0.0, d);
    float halo = smoothstep(0.5, 0.12, d) * 0.4;
    float a = (core * 0.6 + halo) * vAlpha;
    if (a < 0.004) discard;
    // teal cloud -> warm amber name, hard-capped — never white
    vec3 teal = vec3(0.16, 0.70, 0.62);
    vec3 tealHi = vec3(${GLSL_CAP_TEAL});
    vec3 amber = vec3(${GLSL_CAP_AMBER});
    vec3 cloudCol = mix(teal, tealHi, vTint * 0.6);
    vec3 nameCol = mix(vec3(0.85, 0.58, 0.20), amber, 0.4 + vTint * 0.6);
    vec3 col = mix(cloudCol, nameCol, vMorph);
    col = min(col, vec3(0.92, 0.74, 0.45));
    gl_FragColor = vec4(col * a, a);
  }
`;

interface CloudBounds { x: number; y: number; z: number }

function buildParticles(count: number, cloud: CloudBounds, name: TextSamples, mobile: boolean) {
  const pos = new Float32Array(count * 3);
  const aCloud = new Float32Array(count * 3);
  const aName = new Float32Array(count * 3);
  const aSeed = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aTint = new Float32Array(count);
  const aEvap = new Float32Array(count);

  const nameCount = name.count;
  for (let i = 0; i < count; i++) {
    // deep-space start
    const r = 15 + Math.random() * 15;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
    pos[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 7;

    // ambient cloud filling the network volume
    aCloud[i * 3] = (Math.random() - 0.5) * 2 * cloud.x;
    aCloud[i * 3 + 1] = (Math.random() - 0.5) * 2 * cloud.y;
    aCloud[i * 3 + 2] = (Math.random() - 0.5) * 2 * cloud.z;

    if (nameCount > 0) {
      const hasSlot = i < nameCount;
      const s = Math.floor(Math.random() * nameCount);
      aName[i * 3] = name.positions[s * 3] + (Math.random() - 0.5) * 0.04;
      aName[i * 3 + 1] = name.positions[s * 3 + 1] + (Math.random() - 0.5) * 0.04;
      aName[i * 3 + 2] = name.positions[s * 3 + 2];
      aEvap[i] = hasSlot ? 0 : 1;
    } else {
      aName[i * 3] = aCloud[i * 3]; aName[i * 3 + 1] = aCloud[i * 3 + 1]; aName[i * 3 + 2] = aCloud[i * 3 + 2];
      aEvap[i] = 0;
    }

    aSeed[i] = Math.random();
    aSize[i] = 1.0 + Math.random() * 2.2;
    aTint[i] = Math.random();
  }
  void mobile;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCloud', new THREE.BufferAttribute(aCloud, 3));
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
      uAppear: { value: 0 },
      uMorph: { value: 0 },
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
  name: TextSamples;
  mobile: boolean;
}

export function ParticleMorph({ count, name, mobile }: ParticleMorphProps) {
  // cloud volume mirrors the network bounding box (desktop wide / mobile tall)
  const cloud = useMemo<CloudBounds>(
    () => mobile ? { x: 1.6, y: 3.4, z: 0.9 } : { x: 3.4, y: 2.0, z: 0.9 },
    [mobile]
  );
  const { geo, mat } = useMemo(
    () => buildParticles(count, cloud, name, mobile),
    [count, cloud, name, mobile]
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
    mat.uniforms.uAppear.value = s.appear;
    mat.uniforms.uMorph.value = s.morph;
    mat.uniforms.uOut.value = s.out;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
