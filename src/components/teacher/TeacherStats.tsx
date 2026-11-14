import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

/** Animated count-up that respects prefers-reduced-motion. */
function useCountUp(target: number, duration = 1200): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(reduce ? target : 0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, duration, reduce]);

  return value;
}

export interface StatItem {
  icon: LucideIcon;
  label: string;
  /** null shows an em-dash instead of counting up */
  value: number | null;
}

const StatCard: React.FC<{ item: StatItem; index: number }> = ({ item, index }) => {
  const reduce = useReducedMotion();
  const shown = useCountUp(item.value ?? 0);
  const Icon = item.icon;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: index * 0.08, ease: 'easeOut' }}
      className="group relative overflow-hidden rounded-2xl border border-amber-200/70 bg-white/80 p-5 text-center shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-amber-900/10 dark:border-amber-900/40 dark:bg-stone-800/70 dark:hover:shadow-amber-950/30"
    >
      <div className="absolute -top-8 -end-8 h-20 w-20 rounded-full bg-amber-400/10 blur-xl transition-opacity group-hover:opacity-100 dark:bg-amber-500/10" aria-hidden="true" />

      <div className="relative mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/60 dark:from-amber-900/40 dark:to-orange-900/30 dark:text-amber-300 dark:ring-amber-800/50">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>

      <p className="relative text-3xl font-black tabular-nums text-stone-900 dark:text-stone-50">
        {item.value === null ? '—' : shown.toLocaleString('ar-EG')}
      </p>
      <p className="relative mt-1 text-sm font-semibold text-stone-500 dark:text-stone-400">{item.label}</p>
    </motion.div>
  );
};

interface TeacherStatsProps {
  title: string;
  items: StatItem[];
}

const TeacherStats: React.FC<TeacherStatsProps> = ({ title, items }) => {
  return (
    <section className="relative py-12 md:py-16" aria-labelledby="teacher-stats-title">
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        <motion.h2
          id="teacher-stats-title"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mb-8 text-center text-2xl font-black text-stone-900 dark:text-stone-50 md:text-3xl"
        >
          {title}
        </motion.h2>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, i) => (
            <StatCard key={item.label} item={item} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default TeacherStats;
