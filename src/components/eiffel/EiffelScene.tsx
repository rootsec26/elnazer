import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Environment,
  Html,
} from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import { EiffelTower } from "./EiffelTower";
import SpaceBackground from "./SpaceBackground";
import HoloDock from "./HoloDock";
import { towerParts, PART_ANCHORS } from "./towerParts";
import { TOWER } from "./eiffelProfile";
import { useTowerStore, getPartBounds, getStructurePartBounds } from "./towerStore";

/* ── tunable constants ─────────────────────────────────────────── */
const OVERVIEW_FOV = 40;

/* overview framing: usable screen rect (px) the tower must fill */
const TOP_PADDING = 12;            // px above the tower on desktop
const MOBILE_TOP_PADDING = 232;    // fallback: mobile caption block + gap
const CHIPS_ROW_HEIGHT = 84;       // fallback: chip height + bottom safe padding
const BOTTOM_RESERVED = CHIPS_ROW_HEIGHT + 12;
const TOWER_FILL = 0.98;           // tower height = 98% of usable height
const OVERVIEW_SCREEN_X = 0.5;     // centered between teacher and text block
const OVERVIEW_PHI = 1.62;         // slightly low camera angle (~93°)
const OVERVIEW_THETA = 0.1;        // near-frontal azimuth keeps the silhouette narrow
const OVERVIEW_MIN_DISTANCE = 12;
const OVERVIEW_MAX_DISTANCE = 280;
const OVERVIEW_FAR = 600;
const OVERVIEW_POS = new THREE.Vector3(34, 15, 48); // approx, rig snaps exact pose on mount

const FLY_DURATION = 1.4;          // s, overview → part / part → overview
const FLY_PART_TO_PART = 1.1;      // s, switching directly between parts
const FLY_REDUCED = 0.2;           // s, prefers-reduced-motion

const FOCUS_FILL = 0.85;           // part fills ~85% of usable view
const FOCUS_PADDING = 1.15;
const MIN_FOCUS_DISTANCE = 4;

const DESKTOP_MIN_WIDTH = 1024;
const DESKTOP_EFFECTIVE_WIDTH = 0.6;  // right ~40% reserved for the future panel
const DESKTOP_PART_SCREEN_X = 0.35;   // part center, fraction from left (RTL)
const MOBILE_PART_SCREEN_Y = 0.27;    // part center, fraction from top

const FOCUS_AZIMUTH_RANGE = THREE.MathUtils.degToRad(35);
const FOCUS_POLAR_RANGE = THREE.MathUtils.degToRad(12);
const AUTO_ROTATE_RESUME_MS = 1000;

