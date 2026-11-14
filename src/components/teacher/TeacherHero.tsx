import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { GraduationCap } from 'lucide-react';
import { VerifiedSeal, FacebookIcon } from '../TeacherIdentity';
import { pick, type LocalizedText } from '../../lib/teacherContent';

interface TeacherHeroProps {
  name: string;
  photo: string | null;
  photoFailed: boolean;
  onPhotoError: () => void;
  role: LocalizedText;
  intro: LocalizedText;
  tagline?: string | null;
  startLearning: LocalizedText;
  followFacebook: LocalizedText;
  floatingBadge: LocalizedText;
  facebookUrl: string | null;
  isAr: boolean;
}

const TeacherHero: React.FC<TeacherHeroProps> = ({
  name,
  photo,
  photoFailed,
  onPhotoError,
  role,
  intro,
  tagline,
  startLearning,
  followFacebook,
  floatingBadge,
  facebookUrl,
  isAr,
}) => {
  const reduce = useReducedMotion();

  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-14 md:px-10 md:py-20">
        {/* Photo */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="relative mx-auto w-full max-w-sm"
        >
          {/* Glow behind the frame */}
          <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-amber-400/30 via-orange-400/20 to-yellow-300/30 blur-xl dark:from-amber-500/20 dark:via-orange-500/15 dark:to-yellow-600/10" />

          <div className="relative">
            {/* Gradient frame */}
            <div className="rounded-[2rem] bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 p-[3px] shadow-2xl shadow-amber-900/20 dark:shadow-amber-950/40">
              <div className="overflow-hidden rounded-[calc(2rem-3px)] bg-[#FFF9F0] dark:bg-stone-900">
                {photo && !photoFailed ? (
                  <img
                    src={photo}
                    alt={name}
                    className="aspect-[4/5] w-full object-cover"
                    onError={onPhotoError}
                  />
                ) : (
                  <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-stone-800 dark:to-stone-900">
                    <GraduationCap className="h-16 w-16 text-amber-600/60 dark:text-amber-400/60" aria-hidden="true" />
                    <span className="text-lg font-bold text-stone-500 dark:text-stone-400">{name}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Verified seal overlapping the frame */}
            <div className="absolute -bottom-4 end-4 rounded-full bg-white p-1.5 shadow-lg ring-1 ring-amber-200 dark:bg-stone-800 dark:ring-amber-900/50">
              <VerifiedSeal className="h-11 w-11" />
            </div>

            {/* Floating badge */}
            <motion.div
              animate={reduce ? undefined : { y: [0, -6, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -top-4 -start-3 rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-bold text-amber-800 shadow-md ring-1 ring-amber-200 backdrop-blur dark:bg-stone-800/90 dark:text-amber-300 dark:ring-amber-900/60"
            >
              {pick(floatingBadge, isAr)}
            </motion.div>
          </div>
        </motion.div>

        {/* Copy */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12, ease: 'easeOut' }}
          className="text-center md:text-start"
        >
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-100/80 px-4 py-1.5 text-sm font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
            {pick(role, isAr)}
          </p>

          <h1 className="text-4xl font-black leading-tight text-stone-900 dark:text-stone-50 md:text-5xl lg:text-6xl">
            {name}
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-stone-600 dark:text-stone-300 md:mx-0">
            {pick(intro, isAr)}
          </p>
          {tagline ? (
            <p className="mx-auto mt-3 max-w-xl text-base font-semibold text-amber-700 dark:text-amber-400 md:mx-0">
              {tagline}
            </p>
          ) : null}

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center md:justify-start">
            <Link
              to="/courses"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 px-7 text-base font-bold text-white shadow-lg shadow-amber-600/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-amber-600/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2 sm:w-auto"
            >
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
              {pick(startLearning, isAr)}
            </Link>

            {facebookUrl ? (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={pick(followFacebook, isAr)}
                className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border-2 border-[#1877F2]/40 bg-[#1877F2]/10 px-7 text-base font-bold text-[#1877F2] transition-all hover:-translate-y-0.5 hover:bg-[#1877F2] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 dark:border-[#4C8DFF]/50 dark:bg-[#4C8DFF]/15 dark:text-[#7FB3FF] dark:hover:bg-[#1877F2] dark:hover:text-white sm:w-auto"
              >
                <FacebookIcon className="h-5 w-5" />
                {pick(followFacebook, isAr)}
              </a>
            ) : null}
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default TeacherHero;
