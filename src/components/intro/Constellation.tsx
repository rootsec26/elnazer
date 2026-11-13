import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';
import type { SkyData } from './skyLayout';

// Thin constellation lines between nearby words + occasional signal pulses.
// Everything on GPU via attributes — no per-frame JS vertex work.

const EDGE_VERT = /* glsl */ `
  attribute float aAlpha;
  attribute float aReveal;
  uniform float uReveal;
  uniform float uFade;
  varying float vA;
  void main() {
    vA = aAlpha * step(aReveal, uReveal) * uFade;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const EDGE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    vec3 col = vec3(0.16, 0.62, 0.55);
    gl_FragColor = vec4(col * vA, vA);
  }
`;

const PULSE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uEnv;
  uniform float uFade;
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aPhase;
  attribute float aSpeed;
  varying float vA;
  void main() {
    float t = fract(uTime * aSpeed * 0.1 + aPhase);
    vec3 p = mix(aFrom, aTo, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = sin(t * 3.14159);
    // tiny sharp signal dot — hard cap, never a blob
    float css = (0.9 + 1.8 * s);
    gl_PointSize = clamp(css, 0.8, 3.0) * uPR;
    // each pulse runs only part of the time — "from time to time"
    float gate = step(0.55, fract(uTime * 0.12 + aPhase * 5.0));
    vA = s * uEnv * uFade * gate * 0.8;
  }
`;
const PULSE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.15, length(uv)) * vA;
    if (a < 0.004) discard;
    vec3 col = vec3(0.36, 0.85, 0.72);
    gl_FragColor = vec4(col * a, a);
  }
`;

const PULSE_COUNT = 48;

export function Constellation({ sky }: { sky: SkyData }) {
  const edgeMat = useRef<THREE.ShaderMaterial>(null!);
  const pulseMat = useRef<THREE.ShaderMaterial>(null!);

  const { edgeGeo, pulseGeo } = useMemo(() => {
    const e = sky.edges;
    const pos = new Float32Array(e.length * 6);
    const alpha = new Float32Array(e.length * 2);
    const reveal = new Float32Array(e.length * 2);
    e.forEach((ed, i) => {
      pos.set([ed.ax, ed.ay, ed.az, ed.bx, ed.by, ed.bz], i * 6);
      alpha[i * 2] = ed.alpha * 0.5; alpha[i * 2 + 1] = ed.alpha * 0.5;
      reveal[i * 2] = ed.reveal; reveal[i * 2 + 1] = ed.reveal;
    });
    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    eg.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    eg.setAttribute('aReveal', new THREE.BufferAttribute(reveal, 1));

    // pulses ride a random subset of edges
    const from = new Float32Array(PULSE_COUNT * 3);
    const to = new Float32Array(PULSE_COUNT * 3);
    const phase = new Float32Array(PULSE_COUNT);
    const speed = new Float32Array(PULSE_COUNT);
    for (let i = 0; i < PULSE_COUNT; i++) {
      const ed = e[Math.floor(Math.random() * e.length)];
      from.set([ed.ax, ed.ay, ed.az], i * 3);
      to.set([ed.bx, ed.by, ed.bz], i * 3);
      phase[i] = Math.random();
      speed[i] = 0.5 + Math.random() * 0.9;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PULSE_COUNT * 3), 3));
    pg.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
    pg.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
    pg.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    pg.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    return { edgeGeo: eg, pulseGeo: pg };
  }, [sky]);

  const edgeMaterial = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG,
      uniforms: { uReveal: { value: 0 }, uFade: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
    []
  );
  const pulseMaterial = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: PULSE_VERT, fragmentShader: PULSE_FRAG,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uEnv: { value: 0 }, uFade: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
    []
  );

  useEffect(() => () => {
    edgeGeo.dispose(); pulseGeo.dispose();
    edgeMaterial.dispose(); pulseMaterial.dispose();
  }, [edgeGeo, pulseGeo, edgeMaterial, pulseMaterial]);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const fade = 1 - s.morph * 0.85;
    edgeMaterial.uniforms.uReveal.value = s.lines;
    edgeMaterial.uniforms.uFade.value = fade;
    pulseMaterial.uniforms.uTime.value = t;
    pulseMaterial.uniforms.uPR.value = state.gl.getPixelRatio();
    pulseMaterial.uniforms.uEnv.value = s.lines * (1 - s.lines * 0.4);
    pulseMaterial.uniforms.uFade.value = fade;
  });

  return (
    <group>
      <lineSegments geometry={edgeGeo} material={edgeMaterial} frustumCulled={false} />
      <points geometry={pulseGeo} material={pulseMaterial} frustumCulled={false} />
    </group>
  );
}
