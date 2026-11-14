import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Quote, GraduationCap, ArrowLeft } from 'lucide-react';
import { FacebookIcon, SocialIconButton } from '../TeacherIdentity';
import { pick, teacherContent, type LocalizedText } from '../../lib/teacherContent';
import type { SocialLink } from '../../lib/teacherProfile';

const { testimonials, follow, cta } = teacherContent;
const tx = (x: LocalizedText, ar: boolean) => pick(x, ar);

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
  <FadeIn className="mx-auto mb-10 max-w-2xl text-center md:mb-12">
    <h2 className="text-2xl font-black text-stone-900 dark:text-stone-50 md:text-3xl">{tx(title, ar)}</h2>
    {subtitle ? (
      <p className="mt-3 text-base text-stone-500 dark:text-stone-400 md:text-lg">{tx(subtitle, ar)}</p>
    ) : null}
  </FadeIn>
);

// ── Testimonials ──────────────────────────────────────────────────────
export const TeacherTestimonials: React.FC<{ isAr: boolean }> = ({ isAr: ar }) => (
  <section className="relative py-12 md:py-16" aria-labelledby="teacher-testimonials-title">
    <div className="mx-auto max-w-6xl px-6 md:px-10">
      <SectionHeading title={testimonials.title} subtitle={testimonials.subtitle} isAr={ar} />
      <div className="grid gap-5 md:grid-cols-3">
        {testimonials.items.map((item, i) => (
          <FadeIn key={item.name.ar} delay={i * 0.08}>
            <figure className="flex h-full flex-col rounded-2xl border border-amber-200/70 bg-white/80 p-6 shadow-sm backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-amber-900/10 dark:border-amber-900/40 dark:bg-stone-800/70 dark:hover:shadow-amber-950/30">
              <Quote className="mb-3 h-7 w-7 text-amber-500/60 dark:text-amber-400/60" aria-hidden="true" />
              <blockquote className="flex-1 text-[15px] leading-relaxed text-stone-600 dark:text-stone-300">
                {tx(item.quote, ar)}
              </blockquote>
              <figcaption className="mt-4 border-t border-amber-100 pt-3 text-sm font-bold text-amber-800 dark:border-amber-900/40 dark:text-amber-300">
                {tx(item.name, ar)}
              </figcaption>
            </figure>
          </FadeIn>
        ))}
      </div>
    </div>
  </section>
);

// ── Follow section — ONE facebook button ─────────────────────────────
interface TeacherFollowProps {
  facebookUrl: string | null;
  otherLinks: SocialLink[];
  isAr: boolean;
}

export const TeacherFollow: React.FC<TeacherFollowProps> = ({ facebookUrl, otherLinks, isAr: ar }) => (
  <section className="relative py-12 md:py-16" aria-labelledby="teacher-follow-title">
    <div className="mx-auto max-w-6xl px-6 md:px-10">
      <FadeIn>
        <div className="relative overflow-hidden rounded-3xl border border-amber-200/70 bg-gradient-to-br from-white via-amber-50/60 to-orange-50/50 p-8 text-center shadow-sm backdrop-blur dark:border-amber-900/40 dark:from-stone-800/80 dark:via-stone-800/60 dark:to-stone-900/60 md:p-12">
          <div
            className="absolute -top-16 -end-16 h-48 w-48 rounded-full bg-amber-300/20 blur-2xl dark:bg-amber-500/10"
            aria-hidden="true"
          />
          <h2 id="teacher-follow-title" className="relative text-2xl font-black text-stone-900 dark:text-stone-50 md:text-3xl">
            {tx(follow.title, ar)}
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-base text-stone-500 dark:text-stone-400 md:text-lg">
            {tx(follow.desc, ar)}
          </p>

          <div className="relative mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
            {facebookUrl ? (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#1877F2] px-8 py-3.5 text-base font-bold text-white shadow-lg shadow-[#1877F2]/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#1877F2]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2"
              >
                <FacebookIcon className="h-5 w-5" />
                {tx(follow.button, ar)}
              </a>
            ) : null}
            {otherLinks.length > 0 ? (
              <div className="flex items-center gap-2">
                {otherLinks.map((link) => (
                  <SocialIconButton key={`${link.platform}-${link.url}`} link={link} />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </FadeIn>
    </div>
  </section>
);

// ── Final CTA ────────────────────────────────────────────────────────
export const TeacherCta: React.FC<{ isAr: boolean }> = ({ isAr: ar }) => (
  <section className="relative pb-16 pt-4 md:pb-24" aria-labelledby="teacher-cta-title">
    <div className="mx-auto max-w-4xl px-6 md:px-10">
      <FadeIn>
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 px-6 py-12 text-center shadow-2xl shadow-amber-900/25 dark:shadow-amber-950/40 md:px-12 md:py-16">
          {/* decorative circles */}
          <div className="absolute -top-10 -start-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
          <div className="absolute -bottom-14 -end-14 h-52 w-52 rounded-full bg-white/10" aria-hidden="true" />

          <h2 id="teacher-cta-title" className="relative text-2xl font-black text-white md:text-4xl">
            {tx(cta.title, ar)}
          </h2>
          <p className="relative mx-auto mt-4 max-w-xl text-base text-white/85 md:text-lg">
            {tx(cta.desc, ar)}
          </p>

          <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/signup"
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-8 text-base font-black text-amber-700 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-amber-600"
            >
              {tx(cta.primary, ar)}
              <ArrowLeft className="h-5 w-5 rtl:rotate-180" aria-hidden="true" />
            </Link>
            <Link
              to="/courses"
              className="inline-flex h-12 items-center gap-2 rounded-xl border-2 border-white/60 px-8 text-base font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
              {tx(cta.secondary, ar)}
            </Link>
          </div>
        </div>
      </FadeIn>
    </div>
  </section>
);
