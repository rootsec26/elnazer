/**
 * Lightweight drop-in replacement for the small subset of `framer-motion`
 * this app actually uses: `motion.*`, `AnimatePresence`, `useReducedMotion`
 * and `useInView`.
 *
 * Instead of a spring/gesture engine, animations are played through the Web
 * Animations API (compositor-friendly for transform/opacity) with CSS
 * transitions as the timing model. Variant propagation, staggerChildren,
 * whileHover/whileTap/whileInView and exit animations are supported.
 */
import {
  Children,
  createContext,
  forwardRef,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";

/* ── public types (compatible-ish with framer-motion for our usage) ── */
export type Transition = Record<string, any>;
export type Variants = Record<string, any>;
export type Target = Record<string, any>;
export type VariantLabels = string | string[];

/* ── variant propagation context ── */
interface StaggerSlot {
  count: number;
}
interface VariantCtx {
  /** label the parent is currently showing ("hidden"/"visible"/...) */
  currentLabel?: string;
  /** label the parent started from (its `initial`) */
  initialLabel?: string;
  /** label used for exit propagation */
  exitLabel?: string;
  /** resolved transition of the parent's current variant (for stagger) */
  transition?: Transition;
  /** fresh stagger slot — recreated whenever currentLabel changes */
  stagger?: { interval: number; base: number; slot: StaggerSlot } | null;
}
const VariantContext = createContext<VariantCtx>({});

/* ── presence (AnimatePresence) context ── */
interface PresenceCtx {
  isPresent: boolean;
  /** AnimatePresence initial={false} → skip enter animation on first mount */
  skipInitial: boolean;
  beginExit?: () => number;
  endExit?: (id: number) => void;
}
const PresenceContext = createContext<PresenceCtx>({
  isPresent: true,
  skipInitial: false,
});
/* ── helpers ── */

const TRANSITION_KEYS = new Set([
  "duration", "delay", "ease", "type", "stiffness", "damping", "mass",
  "velocity", "restDelta", "restSpeed", "repeat", "repeatType", "repeatDelay",
  "when", "delayChildren", "staggerChildren", "staggerDirection",
  "from", "to", "legacy", "layout", "onUpdate", "onComplete", "onAnimationStart",
]);

function isPlainObject(v: unknown): v is Record<string, any> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** strip the `transition` key out of a variant/target object */
function targetOf(obj: Record<string, any>) {
  const rest = { ...obj };
  delete rest.transition;
  return rest;
}

interface Resolved {
  target: Target;
  transition?: Transition;
  label?: string;
}

/** resolve an animate/initial/exit/while* prop (label or target object) */
function resolveProp(
  prop: unknown,
  variants: Variants | undefined,
  transProp: Transition | undefined
): Resolved | null {
  if (prop === undefined || prop === null || prop === false) return null;
  if (typeof prop === "string") {
    const v = variants?.[prop];
    if (isPlainObject(v)) {
      return { target: targetOf(v), transition: v.transition ?? transProp, label: prop };
    }
    return null;
  }
  if (isPlainObject(prop)) {
    return { target: targetOf(prop), transition: prop.transition ?? transProp };
  }
  return null;
}

function resolveLabelOnly(
  label: unknown,
  variants: Variants | undefined
): Resolved | null {
  if (typeof label !== "string") return null;
  const v = variants?.[label];
  if (!isPlainObject(v)) return null;
  return { target: targetOf(v), transition: v.transition, label };
}

/* ── style normalization ── */

const TRANSFORM_PROPS = new Set([
  "x", "y", "z", "translateX", "translateY", "translateZ",
  "scale", "scaleX", "scaleY", "scaleZ",
  "rotate", "rotateX", "rotateY", "rotateZ",
  "skew", "skewX", "skewY", "transform", "transformPerspective",
]);

const UNITLESS = new Set([
  "opacity", "strokeOpacity", "fillOpacity", "strokeWidth", "strokeDasharray",
  "strokeDashoffset", "zIndex", "order", "flex", "flexGrow", "flexShrink",
  "fontWeight", "lineHeight", "zoom", "scale", "scaleX", "scaleY",
]);

function len(v: any): string {
  if (v === undefined || v === null) return "0px";
  if (typeof v === "number") return `${v}px`;
  if (typeof v === "string") {
    if (v === "0") return "0px";
    return /^-?\d*\.?\d+$/.test(v) ? `${v}px` : v;
  }
  return "0px";
}

function deg(v: any): string {
  if (v === undefined || v === null) return "0deg";
  if (typeof v === "number") return `${v}deg`;
  if (typeof v === "string") {
    if (/^-?\d*\.?\d+$/.test(v)) return `${v}deg`;
    return v;
  }
  return "0deg";
}

function scl(v: any, fallback = 1): string {
  if (v === undefined || v === null) return String(fallback);
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return v;
  return String(fallback);
}

interface TransformParts {
  translate: [string, string, string];
  scale: [string, string, string];
  rotateZ: string;
  rotateX: string | null;
  rotateY: string | null;
  skew: string | null;
  raw?: string;
}

function transformParts(t: Target): TransformParts | null {
  let used = false;
  const p: TransformParts = {
    translate: ["0px", "0px", "0px"],
    scale: ["1", "1", "1"],
    rotateZ: "0deg",
    rotateX: null,
    rotateY: null,
    skew: null,
  };
  const has = (k: string) => t[k] !== undefined;
  if (has("x") || has("y") || has("z") || has("translateX") || has("translateY") || has("translateZ")) {
    used = true;
    p.translate = [
      len(has("translateX") ? t.translateX : t.x),
      len(has("translateY") ? t.translateY : t.y),
      len(has("translateZ") ? t.translateZ : t.z),
    ];
  }
  if (has("scale") || has("scaleX") || has("scaleY") || has("scaleZ")) {
    used = true;
    const s = t.scale;
    p.scale = [
      scl(has("scaleX") ? t.scaleX : s),
      scl(has("scaleY") ? t.scaleY : s),
      scl(has("scaleZ") ? t.scaleZ : s, 1),
    ];
  }
  if (has("rotate") || has("rotateZ")) {
    used = true;
    p.rotateZ = deg(has("rotate") ? t.rotate : t.rotateZ);
  }
  if (has("rotateX")) { used = true; p.rotateX = `x ${deg(t.rotateX)}`; }
  if (has("rotateY")) { used = true; p.rotateY = `y ${deg(t.rotateY)}`; }
  if (has("skew") || has("skewX") || has("skewY")) {
    used = true;
    const sx = has("skewX") ? t.skewX : has("skew") ? t.skew : 0;
    const sy = has("skewY") ? t.skewY : 0;
    p.skew = `skew(${deg(sx)}, ${deg(sy)})`;
  }
  if (has("transform")) {
    used = true;
    p.raw = String(t.transform);
  }
  if (has("transformPerspective")) {
    used = true;
    // fold into transform string only in transform-mode
  }
  return used ? p : null;
}

const needsTransformString = (t: Target) =>
  ["skew", "skewX", "skewY", "rotateX", "rotateY", "rotateZ", "transform", "transformPerspective", "translateZ", "scaleZ"]
    .some((k) => t[k] !== undefined);

/** Convert a motion target into concrete CSS property → value pairs. */
function toCssProps(target: Target): Record<string, string> {
  const out: Record<string, string> = {};
  const tp = transformParts(target);
  const transformMode = needsTransformString(target);

  if (tp) {
    if (transformMode || tp.raw !== undefined) {
      // full transform string
      let s = tp.raw ?? "";
      if (s === "") {
        const parts: string[] = [];
        if (target.x !== undefined || target.y !== undefined || target.z !== undefined ||
            target.translateX !== undefined || target.translateY !== undefined || target.translateZ !== undefined) {
          parts.push(`translate3d(${tp.translate[0]}, ${tp.translate[1]}, ${tp.translate[2]})`);
        }
        if (target.scale !== undefined || target.scaleX !== undefined || target.scaleY !== undefined || target.scaleZ !== undefined) {
          parts.push(`scale3d(${tp.scale[0]}, ${tp.scale[1]}, ${tp.scale[2]})`);
        }
        if (target.rotate !== undefined || target.rotateZ !== undefined) parts.push(`rotate(${tp.rotateZ})`);
        if (tp.rotateX) parts.push(`rotateX(${tp.rotateX.replace(/^x /, "")})`);
        if (tp.rotateY) parts.push(`rotateY(${tp.rotateY.replace(/^y /, "")})`);
        if (tp.skew) parts.push(tp.skew);
        if (target.transformPerspective !== undefined) parts.unshift(`perspective(${len(target.transformPerspective)})`);
        s = parts.join(" ");
      }
      out.transform = s || "none";
    } else {
      // individual transform properties (compositor friendly, independently animatable)
      const hasT = target.x !== undefined || target.y !== undefined || target.z !== undefined ||
        target.translateX !== undefined || target.translateY !== undefined || target.translateZ !== undefined;
      const hasS = target.scale !== undefined || target.scaleX !== undefined || target.scaleY !== undefined;
      const hasR = target.rotate !== undefined || target.rotateZ !== undefined;
      if (hasT) {
        // omit trailing zeros for brevity but keep valid syntax
        if (tp.translate[2] !== "0px") out.translate = `${tp.translate[0]} ${tp.translate[1]} ${tp.translate[2]}`;
        else out.translate = `${tp.translate[0]} ${tp.translate[1]}`;
      }
      if (hasS) {
        if (tp.scale[2] !== "1") out.scale = `${tp.scale[0]} ${tp.scale[1]} ${tp.scale[2]}`;
        else if (tp.scale[1] !== "1" || tp.scale[0] !== tp.scale[1]) out.scale = `${tp.scale[0]} ${tp.scale[1]}`;
        else out.scale = tp.scale[0];
      }
      if (hasR) out.rotate = tp.rotateZ;
    }
  }

  for (const [k, v] of Object.entries(target)) {
    if (TRANSFORM_PROPS.has(k)) continue;
    if (v === undefined) continue;
    const cssName = k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
    if (typeof v === "number") {
      out[cssName] = UNITLESS.has(k) ? String(v) : `${v}px`;
    } else if (typeof v === "string") {
      out[cssName] = v;
    } else {
      out[cssName] = String(v);
    }
  }
  return out;
}

/* ── easing ── */

const NAMED_EASE: Record<string, string> = {
  linear: "linear",
  easeIn: "cubic-bezier(0.42, 0, 1, 1)",
  easeOut: "cubic-bezier(0, 0, 0.58, 1)",
  easeInOut: "cubic-bezier(0.42, 0, 0.58, 1)",
  circIn: "cubic-bezier(0.55, 0, 1, 0.45)",
  circOut: "cubic-bezier(0, 0.55, 0.45, 1)",
  circInOut: "cubic-bezier(0.85, 0, 0.15, 1)",
  backIn: "cubic-bezier(0.36, 0, 0.66, -0.56)",
  backOut: "cubic-bezier(0.34, 1.56, 0.64, 1)",
  backInOut: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
  anticipate: "cubic-bezier(0.68, -0.55, 0.265, 1.55)",
};

function easeToCss(ease: any): string {
  if (Array.isArray(ease) && ease.length === 4) {
    return `cubic-bezier(${ease.map(Number).join(", ")})`;
  }
  if (typeof ease === "string") {
    if (NAMED_EASE[ease]) return NAMED_EASE[ease];
    if (ease.startsWith("cubic-bezier") || ease === "steps") return ease;
    return NAMED_EASE.easeOut;
  }
  return NAMED_EASE.easeOut;
}

interface NormalizedTransition {
  duration: number; // seconds
  delay: number; // seconds
  ease: string;
  repeat: number;
  repeatType?: string;
  repeatDelay?: number;
  type?: string;
  stiffness?: number;
  damping?: number;
  mass?: number;
}

function normalizeTransition(t: Transition | undefined): NormalizedTransition {
  const tr: NormalizedTransition = {
    duration: 0.3,
    delay: 0,
    ease: NAMED_EASE.easeOut,
    repeat: 0,
    type: undefined,
    stiffness: undefined,
    damping: undefined,
    mass: undefined,
  };
  if (!t) return tr;
  if (typeof t.duration === "number") tr.duration = t.duration;
  if (typeof t.delay === "number") tr.delay = t.delay;
  if (t.ease !== undefined) tr.ease = easeToCss(t.ease);
  if (t.type === "spring" || (t.stiffness !== undefined && t.type !== "tween" && t.type !== "inertia")) {
    tr.type = "spring";
    tr.stiffness = typeof t.stiffness === "number" ? t.stiffness : 100;
    tr.damping = typeof t.damping === "number" ? t.damping : 10;
    tr.mass = typeof t.mass === "number" ? t.mass : 1;
    // approximate spring settle time & overshoot easing
    const w = Math.sqrt(tr.stiffness / tr.mass);
    const zeta = tr.damping / (2 * Math.sqrt(tr.stiffness * tr.mass));
    const settle = zeta > 0 ? Math.min(2.5, Math.max(0.3, (4 / (zeta * w)) || 0.6)) : 1.2;
    tr.duration = settle;
    tr.ease = zeta < 0.9 ? "cubic-bezier(0.3, 1.35, 0.5, 1)" : NAMED_EASE.easeOut;
  } else if (typeof t.duration === "number" || t.ease !== undefined) {
    tr.type = "tween";
  }
  if (typeof t.repeat === "number") tr.repeat = t.repeat;
  if (typeof t.repeatType === "string") tr.repeatType = t.repeatType;
  if (typeof t.repeatDelay === "number") tr.repeatDelay = t.repeatDelay;
  return tr;
}

/* ── per-property transition resolution ── */

// map css prop name → motion prop names that can override its transition
const CSS_TO_MOTION: Record<string, string[]> = {
  translate: ["x", "y", "z", "translateX", "translateY", "translateZ"],
  scale: ["scale", "scaleX", "scaleY", "scaleZ"],
  rotate: ["rotate", "rotateZ", "rotateX", "rotateY"],
  transform: ["transform", "x", "y", "z", "scale", "rotate", "skew"],
};

function transitionForProp(
  trans: Transition | undefined,
  cssProp: string,
  motionKeys: string[]
): Transition | undefined {
  if (!trans) return undefined;
  const hasPerProp = Object.keys(trans).some((k) => !TRANSITION_KEYS.has(k));
  if (!hasPerProp) return trans;
  const def = isPlainObject(trans.default) ? trans.default : undefined;
  for (const mk of motionKeys) {
    if (isPlainObject(trans[mk])) {
      return def ? { ...def, ...trans[mk] } : trans[mk];
    }
  }
  return def;
}

/* ── the animation engine ── */

interface PlayOptions {
  onComplete?: () => void;
  instant?: boolean;
}

/**
 * Animate `el` from `fromCss` to `toCss`.
 * Returns a cancel function. `fromCss` of undefined → read current computed.
 */
function playAnimation(
  el: HTMLElement | SVGElement,
  fromCss: Record<string, string> | undefined,
  toCss: Record<string, string>,
  trans: Transition | undefined,
  opts: PlayOptions = {}
): () => void {
  // group css props by normalized transition signature
  const groups = new Map<string, { tr: NormalizedTransition; props: string[] }>();

  for (const cssProp of Object.keys(toCss)) {
    const motionKeys = CSS_TO_MOTION[cssProp] ?? [cssProp.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
    const per = transitionForProp(trans, cssProp, motionKeys);
    const n = normalizeTransition(per ?? trans);
    const sig = `${n.duration}|${n.delay}|${n.ease}|${n.repeat}|${n.repeatType}|${n.repeatDelay}|${n.type}|${n.stiffness}|${n.damping}|${n.mass}`;
    let g = groups.get(sig);
    if (!g) {
      g = { tr: n, props: [] };
      groups.set(sig, g);
    }
    g.props.push(cssProp);
  }

  // read "from" values: explicit map, else computed style
  let computed: CSSStyleDeclaration | null = null;
  const getFrom = (cssProp: string): string => {
    if (fromCss && cssProp in fromCss) return fromCss[cssProp];
    if (!computed) computed = getComputedStyle(el);
    const v = (computed as any)[cssProp] ?? (computed as any)[cssProp.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
    if (v === undefined || v === "none") {
      if (cssProp === "opacity") return "1";
      if (cssProp === "translate") return "0px 0px";
      if (cssProp === "scale") return "1";
      if (cssProp === "rotate") return "0deg";
      if (cssProp === "transform") return "none";
      return "";
    }
    return String(v);
  };

  const anims: Animation[] = [];
  let remaining = groups.size;
  let finished = false;
  const maybeDone = () => {
    if (finished) return;
    remaining -= 1;
    if (remaining <= 0) {
      finished = true;
      opts.onComplete?.();
    }
  };

  if (opts.instant || groups.size === 0) {
    // still apply final inline styles (done by caller); just complete
    opts.onComplete?.();
    return () => {};
  }

  for (const { tr, props } of groups.values()) {
    const keyframes: Keyframe[] = [];
    // build per-prop keyframe arrays then merge into shared keyframe objects
    const propFrames: { prop: string; frames: { offset: number; value: string; ease?: string }[] }[] = [];

    for (const cssProp of props) {
      const toVal = toCss[cssProp];
      const fromVal = getFrom(cssProp);
      // is `toVal` a keyframe list? toCss values are already flattened strings,
      // so keyframe arrays were expanded earlier — see toCssPropsWithArrays.
      propFrames.push({ prop: cssProp, frames: [{ offset: 0, value: fromVal }, { offset: 1, value: toVal }] });
    }

    const frameCount = Math.max(...propFrames.map((f) => f.frames.length));
    for (let i = 0; i < frameCount; i++) {
      const kf: Keyframe = {};
      const offset = i / (frameCount - 1 || 1);
      for (const pf of propFrames) {
        const fr = pf.frames[Math.min(i, pf.frames.length - 1)];
        (kf as any)[pf.prop] = fr.value;
        if (i < frameCount - 1 && fr.ease) (kf as any).easing = fr.ease;
      }
      kf.offset = offset;
      keyframes.push(kf);
    }

    const iterations = tr.repeat === Infinity ? Infinity : tr.repeat + 1;
    const anim = el.animate(keyframes, {
      duration: Math.max(1, tr.duration * 1000),
      delay: Math.max(0, tr.delay * 1000),
      easing: tr.ease,
      iterations,
      direction: tr.repeatType === "mirror" || tr.repeatType === "reverse" ? "alternate" : "normal",
      endDelay: (tr.repeatDelay ?? 0) * 1000,
      fill: "both",
    });
    anims.push(anim);
    anim.onfinish = () => maybeDone();
    anim.oncancel = () => {
      // treat cancel as finish for bookkeeping; real completion handled by caller
      maybeDone();
    };
  }

  return () => {
    anims.forEach((a) => {
      a.onfinish = null;
      a.oncancel = null;
      a.cancel();
    });
  };
}

/* ── keyframe-array aware css expansion ── */

/**
 * Expand motion targets whose values are arrays into per-prop frame lists.
 * Returns { cssProps: final values, frames: cssProp → array of {offset,value,ease?} }
 */
function expandTarget(target: Target): {
  css: Record<string, string>;
  frames: Record<string, { offset: number; value: string; ease?: string }[]>;
} {
  const frames: Record<string, { offset: number; value: string; ease?: string }[]> = {};

  // For simplicity: build css props per "snapshot". If ANY value is an array,
  // we build N snapshots (one per keyframe index, padded).
  const arrayProps = Object.entries(target).filter(([, v]) => Array.isArray(v));
  const maxLen = arrayProps.reduce((m, [, v]) => Math.max(m, (v as any[]).length), 0);

  if (maxLen === 0) {
    const flat = toCssProps(target);
    return { css: flat, frames: {} };
  }

  // build snapshots
  const snapshots: Target[] = [];
  for (let i = 0; i < maxLen; i++) {
    const snap: Target = {};
    for (const [k, v] of Object.entries(target)) {
      if (Array.isArray(v)) {
        snap[k] = v[Math.min(i, v.length - 1)];
      } else {
        snap[k] = v;
      }
    }
    snapshots.push(snap);
  }

  // convert each snapshot; ensure same css prop set
  const perSnap = snapshots.map((s) => toCssProps(s));
  const allProps = new Set<string>();
  perSnap.forEach((m) => Object.keys(m).forEach((k) => allProps.add(k)));

  const finalCss: Record<string, string> = {};
  for (const prop of allProps) {
    const vals = perSnap.map((m) => m[prop]);
    // final = last defined
    for (let i = vals.length - 1; i >= 0; i--) {
      if (vals[i] !== undefined) { finalCss[prop] = vals[i]; break; }
    }
    // frames
    const fr: { offset: number; value: string; ease?: string }[] = [];
    const n = vals.length;
    for (let i = 0; i < n; i++) {
      const v = vals[i] ?? vals[i - 1] ?? vals[0];
      fr.push({ offset: n === 1 ? 0 : i / (n - 1), value: v });
    }
    frames[prop] = fr;
  }

  return { css: finalCss, frames };
}

/* ── per-element animation controller ── */

interface AnimController {
  cancel: () => void;
}

function useAnimationController() {
  const ctrlRef = useRef<AnimController | null>(null);
  const appliedRef = useRef<Set<string>>(new Set());

  const apply = useCallback(
    (
      el: HTMLElement | SVGElement,
      toTarget: Target,
      trans: Transition | undefined,
      opts: PlayOptions & { fromTarget?: Target; fromCss?: Record<string, string>; instant?: boolean } = {}
    ) => {
      ctrlRef.current?.cancel();
      ctrlRef.current = null;

      const { css, frames } = expandTarget(toTarget);

      // remove stale inline props we previously set
      for (const k of appliedRef.current) {
        if (!(k in css)) {
          el.style.removeProperty(k);
        }
      }
      appliedRef.current = new Set(Object.keys(css));

      // set final inline state (fill:'both' also covers this, but keeps
      // correctness for non-animated/instant paths)
      for (const [k, v] of Object.entries(css)) {
        el.style.setProperty(k, v);
      }

      if (opts.instant) {
        opts.onComplete?.();
        return;
      }

      // merge frame info into a pseudo "toCss with frames" — playAnimation
      // currently only supports scalar from→to. For keyframe arrays we build
      // explicit keyframes here.
      const hasFrames = Object.keys(frames).length > 0;

      let fromCss: Record<string, string> | undefined = opts.fromCss;
      if (!fromCss && opts.fromTarget) {
        fromCss = toCssProps(opts.fromTarget);
      }
      if (!fromCss) {
        // read computed for all css props
        fromCss = {};
        const cs = getComputedStyle(el);
        for (const prop of Object.keys(css)) {
          const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          let v = (cs as any)[prop] ?? (cs as any)[camel];
          if (v === undefined || v === "none") {
            if (prop === "opacity") v = "1";
            else if (prop === "translate") v = "0px 0px";
            else if (prop === "scale") v = "1";
            else if (prop === "rotate") v = "0deg";
            else if (prop === "transform") v = "none";
            else v = "";
          }
          fromCss[prop] = String(v);
        }
      }

      if (!hasFrames) {
        ctrlRef.current = { cancel: playAnimation(el, fromCss, css, trans, opts) };
        return;
      }

      // keyframes path: group props by per-prop transition
      const allProps = new Set([...Object.keys(css), ...Object.keys(frames)]);
      const propKeys = [...allProps];
      const motionKeysFor = (p: string) => CSS_TO_MOTION[p] ?? [p];

      // group by per-prop transition like playAnimation does
      const groups = new Map<string, { tr: NormalizedTransition; props: string[] }>();
      for (const p of propKeys) {
        const per = transitionForProp(trans, p, motionKeysFor(p));
        const nt = normalizeTransition(per ?? trans);
        const sig = `${nt.duration}|${nt.delay}|${nt.ease}|${nt.repeat}|${nt.repeatType}|${nt.repeatDelay}`;
        let g = groups.get(sig);
        if (!g) { g = { tr: nt, props: [] }; groups.set(sig, g); }
        g.props.push(p);
      }

      const anims: Animation[] = [];
      let remaining = groups.size;
      let finished = false;
      const maybeDone = () => {
        if (finished) return;
        remaining -= 1;
        if (remaining <= 0) { finished = true; opts.onComplete?.(); }
      };

      for (const { tr, props } of groups.values()) {
        // determine frame count across these props
        let count = 1;
        for (const p of props) {
          const f = frames[p];
          if (f) count = Math.max(count, f.length);
        }
        const keyframes: Keyframe[] = [];
        for (let i = 0; i < count; i++) {
          const offset = count === 1 ? 0 : i / (count - 1);
          const kf: Keyframe = { offset };
          for (const p of props) {
            const f = frames[p];
            let value: string;
            if (f && f.length) {
              const fr = f[Math.min(i, f.length - 1)];
              value = fr.value;
            } else {
              value = i === 0 ? (fromCss?.[p] ?? css[p] ?? "") : css[p] ?? "";
            }
            (kf as any)[p] = value;
          }
          keyframes.push(kf);
        }
        const iterations = tr.repeat === Infinity ? Infinity : tr.repeat + 1;
        const anim = el.animate(keyframes, {
          duration: Math.max(1, tr.duration * 1000),
          delay: Math.max(0, tr.delay * 1000),
          easing: tr.ease,
          iterations,
          direction: tr.repeatType === "mirror" || tr.repeatType === "reverse" ? "alternate" : "normal",
          endDelay: (tr.repeatDelay ?? 0) * 1000,
          fill: "both",
        });
        anims.push(anim);
        anim.onfinish = () => maybeDone();
        anim.oncancel = () => maybeDone();
      }

      ctrlRef.current = {
        cancel: () => {
          anims.forEach((a) => {
            a.onfinish = null;
            a.oncancel = null;
            try { a.cancel(); } catch { /* noop */ }
          });
        },
      };
    },
    []
  );

  const cancelAll = useCallback(() => {
    ctrlRef.current?.cancel();
    ctrlRef.current = null;
  }, []);

  // cleanup on unmount
  useEffect(() => cancelAll, [cancelAll]);

  return { apply, cancelAll, appliedRef };
}

/* ── hooks ── */

export function useReducedMotion(): boolean | null {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

export function useInView(
  ref: Ref<HTMLElement | SVGElement | null>,
  options?: { once?: boolean; margin?: string; amount?: number | number[]; root?: any }
): boolean {
  const [inView, setInView] = useState(false);
  const optsKey = `${options?.once ?? false}|${options?.margin ?? ""}|${JSON.stringify(options?.amount ?? 0)}`;
  useEffect(() => {
    const el = (ref as any)?.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const once = options?.once ?? false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setInView(true);
            if (once) io.disconnect();
          } else if (!once) {
            setInView(false);
          }
        }
      },
      {
        root: options?.root ?? null,
        rootMargin: options?.margin,
        threshold: options?.amount ?? 0,
      }
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optsKey]);
  return inView;
}

/* ── motion component ── */

const MOTION_ONLY_PROPS = new Set([
  "initial", "animate", "exit", "transition", "variants",
  "whileHover", "whileTap", "whileInView", "whileFocus", "whileDrag",
  "viewport", "layout", "layoutId", "layoutDependency", "layoutScroll",
  "drag", "dragConstraints", "dragElastic", "dragMomentum", "dragPropagation",
  "dragSnapToOrigin", "dragTransition", "dragListener", "dragControls",
  "onDragStart", "onDrag", "onDragEnd", "onDirectionLock", "onDragTransitionEnd",
  "custom", "inherit", "onAnimationStart", "onAnimationComplete", "onUpdate",
  "onViewportEnter", "onViewportLeave", "whileHover", "whileTap",
]);

interface MotionProps {
  [key: string]: any;
}

function mergeRefs<T>(...refs: any[]) {
  return (value: T) => {
    refs.forEach((r) => {
      if (!r) return;
      if (typeof r === "function") r(value);
      else (r as any).current = value;
    });
  };
}

function createMotionComponent(tag: string) {
  const Comp = forwardRef<HTMLElement | SVGElement, MotionProps>(function Motion(
    props,
    forwardedRef
  ) {
    const {
      initial,
      animate,
      exit,
      transition: transProp,
      variants,
      whileHover,
      whileTap,
      whileInView,
      viewport,
      style,
      children,
      onAnimationComplete,
      ...rest
    } = props;

    // strip remaining motion-only props
    const domProps: Record<string, any> = {};
    for (const [k, v] of Object.entries(rest)) {
      if (MOTION_ONLY_PROPS.has(k)) continue;
      domProps[k] = v;
    }

    const innerRef = useRef<HTMLElement | SVGElement | null>(null);
    const setRefs = mergeRefs(innerRef, forwardedRef);
    const { apply, cancelAll } = useAnimationController();

    const presence = useContext(PresenceContext);
    const vctx = useContext(VariantContext);
    const hasVariants = isPlainObject(variants);

    /* ── resolve animate side ── */
    let anim = resolveProp(animate, variants, transProp);
    if (!anim && hasVariants && typeof vctx.currentLabel === "string") {
      anim = resolveLabelOnly(vctx.currentLabel, variants);
      if (anim) anim.transition = anim.transition ?? transProp;
    }

    /* ── resolve initial side ── */
    let init = resolveProp(initial, variants, transProp);
    if (!init && hasVariants && typeof vctx.initialLabel === "string" && initial === undefined) {
      init = resolveLabelOnly(vctx.initialLabel, variants);
    }

    /* ── whileInView ── */
    const wivProp = resolveProp(whileInView, variants, transProp);
    const inView = useInView(innerRef, viewport);

    /* ── hover / tap state ── */
    const [hover, setHover] = useState(false);
    const [tap, setTap] = useState(false);

    const hoverResolved = useMemo(
      () => (hover ? resolveProp(whileHover, variants, transProp) : null),
      [hover, whileHover, variants, transProp]
    );
    const tapResolved = useMemo(
      () => (tap ? resolveProp(whileTap, variants, transProp) : null),
      [tap, whileTap, variants, transProp]
    );

    /* ── effective target ── */
    // base = animate; whileInView overrides while in view; before first
    // trigger a whileInView-only component rests at its initial target.
    let base = anim;
    if (wivProp) {
      if (inView) base = wivProp;
      else if (!anim && init) base = init;
    }

    let active: Resolved | null = base;
    if (hoverResolved) {
      active = {
        target: { ...(base?.target ?? {}), ...hoverResolved.target },
        transition: hoverResolved.transition ?? base?.transition ?? transProp,
        label: base?.label,
      };
    }
    if (tapResolved) {
      active = {
        target: { ...(active?.target ?? {}), ...tapResolved.target },
        transition: tapResolved.transition ?? active?.transition ?? transProp,
        label: active?.label ?? base?.label,
      };
    }

    /* ── exit resolution ── */
    const exitResolved = useMemo(() => {
      const own = resolveProp(exit, variants, transProp);
      if (own) return own;
      if (hasVariants && typeof vctx.exitLabel === "string") {
        return resolveLabelOnly(vctx.exitLabel, variants);
      }
      return null;
    }, [exit, variants, transProp, hasVariants, vctx.exitLabel]);

    /* ── variant context provided to children ── */
    const isPresent = presence.isPresent;

    // current label for children = label of the active resting target
    const ownAnimateLabel =
      typeof animate === "string" ? animate
      : hasVariants && typeof vctx.currentLabel === "string" ? vctx.currentLabel
      : undefined;
    const ownInitialLabel =
      typeof initial === "string" ? initial
      : hasVariants && typeof vctx.initialLabel === "string" ? vctx.initialLabel
      : undefined;
    const ownExitLabel =
      typeof exit === "string" ? exit
      : hasVariants && typeof vctx.exitLabel === "string" ? vctx.exitLabel
      : undefined;

    // label reflecting whileInView state
    const wivLabel = typeof whileInView === "string" ? whileInView : undefined;
    const currentLabel =
      tap && typeof whileTap === "string" ? whileTap
      : hover && typeof whileHover === "string" ? whileHover
      : inView && wivLabel ? wivLabel
      : ownAnimateLabel ?? (wivProp && !inView ? ownInitialLabel : undefined);

    // stagger spec from the active variant's transition
    const staggerSpec = useMemo(() => {
      void currentLabel; // slot must reset whenever the label changes
      const tr = active?.transition ?? base?.transition ?? transProp;
      if (!tr) return null;
      const sc = typeof tr.staggerChildren === "number" ? tr.staggerChildren : null;
      if (sc === null) return null;
      return {
        interval: sc,
        base: typeof tr.delayChildren === "number" ? tr.delayChildren : 0,
        slot: { count: 0 },
      };
    }, [active?.transition, base?.transition, transProp, currentLabel]);

    const providedCtx: VariantCtx = useMemo(() => {
      if (!hasVariants) return vctx; // pass-through for non-variant components
      return {
        currentLabel,
        initialLabel: ownInitialLabel,
        exitLabel: ownExitLabel,
        transition: active?.transition ?? base?.transition,
        stagger: staggerSpec,
      };
    }, [hasVariants, currentLabel, ownInitialLabel, ownExitLabel, active?.transition, base?.transition, staggerSpec, vctx]);

    /* ── child stagger index (render-time, cached per slot) ── */
    const staggerIndexRef = useRef<{ slot: StaggerSlot | null; index: number }>({ slot: null, index: 0 });
    let staggerDelay = 0;
    // children animating via an *inherited* variant label participate in the
    // parent's staggerChildren timing
    const parentStagger = vctx.stagger;
    if (hasVariants && parentStagger && animate === undefined) {
      // inherited-label child participating in parent stagger
      if (staggerIndexRef.current.slot !== parentStagger.slot) {
        staggerIndexRef.current = {
          slot: parentStagger.slot,
          index: parentStagger.slot.count++,
        };
      }
      staggerDelay = parentStagger.base + staggerIndexRef.current.index * parentStagger.interval;
    }

    /* ── main animation effect ── */
    const onCompleteRef = useRef(onAnimationComplete);
    onCompleteRef.current = onAnimationComplete;
    const enteredRef = useRef(false);

    const targetSignature = useMemo(() => {
      if (!active) return "none";
      return JSON.stringify(active.target) + "|" + JSON.stringify(active.transition ?? null);
    }, [active]);

    useEffect(() => {
      const el = innerRef.current;
      if (!el || !isPresent) return;

      const tr = active?.transition ?? transProp ?? vctx.transition;
      const effectiveTr = staggerDelay > 0 && tr
        ? { ...tr, delay: (typeof tr.delay === "number" ? tr.delay : 0) + staggerDelay }
        : staggerDelay > 0
          ? { delay: staggerDelay }
          : tr;

      const instant = presence.skipInitial || initial === false;

      if (!active || Object.keys(active.target).length === 0) {
        // no target → ensure clean state, still fire complete
        if (instant) onCompleteRef.current?.(active?.target);
        return;
      }

      // `initial` only seeds the very first animation; later state changes
      // (hover/tap/inView/label flips) animate from the current computed style.
      const fromTarget = !enteredRef.current && !instant ? init?.target : undefined;
      enteredRef.current = true;
      apply(el, active.target, effectiveTr as Transition | undefined, {
        fromTarget,
        instant,
        onComplete: () => onCompleteRef.current?.(active.target),
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetSignature, isPresent, presence.skipInitial, staggerDelay]);

    /* ── exit effect ── */
    const exitIdRef = useRef<number | null>(null);
    useEffect(() => {
      const el = innerRef.current;
      if (isPresent) return;
      const id = presence.beginExit?.() ?? 0;
      exitIdRef.current = id;
      if (!el) {
        presence.endExit?.(id);
        return;
      }
      if (!exitResolved || Object.keys(exitResolved.target).length === 0) {
        presence.endExit?.(id);
        return;
      }
      const tr = exitResolved.transition ?? transProp;
      apply(el, exitResolved.target, tr as Transition | undefined, {
        onComplete: () => presence.endExit?.(id),
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isPresent]);

    useEffect(() => cancelAll, [cancelAll]);

    /* ── event handlers for whileHover/whileTap ── */
    const hoverHandlers =
      whileHover !== undefined
        ? {
            onMouseEnter: (e: any) => { setHover(true); domProps.onMouseEnter?.(e); },
            onMouseLeave: (e: any) => { setHover(false); domProps.onMouseLeave?.(e); },
            onFocus: (e: any) => { setHover(true); domProps.onFocus?.(e); },
            onBlur: (e: any) => { setHover(false); domProps.onBlur?.(e); },
          }
        : {};
    const tapHandlers =
      whileTap !== undefined
        ? {
            onPointerDown: (e: any) => { setTap(true); domProps.onPointerDown?.(e); },
            onPointerUp: (e: any) => { setTap(false); domProps.onPointerUp?.(e); },
            onPointerCancel: (e: any) => { setTap(false); domProps.onPointerCancel?.(e); },
            onPointerLeave: (e: any) => { setTap(false); domProps.onPointerLeave?.(e); },
          }
        : {};

    // merge user style with motion-computed inline styles is handled via
    // direct el.style writes in apply(); React `style` prop stays as base.
    const Tag = tag as any;
    const el = (
      <Tag
        {...domProps}
        {...hoverHandlers}
        {...tapHandlers}
        ref={setRefs}
        style={style as CSSProperties}
      >
        {children}
      </Tag>
    );

    // Only variant-bearing components re-provide context; others let the
    // parent's variant context flow through untouched (and skip a provider).
    return hasVariants ? (
      <VariantContext.Provider value={providedCtx}>{el}</VariantContext.Provider>
    ) : (
      el
    );
  });
  Comp.displayName = `motion.${tag}`;
  return Comp;
}

const motionCache = new Map<string, any>();

export const motion: any = new Proxy(
  {},
  {
    get(_t, prop: string | symbol) {
      if (typeof prop !== "string" || prop === "__esModule") return undefined;
      if (!motionCache.has(prop)) {
        motionCache.set(prop, createMotionComponent(prop));
      }
      return motionCache.get(prop);
    },
  }
);

/* ── AnimatePresence ── */

interface APEntry {
  key: string;
  node: ReactNode;
  exiting: boolean;
  skipInitial: boolean;
}

function keyOfChild(child: ReactNode, index: number): string {
  if (isValidElement(child) && child.key != null) return String(child.key);
  return `.$${index}`;
}

function ExitingPresence({
  children,
  onAllDone,
}: {
  children: ReactNode;
  onAllDone: () => void;
}) {
  const pendingRef = useRef<Set<number>>(new Set());
  const readyRef = useRef(false);
  const doneRef = useRef(onAllDone);
  doneRef.current = onAllDone;
  const [pendingCount, setPendingCount] = useState(0);

  const beginExit = useCallback(() => {
    const id = Math.random();
    pendingRef.current.add(id);
    setPendingCount(pendingRef.current.size);
    return id;
  }, []);

  const endExit = useCallback(
    (id: number) => {
      if (!pendingRef.current.has(id)) return;
      pendingRef.current.delete(id);
      setPendingCount(pendingRef.current.size);
    },
    []
  );

  // After mount, all descendant effects have run — if nothing registered,
  // the subtree is instantly removable.
  useEffect(() => {
    readyRef.current = true;
    const t = setTimeout(() => {
      if (pendingRef.current.size === 0) doneRef.current();
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (readyRef.current && pendingRef.current.size === 0) {
      doneRef.current();
    }
  }, [pendingCount]);

  const ctx: PresenceCtx = useMemo(
    () => ({ isPresent: false, skipInitial: false, beginExit, endExit }),
    [beginExit, endExit]
  );

  return (
    <PresenceContext.Provider value={ctx}>
      {children}
    </PresenceContext.Provider>
  );
}

export function AnimatePresence({
  children,
  mode = "sync",
  initial = true,
  onExitComplete,
}: {
  children?: ReactNode;
  mode?: "sync" | "wait" | "popLayout";
  initial?: boolean;
  onExitComplete?: () => void;
  [key: string]: any;
}) {
  const [entries, setEntries] = useState<APEntry[]>(() => {
    const arr = Children.toArray(children);
    return arr.map((node, i) => ({
      key: keyOfChild(node, i),
      node,
      exiting: false,
      skipInitial: !initial,
    }));
  });

  const prevKeysRef = useRef<string[]>(entries.map((e) => e.key));
  const mountedRef = useRef(false);
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;

  const childArr = useMemo(() => Children.toArray(children), [children]);
  const keys = childArr.map((c, i) => keyOfChild(c, i));

  // diff during render (React-sanctioned "derive state" pattern)
  const prevKeys = prevKeysRef.current;
  const same =
    prevKeys.length === keys.length && prevKeys.every((k, i) => k === keys[i]);
  if (!same) {
    prevKeysRef.current = keys;
    setEntries((prev) => {
      const next: APEntry[] = [];
      const byKey = new Map(prev.map((e) => [e.key, e]));
      const seen = new Set<string>();
      childArr.forEach((node, i) => {
        const k = keys[i];
        seen.add(k);
        const existing = byKey.get(k);
        if (existing) {
          next.push({ ...existing, node, exiting: false });
        } else {
          next.push({ key: k, node, exiting: false, skipInitial: !initial && !mountedRef.current });
        }
      });
      for (const e of prev) {
        if (!seen.has(e.key)) {
          // keep old node for exit animation
          next.push({ ...e, exiting: true });
        }
      }
      return next;
    });
  }

  useEffect(() => {
    mountedRef.current = true;
  }, []);

  const anyExiting = entries.some((e) => e.exiting);

  const removeEntry = useCallback((key: string) => {
    setEntries((prev) => {
      const next = prev.filter((e) => e.key !== key);
      return next;
    });
    onExitCompleteRef.current?.();
  }, []);

  const rendered = entries
    .filter((e) => {
      if (mode === "wait" && !e.exiting && anyExiting) return false;
      return true;
    })
    .map((e) => {
      if (e.exiting) {
        return (
          <ExitingPresence key={e.key} onAllDone={() => removeEntry(e.key)}>
            {e.node}
          </ExitingPresence>
        );
      }
      return (
        <PresenceContext.Provider
          key={e.key}
          value={{ isPresent: true, skipInitial: e.skipInitial }}
        >
          {e.node}
        </PresenceContext.Provider>
      );
    });

  // popLayout: exiting element is pulled out of layout flow
  if (mode === "popLayout" && anyExiting) {
    return (
      <>
        {entries.map((e) =>
          e.exiting ? (
            <div key={e.key} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 1 }}>
              <ExitingPresence onAllDone={() => removeEntry(e.key)}>
                {e.node}
              </ExitingPresence>
            </div>
          ) : null
        )}
        <>{entries.filter((e) => !e.exiting).map((e) => (
          <PresenceContext.Provider key={e.key} value={{ isPresent: true, skipInitial: e.skipInitial }}>
            {e.node}
          </PresenceContext.Provider>
        ))}</>
      </>
    );
  }

  return <>{rendered}</>;
}
