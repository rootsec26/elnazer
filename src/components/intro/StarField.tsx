import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { introStage, sceneTime } from './introTimeline';
import type { SkyData } from './skyLayout';

// Small sharp stars only — hard-capped point size, low alpha, NormalBlending.
const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAppear;
  uniform float uFade;
  attribute float aSeed;
  varying float vA;
  void main() {
    float tw = 0.7 + 0.3 * sin(uTime * (0.4 + aSeed * 0.8) + aSeed * 43.0);
    vA = uAppear * uFade * (0.22 + 0.5 * aSeed) * tw;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // depth -2..-15: nearer stars slightly larger, still tiny and sharp
    float near = clamp((-mv.z - 2.0) / 13.0, 0.0, 1.0);
    float css = (0.9 + aSeed * 2.4) * (0.75 + 0.45 * (1.0 - near));
    gl_PointSize = clamp(css, 0.8, 3.5) * uPR;
  }
`;
const FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    // sharp dot with short falloff — no soft blob
    float a = smoothstep(0.5, 0.18, d) * vA;
    if (a < 0.004) discard;
    vec3 col = vec3(0.16, 0.62, 0.55); // muted teal-gray
    gl_FragColor = vec4(col, a);
  }
`;

export function StarField({ sky }: { sky: SkyData }) {
  const mat = useRef<THREE.ShaderMaterial>(null!);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sky.stars.pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sky.stars.seed, 1));
    return g;
  }, [sky]);

  const material = useMemo(
    () => new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPR: { value: 1 },
        uAppear: { value: 0 },
        uFade: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      // NormalBlending — stars must not accumulate into white
    }),
    []
  );

  useEffect(() => () => {
    geo.dispose();
    material.dispose();
  }, [geo, material]);

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const m = material;
    m.uniforms.uTime.value = t;
    m.uniforms.uPR.value = state.gl.getPixelRatio();
    m.uniforms.uAppear.value = s.stars;
    // stars dissolve as the sky morphs into the name
    m.uniforms.uFade.value = 1 - s.morph * 0.9;
  });

  return <points geometry={geo} material={material} frustumCulled={false} />;
}
