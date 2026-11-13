import { motion } from 'framer-motion';

interface IntroTextProps {
  tagline: string;
  visible: boolean;
  /** 0..1 progress of the hairline gold bar */
  progress: number;
}

// HTML overlay: tagline (blur-to-sharp) + hairline gold loader
export function IntroText({ tagline, visible, progress }: IntroTextProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-16 flex flex-col items-center gap-4 px-6">
      <motion.div
        initial={{ opacity: 0, y: 14, filter: 'blur(8px)' }}
        animate={visible ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="text-center"
      >
        <div className="text-sm font-bold tracking-wide text-amber-100/75 sm:text-base">
          {tagline}
        </div>
      </motion.div>
      <div className="h-px w-44 overflow-hidden bg-amber-200/15 sm:w-60">
        <div
          className="h-full bg-gradient-to-r from-transparent via-amber-300 to-transparent transition-[width] duration-150 ease-linear"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  );
}
