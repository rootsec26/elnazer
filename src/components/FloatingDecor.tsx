import { motion } from "framer-motion";
import type { StudyMood } from "../hooks/useStudyMood";

interface FloatingDecorProps {
  mood?: StudyMood;
  particleSpeed?: number;
}

const MOOD_COLORS: Record<StudyMood, { shapes: string[]; orbs: string[] }> = {
  focus: {
    shapes: ["text-indigo-400/10 dark:text-indigo-300/10", "text-indigo-400/8 dark:text-indigo-300/8", "text-violet-400/8 dark:text-violet-300/8", "text-indigo-300/6 dark:text-indigo-300/6", "text-violet-300/6 dark:text-violet-300/6"],
    orbs: ["bg-indigo-500/[0.04]", "bg-violet-500/[0.03]", "bg-indigo-400/[0.02]"],
  },
  relax: {
    shapes: ["text-blue-400/10 dark:text-blue-300/10", "text-cyan-400/8 dark:text-cyan-300/8", "text-blue-300/8 dark:text-blue-300/8", "text-cyan-300/6 dark:text-cyan-300/6", "text-sky-400/6 dark:text-sky-300/6"],
    orbs: ["bg-blue-500/[0.04]", "bg-cyan-500/[0.03]", "bg-sky-400/[0.02]"],
  },
  achievement: {
    shapes: ["text-amber-400/12 dark:text-amber-300/12", "text-orange-400/10 dark:text-orange-300/10", "text-amber-300/10 dark:text-amber-300/10", "text-orange-300/8 dark:text-orange-300/8", "text-yellow-400/8 dark:text-yellow-300/8"],
    orbs: ["bg-amber-500/[0.05]", "bg-orange-500/[0.04]", "bg-yellow-400/[0.03]"],
  },
};

const shapes = [
  {
    id: 1,
    d: "M24 4.5c-1.5 0-3 .5-4 1.5L13 13H5l-4 4v2h4l2-2v-2l4-4v-2l2-2h2l-2-2V4.5z",
    size: 28,
    startX: "8%",
    startY: "15%",
    x: [0, 60, 0],
    y: [0, -40, 0],
    baseDuration: 22,
  },
  {
    id: 2,
    d: "M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5",
    size: 32,
    startX: "85%",
    startY: "25%",
    x: [0, -50, 0],
    y: [0, 35, 0],
    baseDuration: 25,
  },
  {
    id: 3,
    d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z",
    size: 26,
    startX: "15%",
    startY: "75%",
    x: [0, 45, 0],
    y: [0, -50, 0],
    baseDuration: 28,
  },
  {
    id: 4,
    d: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    size: 22,
    startX: "78%",
    startY: "80%",
    x: [0, -40, 0],
    y: [0, -35, 0],
    baseDuration: 20,
  },
  {
    id: 5,
    d: "M3 3h18v2H3V3zm0 4h18v2H3V7zm0 4h12v2H3v-2zm0 4h8v2H3v-2zm0 4h6v2H3v-2z",
    size: 30,
    startX: "50%",
    startY: "10%",
    x: [0, 35, 0],
    y: [0, 45, 0],
    baseDuration: 30,
  },
];

export function FloatingDecor({ mood = "focus", particleSpeed = 1 }: FloatingDecorProps) {
  const colors = MOOD_COLORS[mood] || MOOD_COLORS.focus;
  const speedMultiplier = 1 / Math.max(particleSpeed, 0.3);

  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
      {shapes.map((shape, index) => (
        <motion.div
          key={shape.id}
          className={`absolute ${colors.shapes[index] || colors.shapes[0]}`}
          style={{
            left: shape.startX,
            top: shape.startY,
            width: shape.size,
            height: shape.size,
          }}
          animate={{
            x: shape.x,
            y: shape.y,
          }}
          transition={{
            duration: shape.baseDuration * speedMultiplier,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-full h-full"
          >
            <path d={shape.d} />
          </svg>
        </motion.div>
      ))}

      {/* Mood-reactive gradient orbs */}
      <motion.div
        className={`absolute w-[500px] h-[500px] rounded-full ${colors.orbs[0]} blur-[100px]`}
        style={{ left: "10%", top: "20%" }}
        animate={{ x: [0, 80, 0], y: [0, -60, 0] }}
        transition={{ duration: 35 * speedMultiplier, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className={`absolute w-[400px] h-[400px] rounded-full ${colors.orbs[1]} blur-[80px]`}
        style={{ right: "10%", top: "60%" }}
        animate={{ x: [0, -70, 0], y: [0, 50, 0] }}
        transition={{ duration: 30 * speedMultiplier, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        className={`absolute w-[350px] h-[350px] rounded-full ${colors.orbs[2]} blur-[90px]`}
        style={{ left: "40%", bottom: "10%" }}
        animate={{ x: [0, 60, 0], y: [0, -40, 0] }}
        transition={{ duration: 28 * speedMultiplier, repeat: Infinity, ease: "linear" }}
      />
    </div>
  );
}
