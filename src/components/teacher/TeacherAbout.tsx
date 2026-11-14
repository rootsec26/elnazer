import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Quote } from 'lucide-react';
import { pick, type LocalizedText } from '../../lib/teacherContent';

interface TeacherAboutProps {
  title: LocalizedText;
  bio: string; // already resolved (DB bio or fallback passed by page)
  wordTitle: LocalizedText;
  message: string | null; // "كلمة من Mr Mido" from DB, null hides the card
  isAr: boolean;
}

const TeacherAbout: React.FC<TeacherAboutProps> = ({ title, bio, wordTitle, message, isAr }) => {
  const reduce = useReducedMotion();

  return (
    <section className="relative py-12 md:py-16" aria-labelledby="teacher-about-title">
      <div className="mx-auto max-w-6xl px-6 md:px-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* Bio */}
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="rounded-3xl border border-amber-200/70 bg-white/80 p-7 shadow-sm backdrop-blur dark:border-amber-900/40 dark:bg-stone-800/70 md:p-9"
          >
            <h2 id="teacher-about-title" className="mb-5 text-2xl font-black text-stone-900 dark:text-stone-50 md:text-3xl">
              {pick(title, isAr)}
            </h2>
            <p className="text-lg leading-loose text-stone-600 dark:text-stone-300">{bio}</p>
          </motion.div>

          {/* Word from the teacher */}
          {message ? (
            <motion.figure
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: 0.1, ease: 'easeOut' }}
              className="relative flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 p-7 text-white shadow-lg shadow-amber-900/20 dark:shadow-amber-950/40 md:p-9"
            >
              <Quote className="h-9 w-9 text-white/40" aria-hidden="true" />
              <blockquote className="my-5 text-lg font-semibold leading-relaxed">{message}</blockquote>
              <figcaption className="text-sm font-bold text-white/85">— {pick(wordTitle, isAr)}</figcaption>
            </motion.figure>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default TeacherAbout;
