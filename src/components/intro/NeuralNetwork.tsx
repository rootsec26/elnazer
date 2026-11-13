import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TIMELINE, introStage, sceneTime, easeIO, clamp01 } from './introTimeline';
import { INK, GLSL_CAP_TEAL, GLSL_CAP_AMBER, GLSL_CAP_WARM } from './introPalette';

// ── Layout ────────────────────────────────────────────────────────────────
const DESKTOP_LAYERS = [6, 9, 9, 7, 4];
const MOBILE_LAYERS = [5, 6, 6, 5, 3];
const INPUT_WORDS = ['Read', 'Write', 'Listen', 'Speak', 'Grammar', 'Vocabulary'];
const HIDDEN_WORDS = ['the', 'is', 'are', 'ing', 'ed'];
const OUTPUT_WORDS = ['Fluent', 'Confident', 'Ready'];

interface NetData {
  nodePos: Float32Array;      // xyz per neuron
  nodeLayer: Float32Array;    // 0..1 normalized layer
  nodeSize: Float32Array;
  nodeSeed: Float32Array;
  edgePos: Float32Array;      // segments
  edgeAlpha: Float32Array;    // weight -> alpha
  edgeReveal: Float32Array;   // draw-on threshold per vertex
  pulseFrom: Float32Array;
  pulseTo: Float32Array;
  pulsePhase: Float32Array;
  pulseSpeed: Float32Array;
  pulseW: Float32Array;
  neuronIndex: { layer: number; idx: number }[];
  layers: number[][];         // neuron flat indices per layer
  wordAnchors: { pos: THREE.Vector3; outward: THREE.Vector3 }[];
  hiddenAnchors: { pos: THREE.Vector3 }[];
  outputAnchors: { pos: THREE.Vector3; outward: THREE.Vector3 }[];
}

