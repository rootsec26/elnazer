import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTowerStore } from "./towerStore";

/**
 * Fully procedural deep-space environment. Everything lives inside a group
 * that follows the camera POSITION each frame, so the sky never changes
 * apparent size while zooming/flying. The group counter-rotates at ~12% of
 * the camera azimuth so sky features keep their screen corners.
 */

const LOW_POWER =
  typeof window !== "undefined" &&
  (window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4);
const REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const SKY_RADIUS = 195;
const STARS_RADIUS = 150;

/* shared shader clock — every animated material registers its uTime here */
const skyTimeUniforms: Array<{ value: number }> = [];
function registerTime(u: { value: number }) {
  if (!skyTimeUniforms.includes(u)) skyTimeUniforms.push(u);
}
/* camera-right direction in sky-group space — dims nebula at screen edges */
const skySideUniforms: Array<{ value: THREE.Vector3 }> = [];
function registerSide(u: { value: THREE.Vector3 }) {
  if (!skySideUniforms.includes(u)) skySideUniforms.push(u);
}

/* palette (mostly black; deep blue + teal nebula, warm milky way) */
const COL_BASE = new THREE.Color("#000104");

/* ── shared GLSL helpers ── */
const NOISE_GLSL = /* glsl */ `
  float hash(vec3 p){ p = fract(p*0.3183099 + vec3(0.1,0.2,0.3)); p *= 17.0;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                   mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                   mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float v=0.0; float a=0.5;
    for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.03 + vec3(11.3); a *= 0.5; }
    return v; }
`;

