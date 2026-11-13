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
  attribute vec3 aSky;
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
    float g = eio((uAppear - d * 0.3) / 0.7);
    float m = eio((uMorph - d * 0.25) / 0.75);

    // start distributed across the sky (star/word positions), tiny drift
    vec3 p = mix(position, aSky, g);
    float drift = sin(g * 3.14159);
    float ang = aSeed * 40.0 + uTime * 0.4;
    p += vec3(cos(ang), sin(ang * 0.7), sin(ang * 1.3)) * 0.3 * drift;

    // liquid curl while morphing sky -> name
    float mw = m * (1.0 - m) * 4.0;
    float sw = uTime * 2.0 + aSeed * 47.0;
    p += vec3(
      sin(sw + p.y * 2.2),
      cos(sw * 0.83 + p.x * 2.2),
      sin(sw * 1.29 + p.z * 2.2)
    ) * 0.22 * mw;

    p = mix(p, aName, m);
    p.z += m * 0.3;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    // tiny sharp points — css px clamped to [0.8, 3.5], settles smaller
    float css = aSize * (620.0 / max(1.0, -mv.z)) * (1.0 - 0.4 * m);
    gl_PointSize = clamp(css, 0.8, 3.5) * uPR;

    float evap = mix(1.0, 1.0 - m, aEvap);
    vMorph = m;
    vTint = aTint;
    // ambient motes stay faint; the name reads clearly at the end
    vAlpha = (0.05 + 0.20 * g) * (0.5 + 0.9 * m) * evap * (1.0 - uOut);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying float vTint;
  varying float vMorph;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float a = smoothstep(0.5, 0.15, d) * vAlpha;
    if (a < 0.004) discard;
    vec3 teal = vec3(${GLSL_CAP_TEAL});
    vec3 amber = vec3(${GLSL_CAP_AMBER});
    vec3 col = mix(teal, amber, vMorph);
    col = mix(col, vec3(0.88, 0.60, 0.22), vTint * 0.3 * vMorph);
    col = min(col, vec3(0.92, 0.74, 0.45));
    gl_FragColor = vec4(col * a, a);
  }
`;

function buildParticles(count: number, skyPoints: Float32Array, name: TextSamples) {
  const skyCount = Math.max(1, skyPoints.length / 3);
  const pos = new Float32Array(count * 3);
  const aSky = new Float32Array(count * 3);
  const aName = new Float32Array(count * 3);
  const aSeed = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aTint = new Float32Array(count);
  const aEvap = new Float32Array(count);

  const nameCount = name.count;
  for (let i = 0; i < count; i++) {
    // particles begin scattered across the sky volume (star/word spots)
    const s = Math.floor(Math.random() * skyCount);
    aSky[i * 3] = skyPoints[s * 3] + (Math.random() - 0.5) * 0.35;
    aSky[i * 3 + 1] = skyPoints[s * 3 + 1] + (Math.random() - 0.5) * 0.35;
    aSky[i * 3 + 2] = skyPoints[s * 3 + 2] + (Math.random() - 0.5) * 0.3;
    // `position` doubles as the pre-gather deep start for a quick spiral-in
    const r = 10 + Math.random() * 8;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = aSky[i * 3] * 2.2 + r * Math.sin(ph) * Math.cos(th) * 0.4;
    pos[i * 3 + 1] = aSky[i * 3 + 1] * 2.2 + r * Math.sin(ph) * Math.sin(th) * 0.3;
    pos[i * 3 + 2] = aSky[i * 3 + 2] - 4 - Math.random() * 4;

    if (nameCount > 0) {
      const hasSlot = i < nameCount;
      const n = Math.floor(Math.random() * nameCount);
      aName[i * 3] = name.positions[n * 3] + (Math.random() - 0.5) * 0.035;
      aName[i * 3 + 1] = name.positions[n * 3 + 1] + (Math.random() - 0.5) * 0.035;
      aName[i * 3 + 2] = name.positions[n * 3 + 2];
      aEvap[i] = hasSlot ? 0 : 1;
    } else {
      aName[i * 3] = aSky[i * 3]; aName[i * 3 + 1] = aSky[i * 3 + 1]; aName[i * 3 + 2] = aSky[i * 3 + 2];
      aEvap[i] = 0;
    }

    aSeed[i] = Math.random();
    aSize[i] = 0.010 + Math.random() * 0.030; // world units -> ~1-3.5px
    aTint[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSky', new THREE.BufferAttribute(aSky, 3));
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
  skyPoints: Float32Array;
}

export function ParticleMorph({ count, name, skyPoints }: ParticleMorphProps) {
  const { geo, mat } = useMemo(
    () => buildParticles(count, skyPoints, name),
    [count, skyPoints, name]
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
    mat.uniforms.uAppear.value = s.stars;
    mat.uniforms.uMorph.value = s.morph;
    mat.uniforms.uOut.value = s.out;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