function buildNetwork(mobile: boolean): NetData {
  const layerCounts = mobile ? MOBILE_LAYERS : DESKTOP_LAYERS;
  const L = layerCounts.length;
  const total = layerCounts.reduce((a, b) => a + b, 0);

  const nodePos = new Float32Array(total * 3);
  const nodeLayer = new Float32Array(total);
  const nodeSize = new Float32Array(total);
  const nodeSeed = new Float32Array(total);
  const layers: number[][] = [];
  const flat: { x: number; y: number; z: number; layer: number; idx: number }[] = [];

  let fi = 0;
  layerCounts.forEach((n, li) => {
    const layerNorm = L === 1 ? 0 : li / (L - 1);
    const idxs: number[] = [];
    for (let j = 0; j < n; j++) {
      let x: number, y: number, z: number;
      if (!mobile) {
        // horizontal feed-forward: input left -> output right
        x = -3.1 + (6.2 * li) / (L - 1);
        const arc = (j / Math.max(1, n - 1) - 0.5) * 1.9;
        y = arc + Math.sin(li * 1.7 + j * 0.9) * 0.12;
        z = Math.sin(j * 2.3 + li * 1.1) * 0.5 + (j % 2 === 0 ? 0.12 : -0.12);
      } else {
        // vertical feed-forward: input top -> output bottom
        y = 3.0 - (6.0 * li) / (L - 1);
        const arc = (j / Math.max(1, n - 1) - 0.5) * 2.4;
        x = arc * 0.55 + Math.sin(li * 1.9 + j) * 0.1;
        z = Math.cos(j * 2.1 + li * 0.8) * 0.5;
      }
      nodePos[fi * 3] = x; nodePos[fi * 3 + 1] = y; nodePos[fi * 3 + 2] = z;
      nodeLayer[fi] = layerNorm;
      nodeSize[fi] = 0.055 + Math.random() * 0.045;
      nodeSeed[fi] = Math.random();
      flat.push({ x, y, z, layer: li, idx: j });
      idxs.push(fi);
      fi++;
    }
    layers.push(idxs);
  });

  // fully-connected edges between consecutive layers
  const edgePairs: { a: number; b: number; li: number }[] = [];
  for (let li = 0; li < L - 1; li++) {
    for (const a of layers[li]) for (const b of layers[li + 1]) edgePairs.push({ a, b, li });
  }
  const E = edgePairs.length;
  const edgePos = new Float32Array(E * 6);
  const edgeAlpha = new Float32Array(E * 2);
  const edgeReveal = new Float32Array(E * 2);
  edgePairs.forEach((e, i) => {
    const A = flat[e.a], B = flat[e.b];
    edgePos.set([A.x, A.y, A.z, B.x, B.y, B.z], i * 6);
    const w = 0.35 + Math.random() * 0.65; // "weight" -> visibility
    edgeAlpha[i * 2] = w; edgeAlpha[i * 2 + 1] = w;
    const rev = (e.li + 1) / L;
    edgeReveal[i * 2] = rev; edgeReveal[i * 2 + 1] = rev;
  });

  // signal pulses: 2 per edge (desktop) / 1 (mobile)
  const perEdge = mobile ? 1 : 2;
  const P = E * perEdge;
  const pulseFrom = new Float32Array(P * 3);
  const pulseTo = new Float32Array(P * 3);
  const pulsePhase = new Float32Array(P);
  const pulseSpeed = new Float32Array(P);
  const pulseW = new Float32Array(P);
  let pi = 0;
  edgePairs.forEach((e, i) => {
    const A = flat[e.a], B = flat[e.b];
    for (let k = 0; k < perEdge; k++) {
      pulseFrom.set([A.x, A.y, A.z], pi * 3);
      pulseTo.set([B.x, B.y, B.z], pi * 3);
      pulsePhase[pi] = Math.random();
      pulseSpeed[pi] = 0.5 + Math.random() * 0.8;
      pulseW[pi] = 0.4 + Math.random() * 0.6;
      pi++;
    }
  });

  // word anchors
  const wordAnchors: NetData['wordAnchors'] = [];
  const inputIdx = layers[0];
  const wordCount = Math.min(INPUT_WORDS.length, inputIdx.length);
  for (let i = 0; i < wordCount; i++) {
    const n = flat[inputIdx[i]];
    const outward = mobile ? new THREE.Vector3(0, 0.95, 0.15) : new THREE.Vector3(-1.0, 0.1, 0.1);
    wordAnchors.push({ pos: new THREE.Vector3(n.x, n.y, n.z), outward });
  }
  const hiddenAnchors: NetData['hiddenAnchors'] = [];
  if (!mobile) {
    for (let i = 0; i < HIDDEN_WORDS.length; i++) {
      const midLayers = layers.slice(1, L - 1).flat();
      const n = flat[midLayers[Math.floor(Math.random() * midLayers.length)]];
      hiddenAnchors.push({ pos: new THREE.Vector3(n.x, n.y + 0.22, n.z + 0.25) });
    }
  }
  const outputAnchors: NetData['outputAnchors'] = [];
  const outIdx = layers[L - 1];
  for (let i = 0; i < Math.min(OUTPUT_WORDS.length, outIdx.length); i++) {
    const n = flat[outIdx[i]];
    const outward = mobile ? new THREE.Vector3(0, -0.95, 0.15) : new THREE.Vector3(1.0, -0.05, 0.1);
    outputAnchors.push({ pos: new THREE.Vector3(n.x, n.y, n.z), outward });
  }

  return {
    nodePos, nodeLayer, nodeSize, nodeSeed,
    edgePos, edgeAlpha, edgeReveal,
    pulseFrom, pulseTo, pulsePhase, pulseSpeed, pulseW,
    neuronIndex: flat.map((f) => ({ layer: f.layer, idx: f.idx })),
    layers, wordAnchors, hiddenAnchors, outputAnchors,
  };
}

// ── Shaders ───────────────────────────────────────────────────────────────
const NEURON_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uAppear;
  uniform float uFadeNet;
  uniform float uWaveT0;
  uniform float uWaveGap;
  uniform float uLayerSpan;
  uniform float uWaveDur;
  attribute float aSize;
  attribute float aSeed;
  attribute float aLayer;
  varying float vAct;
  varying float vAlpha;
  varying float vLayer;
  void main() {
    float appear = smoothstep(aLayer * 0.45, aLayer * 0.45 + 0.22, uAppear);
    float act = 0.0;
    for (int k = 0; k < 3; k++) {
      float start = uWaveT0 + float(k) * uWaveGap;
      float lt = (uTime - start - aLayer * uLayerSpan) / uWaveDur;
      act += sin(clamp(lt, 0.0, 1.0) * 3.14159);
    }
    act = clamp(act, 0.0, 1.0);
    vAct = act;
    vLayer = aLayer;
    vAlpha = appear * uFadeNet;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float tw = 0.85 + 0.15 * sin(uTime * 2.0 + aSeed * 40.0);
    gl_PointSize = aSize * uPR * (320.0 / max(1.0, -mv.z)) * (1.0 + act * 0.9) * tw;
  }