/* ── 1. sky dome: near-black base, sparse wispy nebula, milky way band ── */
function SkyDome() {
  const material = useMemo(() => {
    const uTime = { value: 0 };
    registerTime(uTime);
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime,
        uBase: { value: COL_BASE },
        uSide: { value: new THREE.Vector3(1, 0, 0) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        uniform float uTime;
        uniform vec3 uBase;
        uniform vec3 uSide;
        ${NOISE_GLSL}
        void main(){
          vec3 d = normalize(vDir);
          float t = uTime * 0.004;

          /* ── nebula: confined to 2 regions, wispy high-freq structure ── */
          vec3 dirA = normalize(vec3(-0.55, 0.45, -0.55));  // upper-left region
          vec3 dirB = normalize(vec3( 0.50,-0.30, -0.75));  // lower-right region
          float region = max(
            smoothstep(0.5, 0.85, dot(d, dirA)),
            smoothstep(0.55, 0.9, dot(d, dirB))
          );

          vec3 q = vec3(
            fbm(d*3.0 + vec3(t)),
            fbm(d*3.0 + vec3(5.2,-t,1.3)),
            fbm(d*3.0 + vec3(-3.1,t,2.7))
          );
          float wisps  = fbm(d*7.0 + q*1.7 + vec3(t*0.5));   // thin filaments
          float ridge  = 1.0 - abs(2.0*fbm(d*12.0 - q*0.8) - 1.0);
          float n = wisps*0.5 + ridge*0.5;
          // tight coverage → big black gaps (~20-25% of sky)
          float cover = smoothstep(0.68, 0.9, n) * region;

          // deep blue → violet (matches guide glow), teal only a faint accent
          vec3 neb = mix(vec3(0.008,0.018,0.06), vec3(0.045,0.035,0.15), smoothstep(0.3,0.85,n));
          neb = mix(neb, vec3(0.16,0.06,0.30), smoothstep(0.78,0.96,n) * 0.55);
          neb = mix(neb, vec3(0.02,0.13,0.15), smoothstep(0.82,0.97,fbm(d*11.0+q)) * 0.15);
          // keep both screen edges darker (text block + guide photo)
          float sideDim = 1.0 - 0.6 * smoothstep(0.1, 0.55, abs(dot(d, uSide)));

          /* ── milky way: thin tilted band, brighter than nebula ── */
          vec3 bn = normalize(vec3(0.60, 0.32, 0.52));
          float bandDist = abs(dot(d, bn));
          float band = exp(-bandDist*bandDist / 0.045);          // thin band
          float core = exp(-bandDist*bandDist / 0.012);          // bright core line
          float dustLane = fbm(d*6.5 + vec3(2.0));               // dark lanes
          float micro = smoothstep(0.80, 0.985, fbm(d*30.0));    // dense tiny stars
          vec3 bandCol = mix(vec3(0.95,0.85,0.62), vec3(0.55,0.66,0.88), smoothstep(0.02,0.30,bandDist));
          float bandLum = (0.22 + micro*0.85 + core*0.9) * (1.0 - smoothstep(0.35,0.8,dustLane)*0.8);

          vec3 col = uBase;
          col += neb * cover * 0.3 * sideDim;   // ~1/3 previous brightness
          col += bandCol * band * bandLum;

          // dither to avoid banding in the dark gradients
          col += (hash(d*913.7 + vec3(t)) - 0.5) * 0.006;

          gl_FragColor = vec4(col, 1.0);
        }`,
    });
  }, []);
  registerSide(material.uniforms.uSide);
  return (
    <mesh material={material} frustumCulled={false} renderOrder={-100} raycast={() => null}>
      <sphereGeometry args={[SKY_RADIUS, 48, 32]} />
    </mesh>
  );
}

/* ── 2. star field: 3 tiers, one draw call, shader twinkle + spikes ── */
function StarField() {
  const { geometry, material } = useMemo(() => {
    const TINY = LOW_POWER ? 3000 : 6000;
    const SMALL = LOW_POWER ? 750 : 1500;
    const BRIGHT = LOW_POWER ? 100 : 200;
    const COUNT = TINY + SMALL + BRIGHT;

    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    const size = new Float32Array(COUNT);   // css px
    const lum = new Float32Array(COUNT);
    const phase = new Float32Array(COUNT);
    const speed = new Float32Array(COUNT);
    const spike = new Float32Array(COUNT);

    const palette = [
      new THREE.Color("#ffffff"),
      new THREE.Color("#d7e6ff"), // pale blue
      new THREE.Color("#ffedc9"), // pale yellow
      new THREE.Color("#ff9d6b"), // rare orange/red
    ];
    const weights = [0.66, 0.2, 0.1, 0.04];

    const v = new THREE.Vector3();
    const put = (i: number, px: number, l: number, sp: number) => {
      const radius = STARS_RADIUS - (i % 3) * 14 + Math.random() * 6;
      v.randomDirection().multiplyScalar(radius);
      if (v.y < -60) v.y = -v.y * 0.6;
      pos.set([v.x, v.y, v.z], i * 3);

      let r = Math.random();
      let pi = 0;
      while (pi < weights.length - 1 && r > weights[pi]) { r -= weights[pi]; pi++; }
      const c = palette[pi];
      col.set([c.r, c.g, c.b], i * 3);

      size[i] = px;
      lum[i] = l;
      phase[i] = Math.random() * Math.PI * 2;
      speed[i] = 0.5 + Math.random() * 1.8;
      spike[i] = sp;
    };

    let i = 0;
    // power-law brightness: most stars dim, a few bright
    for (; i < TINY; i++) put(i, 1 + Math.random(), 0.25 + Math.pow(Math.random(), 3) * 0.75, 0);
    for (; i < TINY + SMALL; i++) put(i, 2 + Math.random(), 0.4 + Math.pow(Math.random(), 2.4) * 0.6, 0);
    for (; i < COUNT; i++) put(i, 3 + Math.random() * 2, 0.75 + Math.random() * 0.25, 0);
    // ~15 brightest stars get subtle diffraction spikes
    const spikeCount = Math.min(15, BRIGHT);
    for (let s = 0; s < spikeCount; s++) {
      const idx = TINY + SMALL + Math.floor(Math.random() * BRIGHT);
      spike[idx] = 1;
      size[idx] = 4 + Math.random();
      lum[idx] = 1;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    geo.setAttribute("aLum", new THREE.BufferAttribute(lum, 1));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
    geo.setAttribute("aSpike", new THREE.BufferAttribute(spike, 1));

    const uTime = { value: 0 };
    registerTime(uTime);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
      uniforms: {
        uTime,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize, aLum, aPhase, aSpeed, aSpike;
        uniform float uTime, uPixelRatio;
        varying vec3 vColor;
        varying float vLum, vTw, vSpike;
        void main(){
          vColor = aColor;
          vLum = aLum;
          vSpike = aSpike;
          // subtle twinkle, ~15% amplitude
          vTw = 1.0 + 0.15 * sin(uTime * aSpeed + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vLum, vTw, vSpike;
        void main(){
          vec2 pc = gl_PointCoord - 0.5;
          float d = length(pc) * 2.0;
          float core = smoothstep(0.55, 0.0, d);          // crisp point, tiny soft falloff
          float a = core;
          float glow = 0.0;
          if (vSpike > 0.5) {
            vec2 q = abs(pc) * 2.0;
            float sx = exp(-q.y * 26.0) * smoothstep(1.0, 0.15, q.x);
            float sy = exp(-q.x * 26.0) * smoothstep(1.0, 0.15, q.y);
            glow = (sx + sy) * 0.45;
            a += glow;
          }
          gl_FragColor = vec4(vColor * vLum * vTw * (1.0 + glow), a * vTw);
        }`,
    });
    return { geometry: geo, material: mat };
  }, []);

  return (
    <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-90} raycast={() => null} />
  );
}

/* ── 3. planet removed — no balls in the scene for now ── */

