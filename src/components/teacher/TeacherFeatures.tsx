import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Lightbulb,
  PenLine,
  MessagesSquare,
  ClipboardCheck,
  Mic,
  Clock,
  BookOpen,
  RotateCcw,
  SpellCheck,
  BookMarked,
  Headphones,
  ArrowLeft,
  type LucideIcon,
} from 'lucide-react';
import { pick, teacherContent, type LocalizedText } from '../../lib/teacherContent';

const WHY_ICONS: Record<string, LucideIcon> = {
  simplify: Lightbulb,
  practice: PenLine,
  followup: MessagesSquare,
  exam: ClipboardCheck,
  speaking: Mic,
  anytime: Clock,
};

const STEP_ICONS: Record<string, LucideIcon> = {
  explain: BookOpen,
  apply: PenLine,
  test: ClipboardCheck,
  review: RotateCcw,
};

const SUBJECT_ICONS: Record<string, LucideIcon> = {
  grammar: SpellCheck,
  vocabulary: BookMarked,
  speaking: Mic,
  listening: Headphones,
  exam: ClipboardCheck,
};

const { why, method, subjects } = teacherContent;
const isAr = (x: LocalizedText, ar: boolean) => pick(x, ar);

const FadeIn: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({
  children,
  delay = 0,
  className,
}) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

const SectionHeading: React.FC<{ title: LocalizedText; subtitle?: LocalizedText; isAr: boolean }> = ({
  title,
  subtitle,
  isAr: ar,
}) => (
  <FadeIn className="mx-auto mb-10 max-w-2xl text-center md:mb-14">
    <h2 className="text-2xl font-black text-stone-900 dark:text-stone-50 md:text-3xl lg:text-4xl">
      {isAr(title, ar)}
    </h2>
    {subtitle ? (
      <p className="mt-3 text-base text-stone-500 dark:text-stone-400 md:text-lg">{isAr(subtitle, ar)}</p>
    ) : null}
  </FadeIn>
);

export interface LatestItem {
  id: string;
  title: string;
  url?: string | null;
}

interface TeacherFeaturesProps {
  isAr: boolean;
  latestItems?: LatestItem[];
}

const TeacherFeatures: React.FC<TeacherFeaturesProps> = ({ isAr: ar, latestItems }) => {
  return (
    <>
      {/* ── Why learn with Mr Mido ── */}
      <section className="relative py-12 md:py-16" aria-labelledby="teacher-why-title">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <SectionHeading title={why.title} subtitle={why.subtitle} isAr={ar} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
            {why.cards.map((card, i) => {
              const Icon = WHY_ICONS[card.icon] ?? Lightbulb;
              return (
                <FadeIn key={card.title.ar} delay={i * 0.06}>
                  <article className="group h-full rounded-2xl border border-amber-200/70 bg-white/80 p-6 shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-900/10 dark:border-amber-900/40 dark:bg-stone-800/70 dark:hover:border-amber-700/60 dark:hover:shadow-amber-950/30">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700 ring-1 ring-amber-200/60 transition-transform duration-300 group-hover:scale-110 dark:from-amber-900/40 dark:to-orange-900/30 dark:text-amber-300 dark:ring-amber-800/50">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-stone-900 dark:text-stone-100">
                      {isAr(card.title, ar)}
                    </h3>
                    <p className="text-sm leading-relaxed text-stone-500 dark:text-stone-400">
                      {isAr(card.desc, ar)}
                    </p>
                  </article>
                </FadeIn>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Teaching method ── */}
      <section className="relative bg-gradient-to-b from-transparent via-amber-50/60 to-transparent py-12 dark:via-amber-950/20 md:py-16" aria-labelledby="teacher-method-title">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <SectionHeading title={method.title} subtitle={method.subtitle} isAr={ar} />
          <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {method.steps.map((step, i) => {
              const Icon = STEP_ICONS[step.icon] ?? BookOpen;
              return (
                <FadeIn key={step.title.ar} delay={i * 0.08} className="relative">
                  {/* Connector line (desktop) */}
                  {i < method.steps.length - 1 && (
                    <div
                      className="absolute top-7 hidden h-0.5 w-full bg-gradient-to-l from-amber-300 to-transparent lg:block"
                      style={{ insetInlineStart: '50%' }}
                      aria-hidden="true"
                    />
                  )}
                  <article className="relative flex h-full flex-col items-center rounded-2xl border border-amber-200/70 bg-white/80 px-5 py-6 text-center shadow-sm backdrop-blur dark:border-amber-900/40 dark:bg-stone-800/70">
                    <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-600/30">
                      <span className="absolute -top-1 -end-1 flex h-6 w-6 items-center justify-center rounded-full bg-stone-900 text-[11px] font-black text-amber-300 dark:bg-amber-400 dark:text-stone-900">
                        {i + 1}
                      </span>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="mb-1.5 text-lg font-bold text-stone-900 dark:text-stone-100">
                      {isAr(step.title, ar)}
                    </h3>
                    <p className="text-sm leading-relaxed text-stone-500 dark:text-stone-400">
                      {isAr(step.desc, ar)}
                    </p>
                  </article>
                </FadeIn>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ── Subjects ── */}
      <section className="relative py-12 md:py-16" aria-labelledby="teacher-subjects-title">
        <div className="mx-auto max-w-6xl px-6 md:px-10">
          <SectionHeading title={subjects.title} subtitle={subjects.subtitle} isAr={ar} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {subjects.cards.map((card, i) => {
              const Icon = SUBJECT_ICONS[card.icon] ?? BookOpen;
              return (
                <FadeIn key={card.title.ar} delay={i * 0.06}>
                  <article className="group flex h-full flex-col items-center rounded-2xl border border-amber-200/70 bg-white/80 p-5 text-center shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-900/10 dark:border-amber-900/40 dark:bg-stone-800/70 dark:hover:border-amber-700/60">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-1 ring-amber-200/60 transition-colors group-hover:bg-amber-500 group-hover:text-white dark:bg-amber-900/40 dark:text-amber-300 dark:ring-amber-800/50 dark:group-hover:bg-amber-600 dark:group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mb-1.5 text-base font-bold text-stone-900 dark:text-stone-100">
                      {isAr(card.title, ar)}
                    </h3>
                    <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                      {isAr(card.desc, ar)}
                    </p>
                  </article>
                </FadeIn>
              );
            })}
          </div>

          {/* Latest content chips — real data from DB */}
          {latestItems && latestItems.length > 0 ? (
            <FadeIn className="mt-10">
              <div className="rounded-2xl border border-amber-200/70 bg-white/60 p-5 dark:border-amber-900/40 dark:bg-stone-800/50">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-700 dark:text-stone-300">
                  <ArrowLeft className="h-4 w-4 text-amber-600 rtl:rotate-180 dark:text-amber-400" aria-hidden="true" />
                  {isAr(subjects.latestTitle, ar)}
                </h3>
                <ul className="flex flex-wrap gap-2">
                  {latestItems.map((item) => (
                    <li key={item.id}>
                      {item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70 transition-colors hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-300 dark:ring-amber-800/50 dark:hover:bg-amber-900/30"
                        >
                          {item.title}
                        </a>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:bg-stone-700 dark:text-stone-300">
                          {item.title}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </FadeIn>
          ) : null}
        </div>
      </section>
    </>
  );
};

export default TeacherFeatures;
