import type { Variants, Transition } from "framer-motion";

/* ── Shared easing curves ── */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_SPRINGY = [0.34, 1.56, 0.64, 1] as const;

/* ── Common transitions ── */
export const smoothTransition: Transition = {
  duration: 0.6,
  ease: EASE_OUT,
};

export const springTransition: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 20,
};

export const bouncySpring: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 17,
};

/* ── Entrance variants ── */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 32 },
  visible: {
    opacity: 1,
    y: 0,
    transition: smoothTransition,
  },
};

export const fadeDown: Variants = {
  hidden: { opacity: 0, y: -24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: smoothTransition,
  },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.8, ease: "easeOut" },
  },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.85 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: springTransition,
  },
};

export const slideInRight: Variants = {
  hidden: { opacity: 0, x: -40 },
  visible: {
    opacity: 1,
    x: 0,
    transition: smoothTransition,
  },
};

export const slideInLeft: Variants = {
  hidden: { opacity: 0, x: 40 },
  visible: {
    opacity: 1,
    x: 0,
    transition: smoothTransition,
  },
};

/* Pop-in with a slight overshoot — great for badges & icons */
export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.6, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: bouncySpring,
  },
};

/* ── Stagger containers ── */
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.08,
    },
  },
};

export const staggerContainerFast: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.04,
    },
  },
};

/* ── Hover / tap micro-interactions ── */
export const hoverLift = {
  y: -8,
  transition: springTransition,
};

export const hoverGrow = {
  scale: 1.05,
  transition: springTransition,
};

export const tapShrink = {
  scale: 0.96,
};

/* ── Looping ambient animations ── */

/* Gentle floating up/down for decorative blobs */
export const floatLoop = (duration = 6, delay = 0): Transition => ({
  duration,
  repeat: Infinity,
  repeatType: "mirror",
  ease: "easeInOut",
  delay,
});

/* Slow drift rotation for gradient orbs */
export const driftLoop = (duration = 14, delay = 0): Transition => ({
  duration,
  repeat: Infinity,
  repeatType: "mirror",
  ease: "easeInOut",
  delay,
});

/* ── Page transition variants (used by the route wrapper) ── */
export const pageVariants: Variants = {
  initial: { opacity: 0, y: 18, filter: "blur(6px)" },
  animate: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.45, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    y: -12,
    filter: "blur(4px)",
    transition: { duration: 0.25, ease: "easeIn" },
  },
};