const PART_POLAR: Record<string, number> = {
  upperShaft: THREE.MathUtils.degToRad(100), // lower viewpoint, looking up
  antenna: THREE.MathUtils.degToRad(80),
  default: THREE.MathUtils.degToRad(82),
};
/* ──────────────────────────────────────────────────────────────── */

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function shortestArc(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function reducedMotion(): boolean {
  return typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

interface CameraGoal {
  /** world point the camera orbits (part center, or overview target) */
  target: THREE.Vector3;
  /** spherical offset of camera around target */
  radius: number;
  phi: number; // polar from +Y
  theta: number; // azimuth
  /** view-offset pan in pixels (x,y); w/h always = canvas size */
  offsetX: number;
  offsetY: number;
  /** focus-mode limits (only used when arriving at a part) */
  focus?: {
    minDistance: number;
    maxDistance: number;
    minAzimuth: number;
    maxAzimuth: number;
    minPolar: number;
    maxPolar: number;
  };
}

function computePartGoal(
  partId: string,
  camera: THREE.PerspectiveCamera,
  size: { width: number; height: number }
): CameraGoal {
  const box = getPartBounds(partId);
  const center = new THREE.Vector3(0, 10, 0);
  const half = new THREE.Vector3(3, 15, 3);
  if (box && !box.isEmpty()) {
    box.getCenter(center);
    const s = box.getSize(new THREE.Vector3());
    half.set(s.x / 2, s.y / 2, s.z / 2);
  }

  const isDesktop = size.width >= DESKTOP_MIN_WIDTH;
  const isRtl = document.documentElement.dir === "rtl";
  const effWidth = isDesktop ? size.width * DESKTOP_EFFECTIVE_WIDTH : size.width;
  const aspect = effWidth / size.height;

  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  const needV = (half.y / (Math.tan(vFov / 2) * FOCUS_FILL)) * FOCUS_PADDING;
  const needH =
    (Math.max(half.x, half.z) / (Math.tan(hFov / 2) * FOCUS_FILL)) * FOCUS_PADDING;
  const radius = Math.max(needV, needH, MIN_FOCUS_DISTANCE);

  // keep the camera's current azimuth around the part (no jump to the other side)
  const camOff = new THREE.Vector3().subVectors(camera.position, center);
  const sph = new THREE.Spherical().setFromVector3(camOff);
  const phiGoal = PART_POLAR[partId] ?? PART_POLAR.default;

  // view-offset: place the part in the panel-free area of the screen
  let offsetX = 0;
  let offsetY = 0;
  if (isDesktop) {
    // part at ~35% from left (RTL) / mirrored for LTR
    const screenX = isRtl ? DESKTOP_PART_SCREEN_X : 1 - DESKTOP_PART_SCREEN_X;
    offsetX = (0.5 - screenX) * size.width;
  } else {
    offsetY = (0.5 - MOBILE_PART_SCREEN_Y) * size.height;
  }

  const theta = sph.theta;
  return {
    target: center,
    radius,
    phi: phiGoal,
    theta,
    offsetX,
    offsetY,
    focus: {
      minDistance: radius * 0.55,
      maxDistance: radius * 1.8,
      minAzimuth: theta - FOCUS_AZIMUTH_RANGE,
      maxAzimuth: theta + FOCUS_AZIMUTH_RANGE,
      minPolar: Math.max(0.05, phiGoal - FOCUS_POLAR_RANGE),
      maxPolar: Math.min(Math.PI - 0.05, phiGoal + FOCUS_POLAR_RANGE),
    },
  };
}

/** World-space bounds of the WHOLE tower structure (no proxies/decor). */
function getTowerBounds(): THREE.Box3 {
  const box = new THREE.Box3();
  let any = false;
  for (const part of towerParts) {
    const b = getStructurePartBounds(part.id);
    if (b) {
      box.union(b);
      any = true;
    }
  }
  if (!any) box.set(new THREE.Vector3(-7, 0, -7), new THREE.Vector3(7, TOWER.tip, 7));
  return box;
}

const TOWER_BOTTOM = new THREE.Vector3(0, 0, 0);
const TOWER_TOP = new THREE.Vector3(0, TOWER.tip, 0);

function poseOverviewProbe(
  probe: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  radius: number,
  size: { width: number; height: number },
  offsetX = 0,
  offsetY = 0
) {
  probe.position
    .setFromSpherical(new THREE.Spherical(radius, OVERVIEW_PHI, OVERVIEW_THETA))
    .add(target);
  probe.lookAt(target);
  probe.updateMatrixWorld();
  probe.setViewOffset(size.width, size.height, offsetX, offsetY, size.width, size.height);
  probe.updateMatrixWorld();
}

function projectProbePoint(
  probe: THREE.PerspectiveCamera,
  point: THREE.Vector3,
  size: { width: number; height: number }
) {
  const p = point.clone().project(probe);
  return {
    x: ((p.x + 1) / 2) * size.width,
    y: ((1 - p.y) / 2) * size.height,
  };
}

function towerProjectedSpan(
  probe: THREE.PerspectiveCamera,
  size: { width: number; height: number }
) {
  const bottom = projectProbePoint(probe, TOWER_BOTTOM, size);
  const top = projectProbePoint(probe, TOWER_TOP, size);
  return {
    bottom,
    top,
    heightPx: bottom.y - top.y,
    centerX: (bottom.x + top.x) / 2,
    midY: (bottom.y + top.y) / 2,
  };
}

function logOverviewFit(
  probe: THREE.PerspectiveCamera,
  box: THREE.Box3,
  size: { width: number; height: number },
  usableH: number,
  topPad: number,
  bottomReserved: number,
  radius: number,
  offsetX: number,
  offsetY: number,
  span: ReturnType<typeof towerProjectedSpan>
) {
  if (!import.meta.env.DEV) return;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const corner = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    corner.set(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z
    );
    const p = projectProbePoint(probe, corner, size);
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  console.warn("[EiffelScene] overview fit", {
    sectionHeightPx: size.height,
    sectionWidthPx: size.width,
    usableHeightPx: usableH,
    topPad,
    bottomReserved,
    towerFillPx: span.heightPx,
    sectionFill: span.heightPx / size.height,
    usableFill: span.heightPx / usableH,
    cameraDistance: radius,
    fov: probe.fov,
    phi: OVERVIEW_PHI,
    theta: OVERVIEW_THETA,
    viewOffset: { x: offsetX, y: offsetY },
    projectedTopY: span.top.y,
    projectedBottomY: span.bottom.y,
    structureBox: {
      min: box.min.toArray(),
      max: box.max.toArray(),
      size: box.getSize(new THREE.Vector3()).toArray(),
    },
    structureScreenBounds: {
      widthPx: maxX - minX,
      heightPx: maxY - minY,
      left: minX,
      right: maxX,
    },
  });
}

interface OverviewLayout {
  desiredX: number;
  topPad: number;
  bottomReserved: number;
}

/** Measure the real DOM overlays so the tower fits between teacher/text/chips. */
function measureOverviewLayout(size: { width: number; height: number }): OverviewLayout {
  const isDesktop = size.width >= DESKTOP_MIN_WIDTH;
  const fallback: OverviewLayout = {
    desiredX: OVERVIEW_SCREEN_X * size.width,
    topPad: isDesktop ? TOP_PADDING : MOBILE_TOP_PADDING,
    bottomReserved: BOTTOM_RESERVED,
  };
  if (typeof document === "undefined") return fallback;

  const section = document.querySelector<HTMLElement>("[data-eiffel-section]");
  const canvas = section?.querySelector("canvas");
  if (!section || !canvas) return fallback;

  const canvasRect = canvas.getBoundingClientRect();
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return fallback;
  const sx = size.width / canvasRect.width;
  const sy = size.height / canvasRect.height;
  const toX = (clientX: number) => (clientX - canvasRect.left) * sx;
  const toY = (clientY: number) => (clientY - canvasRect.top) * sy;

  const caption = section.querySelector<HTMLElement>("[data-eiffel-caption]");
  const teacher = section.querySelector<HTMLElement>("[data-eiffel-teacher]");
  const chips = section.querySelector<HTMLElement>("[data-eiffel-chips]");
  const chip = chips?.querySelector<HTMLElement>("button");

  const layout = { ...fallback };

  if (!isDesktop && caption) {
    const captionBottom = toY(caption.getBoundingClientRect().bottom);
    if (captionBottom > 0) layout.topPad = captionBottom + 12;
  }

  if (chip) {
    const chipTop = toY(chip.getBoundingClientRect().top);
    const reserved = size.height - chipTop + 12;
    if (reserved > 24 && reserved < size.height * 0.5) layout.bottomReserved = reserved;
  }

  if (isDesktop && document.documentElement.dir === "rtl" && teacher && caption) {
    const teacherRect = teacher.getBoundingClientRect();
    const captionRect = caption.getBoundingClientRect();
    if (teacherRect.width > 0 && captionRect.width > 0) {
      const left = toX(teacherRect.right) + 10;
      const right = toX(captionRect.left) - 10;
      if (right > left + 80) layout.desiredX = (left + right) / 2;
    }
  }

  return layout;
}

/**
 * Overview camera goal: binary-search the camera distance until the real
 * tower axis (y=0 → antenna tip) projects to TOWER_FILL of the usable height,
 * then use the view offset to center that span inside the usable rect.
 */
function computeOverviewGoal(
  camera: THREE.PerspectiveCamera,
  size: { width: number; height: number }
): CameraGoal {
  const box = getTowerBounds();
  const target = box.getCenter(new THREE.Vector3());
  target.y = TOWER.tip / 2;

  const layout = measureOverviewLayout(size);
  const { topPad, bottomReserved, desiredX } = layout;
  const usableH = Math.max(160, size.height - topPad - bottomReserved);
  const targetPx = TOWER_FILL * usableH;

  const probe = new THREE.PerspectiveCamera(
    camera.fov,
    size.width / size.height,
    camera.near,
    camera.far
  );

  const heightAt = (radius: number) => {
    poseOverviewProbe(probe, target, radius, size, 0, 0);
    return towerProjectedSpan(probe, size).heightPx;
  };

  let lo = OVERVIEW_MIN_DISTANCE;
  let hi = OVERVIEW_MAX_DISTANCE;
  const closestHeight = heightAt(lo);
  const farthestHeight = heightAt(hi);
  let radius = lo;

  if (targetPx >= closestHeight) {
    radius = lo;
  } else if (targetPx <= farthestHeight) {
    radius = hi;
  } else {
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (heightAt(mid) > targetPx) lo = mid;
      else hi = mid;
    }
    radius = (lo + hi) / 2;
  }

  poseOverviewProbe(probe, target, radius, size, 0, 0);
  const span = towerProjectedSpan(probe, size);

  const desiredMidY = size.height / 2 + (topPad - bottomReserved) / 2;
  const offsetX = span.centerX - desiredX;
  const offsetY = span.midY - desiredMidY;

  poseOverviewProbe(probe, target, radius, size, offsetX, offsetY);
  const finalSpan = towerProjectedSpan(probe, size);
  logOverviewFit(probe, box, size, usableH, topPad, bottomReserved, radius, offsetX, offsetY, finalSpan);

  return {
    target,
    radius,
    phi: OVERVIEW_PHI,
    theta: OVERVIEW_THETA,
    offsetX,
    offsetY,
  };
}

/**
 * Camera state machine: overview ⇄ flight ⇄ focus.
 * - Flight: time-based tween in spherical coords around the goal target,
 *   so the camera spirals in and never cuts through the tower.
 * - Focus: OrbitControls re-enabled with tight azimuth/polar limits, zoom off.
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as {
    target: THREE.Vector3;
    enabled: boolean;
    autoRotate: boolean;
    autoRotateSpeed: number;
    enableZoom: boolean;
    enablePan: boolean;
    enableDamping: boolean;
    dampingFactor: number;
    minDistance: number;
    maxDistance: number;
    minAzimuthAngle: number;
    maxAzimuthAngle: number;
    minPolarAngle: number;
    maxPolarAngle: number;
    update: () => void;
  } | null;

  const selectedPartId = useTowerStore((s) => s.selectedPartId);

  const modeRef = useRef<"overview" | "flight" | "focus">("overview");
  const flightRef = useRef<{
    t0: number;
    dur: number;
    /** start camera position (world) */
    p0: THREE.Vector3;
    /** start orbit target */
    t0v: THREE.Vector3;
    /** start view offset */
    o0: { x: number; y: number };
    /** goal */
    goal: CameraGoal;
    /** spherical of p0 around goal.target */
    sph0: THREE.Spherical;
    /** spherical delta for theta (shortest arc) */
    thetaDelta: number;
    /** true when arriving at a part (focus) vs returning (overview) */
    toPart: boolean;
  } | null>(null);

  const isDesktop = size.width >= DESKTOP_MIN_WIDTH;

  /** snapshot of the user's orbited overview pose (taken when leaving overview) */
  const overviewRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    goal: CameraGoal;
  } | null>(null);
  const initializedRef = useRef(false);

  /** current applied view offset (for tween start) */
  const offsetRef = useRef({ x: 0, y: 0 });
  const rotateAllowedAtRef = useRef(0);
  const modeRefForFrame = modeRef;

  const applyPose = (
    pos: THREE.Vector3,
    target: THREE.Vector3,
    ox: number,
    oy: number
  ) => {
    camera.position.copy(pos);
    if (controls) {
      controls.target.copy(target);
      controls.update();
    } else {
      camera.lookAt(target);
    }
    camera.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
    offsetRef.current = { x: ox, y: oy };
  };

  const goalToPose = (goal: CameraGoal, outPos = new THREE.Vector3()) => {
    outPos.setFromSpherical(
      new THREE.Spherical(goal.radius, goal.phi, goal.theta)
    );
    return outPos.add(goal.target);
  };

  /** re-frame for the current mode (resize / direction change) */
  const reframe = () => {
    if (!controls) return;
    if (modeRef.current === "focus" && selectedPartId) {
      const goal = computePartGoal(selectedPartId, camera, size);
      applyPose(goalToPose(goal), goal.target, goal.offsetX, goal.offsetY);
      applyFocusLimits(goal);
    } else if (modeRef.current === "flight" && selectedPartId) {
      startFlight(selectedPartId);
    } else if (modeRef.current === "overview") {
      const goal = computeOverviewGoal(camera, size);
      applyPose(goalToPose(goal), goal.target, goal.offsetX, goal.offsetY);
    }
  };

  // initial mount: snap to the computed overview pose (fills the section)
  useEffect(() => {
    if (!controls || initializedRef.current) return;
    initializedRef.current = true;
    reframe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  // recompute on resize / container height change
  useEffect(() => {
    reframe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);

  // re-frame if the document direction flips (language toggle) while idle
  useEffect(() => {
    const obs = new MutationObserver(() => {
      reframe();
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["dir"] });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, isDesktop]);

  const startFlight = (partId: string | null) => {
    if (!controls) return;
    const toPart = partId !== null;

    // snapshot the overview pose when leaving it (keeps user's orbited view)
    if (modeRef.current === "overview") {
      const target = controls.target.clone();
      const sph = new THREE.Spherical().setFromVector3(
        camera.position.clone().sub(target)
      );
      overviewRef.current = {
        pos: camera.position.clone(),
        target,
        goal: {
          target,
          radius: sph.radius,
          phi: sph.phi,
          theta: sph.theta,
          offsetX: offsetRef.current.x,
          offsetY: offsetRef.current.y,
        },
      };
    }

    let goal: CameraGoal;
    if (toPart && partId) {
      goal = computePartGoal(partId, camera, size);
    } else {
      goal = overviewRef.current?.goal ?? computeOverviewGoal(camera, size);
    }

    // spherical of CURRENT camera pos around the GOAL target
    const sph0 = new THREE.Spherical().setFromVector3(
      camera.position.clone().sub(goal.target)
    );

    let dur = FLY_DURATION;
    if (reducedMotion()) dur = FLY_REDUCED;
    else if (toPart && modeRef.current !== "overview") dur = FLY_PART_TO_PART;

    flightRef.current = {
      t0: performance.now() / 1000,
      dur,
      p0: camera.position.clone(),
      t0v: controls.target.clone(),
      o0: { ...offsetRef.current },
      goal,
      sph0,
      thetaDelta: toPart ? 0 : shortestArc(sph0.theta, goal.theta),
      toPart,
    };
    modeRef.current = "flight";
    controls.enabled = false;
    controls.autoRotate = false;
    rotateAllowedAtRef.current = 0;
  };

  // react to selection changes
  const prevSelected = useRef<string | null>(null);
  useEffect(() => {
    if (selectedPartId === prevSelected.current) return;
    prevSelected.current = selectedPartId;
    startFlight(selectedPartId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPartId]);

  const applyOverviewLimits = () => {
    if (!controls) return;
    controls.minDistance = OVERVIEW_MIN_DISTANCE;
    controls.maxDistance = OVERVIEW_MAX_DISTANCE;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = Math.PI * 0.1;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
  };

  const applyFocusLimits = (goal: CameraGoal) => {
    if (!controls || !goal.focus) return;
    controls.minDistance = goal.focus.minDistance;
    controls.maxDistance = goal.focus.maxDistance;
    controls.minAzimuthAngle = goal.focus.minAzimuth;
    controls.maxAzimuthAngle = goal.focus.maxAzimuth;
    controls.minPolarAngle = goal.focus.minPolar;
    controls.maxPolarAngle = goal.focus.maxPolar;
    controls.enableZoom = false; // wheel falls through → page scrolls
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
  };

  useFrame(() => {
    if (!controls) return;
    const flight = flightRef.current;

    if (flight) {
      const now = performance.now() / 1000;
      const t = Math.min(1, (now - flight.t0) / flight.dur);
      const e = easeInOutCubic(t);
      const goal = flight.goal;

      // position: spherical around the FIXED goal target — spirals in safely
      const r = THREE.MathUtils.lerp(flight.sph0.radius, goal.radius, e);
      const phi = THREE.MathUtils.lerp(flight.sph0.phi, goal.phi, e);
      const theta = flight.sph0.theta + flight.thetaDelta * e;
      const pos = new THREE.Vector3().setFromSpherical(
        new THREE.Spherical(r, phi, theta)
      );
      pos.add(goal.target);
      camera.position.copy(pos);

      // orbit target + view offset lerp
      controls.target.lerpVectors(flight.t0v, goal.target, e);
      const ox = THREE.MathUtils.lerp(flight.o0.x, goal.offsetX, e);
      const oy = THREE.MathUtils.lerp(flight.o0.y, goal.offsetY, e);
      camera.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
      offsetRef.current = { x: ox, y: oy };
      controls.update();

      if (t >= 1) {
        flightRef.current = null;
        if (flight.toPart) {
          modeRef.current = "focus";
          controls.enabled = true;
          applyFocusLimits(goal);
          // snap exactly onto goal
          applyPose(goalToPose(goal), goal.target, goal.offsetX, goal.offsetY);
        } else {
          modeRef.current = "overview";
          controls.enabled = true;
          applyOverviewLimits();
          applyPose(goalToPose(goal), goal.target, goal.offsetX, goal.offsetY);
          rotateAllowedAtRef.current = performance.now();
        }
      }
    }

    // auto-rotate: only in overview, not while hovering, ~1s after returning
    const hovered = useTowerStore.getState().hoveredPartId;
    const canRotate =
      modeRefForFrame.current === "overview" &&
      !hovered &&
      performance.now() - rotateAllowedAtRef.current > AUTO_ROTATE_RESUME_MS;
    controls.autoRotate = canRotate;
  });

  // init rotate permission
  useEffect(() => {
    rotateAllowedAtRef.current = performance.now();
  }, []);

  return null;
}

/** Floating glass label near the hovered part (hidden in focus mode). */
function HoverLabel() {
  const hoveredPartId = useTowerStore((s) => s.hoveredPartId);
  const selectedPartId = useTowerStore((s) => s.selectedPartId);
  const part = towerParts.find((p) => p.id === hoveredPartId);
  if (!part || selectedPartId) return null;
  const pos = PART_ANCHORS[part.id] ?? [0, 10, 0];
  return (
    <Html position={pos} center zIndexRange={[40, 0]} style={{ pointerEvents: "none" }}>
      <div
        className="rounded-full border px-4 py-1.5 text-center whitespace-nowrap backdrop-blur-md"
        style={{
          borderColor: `${part.accent}88`,
          background: "rgba(8,14,30,0.72)",
          boxShadow: `0 0 18px ${part.accent}33`,
        }}
      >
        <span className="text-sm font-bold text-white">{part.title.ar}</span>
        <span className="mx-2 text-white/30">·</span>
        <span className="text-xs font-semibold" style={{ color: part.accent }}>
          {part.title.en}
        </span>
      </div>
    </Html>
  );
}

/**
 * Night scene around the procedural tower.
 * The canvas is transparent — the CSS night-gradient behind it shows through.
 */
export default function EiffelScene() {
  const select = useTowerStore((s) => s.select);

  // Clear body cursor if the scene unmounts mid-hover.
  useEffect(() => () => {
    document.body.style.cursor = "auto";
  }, []);

  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [OVERVIEW_POS.x, OVERVIEW_POS.y, OVERVIEW_POS.z], fov: OVERVIEW_FOV, near: 0.5, far: OVERVIEW_FAR }}
      gl={{
        antialias: true,
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.1,
      }}
      style={{ background: "transparent" }}
      onPointerMissed={() => select(null)}
    >
      {/* ── lighting (no shadows — nothing receives them in space) ── */}
      <ambientLight intensity={0.22} color="#93aede" />
      <hemisphereLight args={["#2a3f6e", "#070a12", 0.7]} />
      {/* warm key light — direction matches the procedural sun sprite */}
      <directionalLight
        position={[30, 38, -90]}
        intensity={2.3}
        color="#fff1d6"
      />
      {/* cool blue fill */}
      <directionalLight
        position={[-18, 14, -18]}
        intensity={0.9}
        color="#4a6cff"
      />
      {/* soft front key so the iron face toward the camera reads solid */}
      <directionalLight
        position={[24, 20, 70]}
        intensity={0.85}
        color="#ffe7c4"
      />
      {/* rim lights: cool blue behind-left, warm gold behind-right */}
      <directionalLight
        position={[-26, 22, -30]}
        intensity={2.3}
        color="#5f8dff"
      />
      <directionalLight
        position={[26, 26, -28]}
        intensity={2.1}
        color="#e8b98a"
      />
      <pointLight position={[0, 30, 0]} intensity={14} distance={20} color="#ff9d4d" />

      {/* ── environment (reflections only, no background) ── */}
      <Suspense fallback={null}>
        <Environment preset="night" background={false} environmentIntensity={0.55} />
      </Suspense>

      {/* ── procedural space + hologram dock + tower ── */}
      <SpaceBackground />
      <HoloDock />
      <EiffelTower />
      <HoverLabel />

      {/* ── camera rig + controls ── */}
      <CameraRig />
      <OrbitControls
        makeDefault
        target={[0, 16.6, 0]}
        autoRotate={false}
        autoRotateSpeed={0.7}
        enableDamping
        dampingFactor={0.06}
        enablePan={false}
        minDistance={OVERVIEW_MIN_DISTANCE}
        maxDistance={OVERVIEW_MAX_DISTANCE}
        minPolarAngle={Math.PI * 0.1}
        maxPolarAngle={Math.PI * 0.56}
      />

      {/* ── post: subtle bloom so golden lights glow ── */}
      <EffectComposer multisampling={0}>
        <Bloom
          intensity={0.5}
          luminanceThreshold={0.85}
          luminanceSmoothing={0.25}
          mipmapBlur
          radius={0.72}
        />
      </EffectComposer>
    </Canvas>
  );
}
