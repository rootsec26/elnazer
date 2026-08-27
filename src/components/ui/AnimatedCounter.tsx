import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";

interface AnimatedCounterProps {
  value: number;
  loading?: boolean;
  duration?: number;
  className?: string;
  /** Formats the final display — defaults to the platform's K+ style */
  format?: (val: number) => string;
}

const defaultFormat = (val: number) => {
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K+`;
  return `${val}`;
};

/**
 * Counts up from 0 to `value` with an ease-out curve
 * the first time it scrolls into view.
 */
export function AnimatedCounter({
  value,
  loading,
  duration = 1400,
  className,
  format = defaultFormat,
}: AnimatedCounterProps) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const startedRef = useRef(false);

  useEffect(() => {
    if (loading || !inView || startedRef.current) return;
    startedRef.current = true;

    let rafId: number;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      // easeOutExpo for a snappy start + gentle landing
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.round(value * eased));
      if (progress < 1) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, loading, inView, duration]);

  if (loading) {
    return (
      <span ref={ref} className={className}>
        --
      </span>
    );
  }

  return (
    <span ref={ref} className={className}>
      {format(display)}
    </span>
  );
}