/* ── 4. shooting star: thinner, rarer ── */
function ShootingStar() {
  const meshRef = useRef<THREE.Mesh>(null!);
  const state = useRef({
    next: 5 + Math.random() * 5,
    t: -1,
    dur: 0.8,
    dir: new THREE.Vector3(),
    pos: new THREE.Vector3(),
  });

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: { uProgress: { value: -1 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uProgress;
          void main(){
            if (uProgress < 0.0 || uProgress > 1.0) discard;
            float head = pow(vUv.x, 3.0);
            float life = sin(3.14159 * min(uProgress * 1.15, 1.0));
            float a = head * life * 0.7;
            vec3 col = mix(vec3(0.8,0.88,1.0), vec3(1.0,0.98,0.92), vUv.x);
            gl_FragColor = vec4(col * a, a);
          }`,
      }),
    []
  );

  useFrame((_, delta) => {
    if (!meshRef.current || !material) return;
    if (!useTowerStore.getState().sceneInView) return;
    const s = state.current;
    if (s.t < 0) {
      s.next -= delta;
      if (s.next <= 0) {
        s.pos.set(
          (Math.random() - 0.5) * 180,
          40 + Math.random() * 50,
          -70 - Math.random() * 70
        );
        s.dir.set(
          (Math.random() - 0.5) * 1.4,
          -(0.3 + Math.random() * 0.4),
          (Math.random() - 0.4) * 0.7
        ).normalize();
        s.t = 0;
        s.dur = 0.8;
        meshRef.current.position.copy(s.pos);
        meshRef.current.quaternion.setFromUnitVectors(
          new THREE.Vector3(1, 0, 0),
          s.dir
        );
        meshRef.current.visible = true;
      }
    } else {
      s.t += delta / s.dur;
      const p = Math.min(s.t, 1);
      material.uniforms.uProgress.value = p;
      meshRef.current.position.copy(s.pos).addScaledVector(s.dir, p * 140);
      if (s.t >= 1) {
        s.t = -1;
        s.next = 8 + Math.random() * 7; // every 8–15 s
        material.uniforms.uProgress.value = -1;
        meshRef.current.visible = false;
      }
    }
  });

  return (
    <mesh ref={meshRef} material={material} frustumCulled={false} renderOrder={-60} raycast={() => null} visible={false}>
      <planeGeometry args={[4, 0.07, 1, 1]} />
    </mesh>
  );
}

/* ── 4. near-field space dust: ~300 soft motes drifting around the camera ── */
function Dust() {
  const { geometry, material } = useMemo(() => {
    const COUNT = LOW_POWER ? 120 : 300;
    const pos = new Float32Array(COUNT * 3);
    const seed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos.set([(Math.random() - 0.5) * 80, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 80], i * 3);
      seed[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vA;
        void main(){
          vec3 p = position;
          p.x += sin(uTime*0.10 + aSeed)*2.0;
          p.y += sin(uTime*0.07 + aSeed*1.7)*1.5;
          p.z += cos(uTime*0.08 + aSeed*0.6)*2.0;
          vA = 0.10 + 0.08*sin(uTime*0.5 + aSeed*3.0);
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          gl_PointSize = (1.2 + aSeed*0.04);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){
          float d = length(gl_PointCoord-0.5)*2.0;
          float a = smoothstep(1.0,0.2,d) * vA;
          gl_FragColor = vec4(vec3(0.55,0.7,0.9)*a, a);
        }`,
    });
    registerTime(mat.uniforms.uTime);
    return { geometry: geo, material: mat };
  }, []);

  return (
    <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-50} raycast={() => null} />
  );
}

/**
 * Root sky group: follows camera position, counter-drifts vs camera azimuth.
 */
export default function SpaceBackground() {
  const skyRef = useRef<THREE.Group>(null!);
  const rightWorld = useRef(new THREE.Vector3());
  const rightLocal = useRef(new THREE.Vector3());
  const tmpY = useRef(new THREE.Vector3());
  const tmpZ = useRef(new THREE.Vector3());
  const upAxis = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((state, delta) => {
    const g = skyRef.current;
    if (!g) return;
    const cam = state.camera;
    g.position.copy(cam.position);

    // camera azimuth around the tower (xz plane) — sky counter-drifts at 12%
    const az = Math.atan2(cam.position.x, cam.position.z);
    const targetRot = -az * 0.12 + state.clock.elapsedTime * 0.004;
    if (!REDUCED) {
      g.rotation.y += (targetRot - g.rotation.y) * Math.min(1, delta * 1.5);
    } else {
      g.rotation.y = targetRot;
    }

    // camera right vector in sky-group space → dims nebula at screen edges
    cam.matrixWorld.extractBasis(rightWorld.current, tmpY.current, tmpZ.current);
    rightLocal.current.copy(rightWorld.current).applyAxisAngle(upAxis.current, -g.rotation.y);
    rightLocal.current.y = 0;
    if (rightLocal.current.lengthSq() > 0.001) rightLocal.current.normalize();
    for (const u of skySideUniforms) u.value.copy(rightLocal.current);

    // shared shader clock (frozen under reduced motion / out of view)
    const active = useTowerStore.getState().sceneInView;
    const t = REDUCED || !active ? 0 : state.clock.elapsedTime;
    for (const u of skyTimeUniforms) u.value = t;
  });

  return (
    <group ref={skyRef} raycast={() => null}>
      <SkyDome />
      <StarField />
      {!LOW_POWER && !REDUCED && <ShootingStar />}
      {!REDUCED && <Dust />}
    </group>
  );
}