`;
const NEURON_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying float vAct;
  varying float vAlpha;
  varying float vLayer;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    float core = smoothstep(0.5, 0.12, d);
    float ring = smoothstep(0.5, 0.44, d) * smoothstep(0.36, 0.44, d);
    float a = (core * 0.7 + ring * 0.45) * vAlpha * (0.5 + 0.5 * vAct);
    if (a < 0.004) discard;
    vec3 teal = vec3(0.10, 0.42, 0.38);
    vec3 tealHot = vec3(0.36, 0.85, 0.72);   // == GLSL_CAP_TEAL-ish
    vec3 amber = vec3(0.90, 0.64, 0.23);
    vec3 col = mix(teal, tealHot, vAct);
    col = mix(col, amber, smoothstep(0.82, 1.0, vLayer) * 0.85);
    col = min(col, vec3(0.92, 0.76, 0.48));
    gl_FragColor = vec4(col * a, a);
  }
`;

const EDGE_VERT = /* glsl */ `
  attribute float aAlpha;
  attribute float aReveal;
  uniform float uReveal;
  uniform float uFadeNet;
  varying float vA;
  void main() {
    vA = aAlpha * step(aReveal, uReveal) * uFadeNet;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const EDGE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    vec3 col = vec3(0.10, 0.48, 0.42);
    gl_FragColor = vec4(col * vA * 0.16, vA * 0.16);
  }
`;

const PULSE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPR;
  uniform float uEnv;
  uniform float uFadeNet;
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aW;
  varying float vA;
  void main() {
    float t = fract(uTime * aSpeed * 0.14 + aPhase);
    vec3 p = mix(aFrom, aTo, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float s = sin(t * 3.14159);
    gl_PointSize = (1.6 + 3.6 * s) * uPR * (180.0 / max(1.0, -mv.z));
    vA = s * aW * uEnv * uFadeNet;
  }
`;
const PULSE_FRAG = /* glsl */ `
  precision highp float;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d) * vA;
    if (a < 0.004) discard;
    vec3 col = vec3(0.36, 0.85, 0.72);
    gl_FragColor = vec4(col * a, a);
  }
`;

// ── Word label textures (canvas, amber-teal, never white) ─────────────────
const wordTexCache = new Map<string, THREE.CanvasTexture>();
function getWordTexture(text: string, color: string, px = 90): THREE.CanvasTexture {
  const key = `${text}|${color}|${px}`;
  const hit = wordTexCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = `700 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.fillText(text, c.width / 2, c.height / 2 + 6);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  wordTexCache.set(key, tex);
  return tex;
}

interface WordCfg {
  text: string;
  base: THREE.Vector3;
  outward: THREE.Vector3;
  kind: 'input' | 'hidden' | 'output';
  seed: number;
}

