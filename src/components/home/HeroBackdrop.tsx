import { motion } from "framer-motion";

// Decorative layer for the homepage hero: soft swooshes, dotted edge
// patterns and glossy 3D-looking blue spheres. Purely visual (aria-hidden).
export function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* Soft swoosh shapes */}
      <motion.div
        animate={{ x: [0, 30, 0], y: [0, -20, 0], rotate: [0, 4, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -top-24 right-[8%] h-[420px] w-[560px] rounded-[100%] bg-gradient-to-br from-blue-200/50 via-sky-100/40 to-transparent blur-2xl dark:from-blue-500/15 dark:via-sky-400/10 dark:to-transparent"
      />
      <motion.div
        animate={{ x: [0, -40, 0], y: [0, 30, 0], rotate: [0, -5, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        className="absolute -bottom-32 left-[4%] h-[460px] w-[620px] rounded-[100%] bg-gradient-to-tr from-indigo-200/40 via-blue-100/30 to-transparent blur-2xl dark:from-indigo-500/15 dark:via-blue-400/10 dark:to-transparent"
      />
      <div className="absolute top-[30%] left-[45%] h-[300px] w-[300px] rounded-full bg-white/60 blur-3xl dark:bg-blue-400/10" />

      {/* Curved swoosh strokes */}
      <svg
        className="absolute top-[16%] left-[6%] h-[180px] w-[320px] text-blue-300/50 dark:text-blue-400/25"
        viewBox="0 0 320 180"
        fill="none"
        aria-hidden
      >
        <path
          d="M10 150 C 90 40, 210 20, 310 90"
          stroke="currentColor"
          strokeWidth="26"
          strokeLinecap="round"
          opacity="0.5"
        />
        <path
          d="M30 165 C 110 70, 220 55, 300 115"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          opacity="0.35"
        />
      </svg>
      <svg
        className="absolute bottom-[12%] right-[5%] h-[160px] w-[300px] text-sky-300/40 dark:text-sky-400/20"
        viewBox="0 0 300 160"
        fill="none"
        aria-hidden
      >
        <path
          d="M290 20 C 210 110, 90 130, 10 70"
          stroke="currentColor"
          strokeWidth="24"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>

      {/* Dotted patterns on the left & right edges */}
      <div
        className="absolute inset-y-0 left-0 w-16 sm:w-24 opacity-70 [mask-image:linear-gradient(to_right,black,transparent)]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(59,130,246,0.35) 1.6px, transparent 1.7px)",
          backgroundSize: "18px 18px",
        }}
      />
      <div
        className="absolute inset-y-0 right-0 w-16 sm:w-24 opacity-70 [mask-image:linear-gradient(to_left,black,transparent)]"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(59,130,246,0.35) 1.6px, transparent 1.7px)",
          backgroundSize: "18px 18px",
        }}
      />

      {/* Glossy 3D blue spheres — top-left & bottom-right corners */}
      <div className="absolute -left-8 -top-8 hidden h-24 w-24 sm:-left-12 sm:-top-12 sm:block sm:h-44 sm:w-44">
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(circle at 32% 28%, #ffffff 0%, #dbeafe 16%, #60a5fa 46%, #2563eb 72%, #1d4ed8 100%)",
            boxShadow:
              "inset -10px -14px 28px rgba(29,78,216,0.55), inset 6px 8px 18px rgba(255,255,255,0.65), 0 24px 48px -12px rgba(37,99,235,0.45)",
          }}
        />
        <div className="absolute left-[18%] top-[12%] h-[16%] w-[34%] -rotate-[24deg] rounded-full bg-white/90 blur-[3px]" />
      </div>
      <div className="absolute -bottom-10 -right-10 hidden h-28 w-28 sm:-bottom-14 sm:-right-14 sm:block sm:h-48 sm:w-48">
        <div
          className="h-full w-full rounded-full"
          style={{
            background:
              "radial-gradient(circle at 32% 28%, #ffffff 0%, #dbeafe 16%, #60a5fa 46%, #2563eb 72%, #1d4ed8 100%)",
            boxShadow:
              "inset -12px -16px 30px rgba(29,78,216,0.55), inset 7px 9px 20px rgba(255,255,255,0.65), 0 26px 52px -12px rgba(37,99,235,0.45)",
          }}
        />
        <div className="absolute left-[18%] top-[12%] h-[15%] w-[32%] -rotate-[24deg] rounded-full bg-white/90 blur-[3px]" />
      </div>
    </div>
  );
}
