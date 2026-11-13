import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage } from './introTimeline';

// ── Canvas text sampling: pixel-perfect positions for any script (incl. Arabic) ──
function sampleText(text: string, font: string, maxSamples = 9000): Float32Array {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 288;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, c.width / 2, c.height / 2 + 8);

  const { data } = ctx.getImageData(0, 0, c.width, c.height);
  const pts: number[] = [];
  let minX = c.width, maxX = 0, minY = c.height, maxY = 0;
  for (let y = 0; y < c.height; y += 2) {
    for (let x = 0; x < c.width; x += 2) {
      if (data[(y * c.width + x) * 4 + 3] > 110) {
        pts.push(x, y);
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (pts.length === 0) return new Float32Array(0);

  // normalize sampled pixels into world space, preserving aspect
  const wpx = Math.max(1, maxX - minX);
  const hpx = Math.max(1, maxY - minY);
  const worldW = 5.4;
  const worldH = worldW * (hpx / wpx);
  const out = new Float32Array(maxSamples * 3);
  const n = pts.length / 2;
  const step = Math.max(1, Math.floor(n / maxSamples));
  let k = 0;
  for (let i = 0; i < n && k < maxSamples; i += step) {
    const px = pts[i * 2];
    const py = pts[i * 2 + 1];
    out[k * 3] = ((px - (minX + maxX) / 2) / wpx) * worldW;
    out[k * 3 + 1] = -((py - (minY + maxY) / 2) / hpx) * worldH;
    out[k * 3 + 2] = (Math.random() - 0.5) * 0.15;
    k++;
  }
  return out.subarray(0, k * 3);
}

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uGather;
  uniform float uM1;
  uniform float uM2;
  uniform float uFade;
  attribute vec3 aOrb;
  attribute vec3 aW1;
  attribute vec3 aW2;
  attribute float aSeed;
  attribute float aSize;
  attribute float aTint;
  varying float vTint;
  varying float vAlpha;

  float eio(float x){ x = clamp(x, 0.0, 1.0); return x*x*x*(x*(x*6.0-15.0)+10.0); }

  void main() {
    float d = aSeed * 0.3;
    float g  = eio((uGather - d * 0.35) / 0.65);
    float m1 = eio((uM1 - d * 0.25) / 0.75);
    float m2 = eio((uM2 - d * 0.25) / 0.75);

    vec3 p = mix(position, aOrb, g);
    p = mix(p, aW1, m1);
    p = mix(p, aW2, m2);

    // liquid swirl while morphing
    float morphAmt = g * (1.0 - g) * 4.0 + m1 * (1.0 - m1) * 4.0 + m2 * (1.0 - m2) * 4.0;
    float sw = uTime * 2.4 + aSeed * 43.0;
    p += vec3(sin(sw + p.y * 3.0), cos(sw * 0.83 + p.x * 3.0), sin(sw * 1.31)) * 0.07 * morphAmt;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPR * (340.0 / max(1.0, -mv.z));
    vTint = aTint;
    vAlpha = (0.12 + 0.88 * g) * (1.0 - uFade);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  varying float vTint;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float a = smoothstep(0.5, 0.06, d) * vAlpha;
    if (a < 0.003) discard;
    vec3 gold = vec3(0.98, 0.72, 0.30);
    vec3 warm = vec3(1.0, 0.94, 0.80);
    vec3 col = mix(gold, warm, vTint);
    gl_FragColor = vec4(col * a, a);
  }
`;

// fibonacci sphere for the neural orb target
function fibSphere(i: number, n: number, r: number, out: Float32Array, o: number) {
  const phi = Math.acos(1 - (2 * (i + 0.5)) / n);
  const theta = Math.PI * (1 + Math.sqrt(5)) * i;
  out[o] = r * Math.sin(phi) * Math.cos(theta);
  out[o + 1] = r * Math.cos(phi);
  out[o + 2] = r * Math.sin(phi) * Math.sin(theta);
}

function buildParticles(count: number, hello: Float32Array, brand: Float32Array) {
  const pos = new Float32Array(count * 3);
  const aOrb = new Float32Array(count * 3);
  const aW1 = new Float32Array(count * 3);
  const aW2 = new Float32Array(count * 3);
  const aSeed = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aTint = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // deep-space start: far behind, spread out, tiny
    const r = 14 + Math.random() * 14;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
    pos[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 6; // always behind the orb

    fibSphere(i, count, 1.62, aOrb, i * 3);

    const s1 = Math.floor(Math.random() * (hello.length / 3));
    aW1[i * 3] = hello[s1 * 3] + (Math.random() - 0.5) * 0.05;
    aW1[i * 3 + 1] = hello[s1 * 3 + 1] + (Math.random() - 0.5) * 0.05;
    aW1[i * 3 + 2] = hello[s1 * 3 + 2];

    const s2 = Math.floor(Math.random() * (brand.length / 3));
    aW2[i * 3] = brand[s2 * 3] + (Math.random() - 0.5) * 0.05;
    aW2[i * 3 + 1] = brand[s2 * 3 + 1] + (Math.random() - 0.5) * 0.05;
    aW2[i * 3 + 2] = brand[s2 * 3 + 2];

    aSeed[i] = Math.random();
    aSize[i] = 1.1 + Math.random() * 2.3;
    aTint[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aOrb', new THREE.BufferAttribute(aOrb, 3));
  geo.setAttribute('aW1', new THREE.BufferAttribute(aW1, 3));
  geo.setAttribute('aW2', new THREE.BufferAttribute(aW2, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 },
      uPR: { value: 1 },
      uGather: { value: 0 },
      uM1: { value: 0 },
      uM2: { value: 0 },
      uFade: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { geo, mat };
}

interface ParticleMorphProps {
  count: number;
  word1: string;
  word2: string;
  font1: string;
  font2: string;
}

export function ParticleMorph({ count, word1, word2, font1, font2 }: ParticleMorphProps) {
  const hello = useMemo(() => sampleText(word1, font1), [word1, font1]);
  const brand = useMemo(() => sampleText(word2, font2), [word2, font2]);
  const { geo, mat } = useMemo(
    () => buildParticles(count, hello.length ? hello : new Float32Array([0, 0, 0]), brand.length ? brand : new Float32Array([0, 0, 0])),
    [count, hello, brand]
  );

  useEffect(() => () => {
    geo.dispose();
    mat.dispose();
  }, [geo, mat]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const s = introStage(t);
    mat.uniforms.uTime.value = t;
    mat.uniforms.uPR.value = state.gl.getPixelRatio();
    mat.uniforms.uGather.value = s.gather;
    mat.uniforms.uM1.value = s.m1;
    mat.uniforms.uM2.value = s.m2;
    mat.uniforms.uFade.value = s.fade;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}