// ── Component ─────────────────────────────────────────────────────────────
export function NeuralNetwork({ mobile }: { mobile: boolean }) {
  const group = useRef<THREE.Group>(null!);
  const data = useMemo(() => buildNetwork(mobile), [mobile]);
  const neuronMat = useRef<THREE.ShaderMaterial>(null!);
  const edgeMat = useRef<THREE.ShaderMaterial>(null!);
  const pulseMat = useRef<THREE.ShaderMaterial>(null!);
  const spriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const spriteMats = useRef<(THREE.SpriteMaterial | null)[]>([]);

  const { nodeGeo, edgeGeo, pulseGeo } = useMemo(() => {
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(data.nodePos, 3));
    ng.setAttribute('aSize', new THREE.BufferAttribute(data.nodeSize, 1));
    ng.setAttribute('aSeed', new THREE.BufferAttribute(data.nodeSeed, 1));
    ng.setAttribute('aLayer', new THREE.BufferAttribute(data.nodeLayer, 1));

    const eg = new THREE.BufferGeometry();
    eg.setAttribute('position', new THREE.BufferAttribute(data.edgePos, 3));
    eg.setAttribute('aAlpha', new THREE.BufferAttribute(data.edgeAlpha, 1));
    eg.setAttribute('aReveal', new THREE.BufferAttribute(data.edgeReveal, 1));

    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(data.pulseFrom.length), 3));
    pg.setAttribute('aFrom', new THREE.BufferAttribute(data.pulseFrom, 3));
    pg.setAttribute('aTo', new THREE.BufferAttribute(data.pulseTo, 3));
    pg.setAttribute('aPhase', new THREE.BufferAttribute(data.pulsePhase, 1));
    pg.setAttribute('aSpeed', new THREE.BufferAttribute(data.pulseSpeed, 1));
    pg.setAttribute('aW', new THREE.BufferAttribute(data.pulseW, 1));
    return { nodeGeo: ng, edgeGeo: eg, pulseGeo: pg };
  }, [data]);

  const materials = useMemo(() => ({
    neuron: new THREE.ShaderMaterial({
      vertexShader: NEURON_VERT, fragmentShader: NEURON_FRAG,
      uniforms: {
        uTime: { value: 0 }, uPR: { value: 1 }, uAppear: { value: 0 }, uFadeNet: { value: 0 },
        uWaveT0: { value: TIMELINE.wavesStart }, uWaveGap: { value: 0.6 },
        uLayerSpan: { value: 0.5 }, uWaveDur: { value: 0.4 },
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
    edge: new THREE.ShaderMaterial({
      vertexShader: EDGE_VERT, fragmentShader: EDGE_FRAG,
      uniforms: { uReveal: { value: 0 }, uFadeNet: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
    pulse: new THREE.ShaderMaterial({
      vertexShader: PULSE_VERT, fragmentShader: PULSE_FRAG,
      uniforms: { uTime: { value: 0 }, uPR: { value: 1 }, uEnv: { value: 0 }, uFadeNet: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  }), []);

  useEffect(() => () => {
    nodeGeo.dispose(); edgeGeo.dispose(); pulseGeo.dispose();
    Object.values(materials).forEach((m) => m.dispose());
  }, [nodeGeo, edgeGeo, pulseGeo, materials]);

  // word sprites config
  const words: WordCfg[] = useMemo(() => {
    const list: WordCfg[] = [];
    data.wordAnchors.forEach((a, i) =>
      list.push({ text: INPUT_WORDS[i], base: a.pos.clone().add(a.outward.clone().multiplyScalar(0.55)), outward: a.outward, kind: 'input', seed: i * 0.7 }));
    if (!mobile) data.hiddenAnchors.forEach((a, i) =>
      list.push({ text: HIDDEN_WORDS[i], base: a.pos.clone(), outward: new THREE.Vector3(0, 0.4, 0.4), kind: 'hidden', seed: i * 1.3 }));
    data.outputAnchors.forEach((a, i) =>
      list.push({ text: OUTPUT_WORDS[i], base: a.pos.clone().add(a.outward.clone().multiplyScalar(0.6)), outward: a.outward, kind: 'output', seed: i * 0.9 }));
    return list;
  }, [data, mobile]);

  const wordTex = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    words.forEach((w) => {
      const col = w.kind === 'output' ? INK.amber : INK.tealBright;
      map.set(w.text, getWordTexture(w.text, col, w.kind === 'hidden' ? 44 : 84));
    });
    return map;
  }, [words]);

  useEffect(() => () => {
    wordTex.forEach((t) => t.dispose());
    spriteMats.current.forEach((m) => m?.dispose());
  }, [wordTex]);

  // wave envelope: 3 pulses of activity during the forward pass
  const waveEnv = (t: number) => {
    let e = 0;
    for (let k = 0; k < 3; k++) {
      const c = TIMELINE.wavesStart + k * 0.62 + 0.32;
      const lt = (t - c) / 0.85;
      if (lt > 0 && lt < 1) e += Math.sin(lt * Math.PI);
    }
    return Math.min(1, e);
  };

  useFrame((state, delta) => {
    const t = sceneTime(state.clock.elapsedTime, delta);
    const s = introStage(t);
    const pr = state.gl.getPixelRatio();

    // slow yaw so the 3D depth reads (±~12deg), settles as network fades
    group.current.rotation.y = Math.sin(t * 0.33) * 0.21 * s.appear * (1 - s.morph);
    group.current.rotation.x = 0.06 + Math.sin(t * 0.21) * 0.05;

    const u = materials;
    u.neuron.uniforms.uTime.value = t;
    u.neuron.uniforms.uPR.value = pr;
    u.neuron.uniforms.uAppear.value = s.appear;
    u.neuron.uniforms.uFadeNet.value = 1 - easeIO((t - TIMELINE.nameEnd + 0.3) / 0.7);
    u.edge.uniforms.uReveal.value = s.appear;
    u.edge.uniforms.uFadeNet.value = 1 - easeIO((t - TIMELINE.nameEnd + 0.3) / 0.7);
    u.pulse.uniforms.uTime.value = t;
    u.pulse.uniforms.uPR.value = pr;
    u.pulse.uniforms.uEnv.value = waveEnv(t);
    u.pulse.uniforms.uFadeNet.value = 1 - easeIO((t - TIMELINE.nameEnd + 0.3) / 0.7);

    // ── word sprites ──
    const morphOut = easeIO((t - TIMELINE.nameEnd) / 0.5);
    words.forEach((w, i) => {
      const spr = spriteRefs.current[i];
      const mat = spriteMats.current[i];
      if (!spr || !mat) return;
      let opacity = 0;
      let scale = 0.001;
      const p = spr.position;
      const target = w.base.clone().add(w.outward.clone().multiplyScalar(0.55));

      if (w.kind === 'input') {
        // appear staggered 2.0 -> 3.2, then get sucked into the network
        const stag = w.seed * 0.35;
        const ap = easeIO(clamp01((t - (TIMELINE.wordsEnd - 1.2 + stag)) / 0.9));
        const suck = easeIO(clamp01((t - (TIMELINE.wavesStart + w.seed * 0.15)) / 0.55));
        opacity = ap * (1 - suck) * 0.8 * (1 - morphOut);
        scale = (0.55 + 0.45 * ap) * (1 - suck * 0.85);
        p.copy(target).lerp(w.base, suck);
      } else if (w.kind === 'hidden') {
        // faint flicker only while waves run — never on mobile
        const flick = Math.sin(t * 6.5 + w.seed * 20) > 0.55 ? 1 : 0.15;
        const win = t > TIMELINE.wavesStart && t < TIMELINE.wavesEnd ? 1 : 0;
        opacity = 0.3 * flick * win * (1 - morphOut);
        scale = 0.5;
        p.copy(w.base);
      } else {
        // output words appear after the last wave, dissolve into the morph
        const stag = w.seed * 0.3;
        const ap = easeIO(clamp01((t - (TIMELINE.wavesEnd - 0.55 + stag)) / 0.7));
        const out = easeIO(clamp01((t - (TIMELINE.nameEnd - 0.35)) / 0.45));
        opacity = ap * (1 - out) * 0.75 * (1 - morphOut);
        scale = 0.6 + 0.4 * ap;
        p.copy(target).lerp(w.base, out * 0.4);
      }
      mat.opacity = opacity;
      spr.scale.set(scale * 1.5, scale * 0.42, 1);
      spr.visible = opacity > 0.01;
    });
  });

  return (
    <group ref={group}>
      <points geometry={nodeGeo} material={materials.neuron} frustumCulled={false} />
      <lineSegments geometry={edgeGeo} material={materials.edge} frustumCulled={false} />
      <points geometry={pulseGeo} material={materials.pulse} frustumCulled={false} />
      {words.map((w, i) => (
        <sprite
          key={`${w.kind}-${w.text}-${i}`}
          ref={(el) => { spriteRefs.current[i] = el; }}
          position={w.base.toArray()}
        >
          <spriteMaterial
            ref={(el) => { spriteMats.current[i] = el; }}
            map={wordTex.get(w.text)}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}
