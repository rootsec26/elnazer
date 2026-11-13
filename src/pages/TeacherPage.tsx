import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '../contexts/LanguageContext';
import { useTeacherProfile } from '../hooks/useTeacherProfile';
import { VerifiedSeal, FacebookIcon, SocialIconButton } from '../components/TeacherIdentity';
import { supabase } from '../lib/supabase';
import {
  Sparkles, Play, Newspaper, User, Users, GraduationCap,
  HelpCircle, BookOpen,
} from 'lucide-react';
import type { TeacherStats } from '../lib/teacherProfile';

interface ContentItem {
  id: string;
  title: string;
  kind: 'video' | 'news';
  url?: string | null;
  created_at?: string;
}

function useCountUp(target: number, duration = 1200) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (reduce || target <= 0) { setValue(target); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);
  return { ref, value };
}

const STAT_META: { key: keyof TeacherStats; labelKey: string; icon: React.ElementType }[] = [
  { key: 'students',  labelKey: 'teacher.statStudents',  icon: Users },
  { key: 'videos',    labelKey: 'teacher.statVideos',    icon: Play },
  { key: 'courses',   labelKey: 'teacher.statCourses',   icon: GraduationCap },
  { key: 'quizzes',   labelKey: 'teacher.statQuizzes',   icon: HelpCircle },
  { key: 'news',      labelKey: 'teacher.statNews',      icon: Newspaper },
  { key: 'summaries', labelKey: 'teacher.statSummaries', icon: BookOpen },
];

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: React.ElementType }) {
  const { ref, value: display } = useCountUp(value);
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-amber-200/70 bg-white/70 px-4 py-4 shadow-sm backdrop-blur transition-shadow hover:shadow-md dark:border-amber-500/25 dark:bg-gray-900/60">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span ref={ref} className="block text-2xl font-black text-amber-600 dark:text-amber-300 tabular-nums">{display}</span>
        <span className="block truncate text-xs font-semibold text-gray-600 dark:text-gray-300">{label}</span>
      </span>
    </div>
  );
}

export default function TeacherPage() {
  const { t, language } = useLanguage();
  const { profile, stats, loading } = useTeacherProfile();
  const [content, setContent] = useState<ContentItem[]>([]);
  const [photoFailed, setPhotoFailed] = useState(false);
  const reduceMotion = useReducedMotion();

  const isAr = language === 'ar';
  const name = profile?.display_name || 'Mr Mido';
  const tagline = isAr ? profile?.tagline_ar : profile?.tagline_en;
  const bio = isAr ? profile?.bio_ar : profile?.bio_en;
  const message = isAr ? profile?.message_ar : profile?.message_en;
  const photo = profile?.photo_url || profile?.avatar_url || null;
  const facebook = profile?.social_links?.find((l) => l.platform === 'facebook' && l.url);

  useEffect(() => {
    document.title = `${name} | ${t('teacher.pageTitle')}`;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', t('teacher.metaDescription'));
  }, [name, t]);

  useEffect(() => {
    (async () => {
      const items: ContentItem[] = [];
      try {
        const { data: vids } = await supabase
          .from('course_videos')
          .select('id, title, video_url, created_at')
          .order('created_at', { ascending: false })
          .limit(4);
        (vids || []).forEach((v: any) => items.push({ id: v.id, title: v.title, kind: 'video', url: v.video_url, created_at: v.created_at }));
      } catch { /* table may be restricted */ }
      try {
        const { data: news } = await supabase
          .from('news')
          .select('id, title, created_at')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(2);
        (news || []).forEach((n: any) => items.push({ id: n.id, title: n.title, kind: 'news', created_at: n.created_at }));
      } catch { /* ignore */ }
      items.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setContent(items.slice(0, 6));
    })();
  }, []);

  const visibleStats = profile?.show_stats !== false && stats
    ? STAT_META.map(({ key, labelKey, icon }) => ({ label: t(labelKey as any), value: stats[key] || 0, icon }))
        .filter((s) => s.value > 0)
    : [];

  const hasContent =
    !!bio || !!message || !!tagline || visibleStats.length > 0 ||
    (profile?.social_links?.length || 0) > 0 || content.length > 0 || !!profile?.experience_years;

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  const fadeUp = {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.55, ease: 'easeOut' as const },
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:py-14" dir={isAr ? 'rtl' : 'ltr'}>
      {/* ── HERO ─────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-14">
        {/* Content — right column in RTL */}
        <motion.div
          {...fadeUp}
          className="order-2 text-center lg:order-1 lg:text-start"
        >
          <div className="flex items-center justify-center gap-2 lg:justify-start">
            <h1 className="text-5xl font-black tracking-tight text-amber-950 dark:text-amber-200 lg:text-6xl">
              <span dir="ltr">{name}</span>
            </h1>
            <VerifiedSeal className="h-10 w-10 drop-shadow-[0_0_6px_rgba(29,155,240,0.55)]" />
          </div>
          <p className="mt-3 text-sm font-bold text-amber-600 dark:text-amber-400 lg:text-base">
            {t('teacher.roleLine')}
          </p>
          {tagline && (
            <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-gray-600 dark:text-gray-300 lg:mx-0">
              {tagline}
            </p>
          )}
          {facebook && (
            <a
              href={facebook.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1877F2] px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#1877F2]/30 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#166fe5] hover:shadow-xl hover:shadow-[#1877F2]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 motion-reduce:transition-none"
            >
              <FacebookIcon className="h-5 w-5" />
              <span dir="ltr">Facebook</span>
            </a>
          )}
        </motion.div>

        {/* Photo — left column in RTL, on top on mobile */}
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1, ease: 'easeOut' }}
          className="order-1 flex justify-center lg:order-2"
        >
          <motion.div
            animate={reduceMotion ? {} : { y: [0, -8, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            className="relative"
          >
            {/* amber glow + decorative blob behind */}
            <div className="absolute -inset-6 rounded-[3rem] bg-amber-300/25 blur-2xl dark:bg-amber-500/15" aria-hidden="true" />
            <div className="absolute -end-8 -top-8 h-32 w-32 rounded-full bg-amber-200/50 blur-2xl dark:bg-amber-500/10" aria-hidden="true" />
            {/* gradient frame */}
            <div className="relative rounded-[2rem] bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 p-1.5 shadow-2xl shadow-amber-500/20">
              <div className="h-[260px] w-[260px] overflow-hidden rounded-[calc(2rem-6px)] bg-gradient-to-br from-amber-100 to-amber-200 sm:h-[380px] sm:w-[380px] lg:h-[440px] lg:w-[440px] dark:from-gray-800 dark:to-gray-900">
                {photo && !photoFailed ? (
                  <img
                    src={photo}
                    alt={name}
                    width={440}
                    height={440}
                    className="h-full w-full object-cover object-[50%_30%]"
                    onError={() => setPhotoFailed(true)}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <User className="h-20 w-20 text-amber-500/50" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      </section>

      {!hasContent && (
        <p className="mt-12 rounded-2xl border border-dashed border-gray-300 p-8 text-center text-gray-500 dark:border-gray-600 dark:text-gray-400">
          {t('teacher.emptyState')}
        </p>
      )}

      {/* ── STATS ────────────────────────────────────────────── */}
      {visibleStats.length > 0 && (
        <section className="mt-14" aria-label={t('teacher.statsTitle')}>
          <div className="mb-5 flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-400" aria-hidden="true" />
            <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.statsTitle')}</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {visibleStats.map((s) => (
              <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} />
            ))}
          </div>
        </section>
      )}

      {/* ── ABOUT ────────────────────────────────────────────── */}
      {(bio || profile?.experience_years) && (
        <section className="mt-12">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-400" aria-hidden="true" />
            <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.aboutTitle')}</h2>
          </div>
          <div className="rounded-3xl border border-amber-200/60 bg-white/70 p-6 backdrop-blur dark:border-amber-500/25 dark:bg-gray-900/60">
            {bio && <p className="whitespace-pre-line leading-relaxed text-gray-700 dark:text-gray-200">{bio}</p>}
            {!!profile?.experience_years && (
              <p className="mt-4 text-sm font-bold text-amber-700 dark:text-amber-300">
                {t('teacher.experience')}: {profile.experience_years} {t('teacher.years')}
              </p>
            )}
          </div>
        </section>
      )}

      {/* ── WORD FROM MR MIDO ────────────────────────────────── */}
      {message && (
        <section className="mt-12">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-400" aria-hidden="true" />
            <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.wordTitle')}</h2>
          </div>
          <figure className="rounded-3xl border-r-4 border-amber-400 bg-amber-50/70 p-6 dark:border-amber-500/50 dark:bg-amber-950/20">
            <blockquote className="whitespace-pre-line leading-relaxed text-gray-700 dark:text-gray-200">{message}</blockquote>
          </figure>
        </section>
      )}

      {/* ── LATEST CONTENT ───────────────────────────────────── */}
      {content.length > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-400" aria-hidden="true" />
            <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.latestTitle')}</h2>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {content.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white/70 p-4 dark:border-gray-700 dark:bg-gray-900/60">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                  {item.kind === 'video' ? <Play className="h-5 w-5" /> : <Newspaper className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-gray-800 dark:text-gray-100">{item.title}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{t(item.kind === 'video' ? 'teacher.kindVideo' : 'teacher.kindNews')}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── FOLLOW ───────────────────────────────────────────── */}
      {(profile?.social_links?.length || 0) > 0 && (
        <section className="mt-12">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-amber-500 to-amber-400" aria-hidden="true" />
            <h2 className="text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.followTitle')}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {profile!.social_links.map((l, i) =>
              l.platform === 'facebook' ? (
                <a
                  key={i}
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1877F2] px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#1877F2]/30 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#166fe5] hover:shadow-xl hover:shadow-[#1877F2]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  <FacebookIcon className="h-5 w-5" />
                  <span>{language === 'ar' ? 'فيسبوك' : 'Facebook'}</span>
                </a>
              ) : (
                <SocialIconButton key={i} link={l} />
              )
            )}
          </div>
        </section>
      )}

      {/* ── AURAAI PROMO ─────────────────────────────────────── */}
      <section className="mt-14">
        <Link
          to="/aura"
          className="group flex items-center gap-4 rounded-3xl border border-violet-200/70 bg-gradient-to-r from-violet-50 via-indigo-50/60 to-purple-50 p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-violet-500/30 dark:from-violet-950/40 dark:via-indigo-950/30 dark:to-purple-950/40 sm:p-7"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white shadow-lg shadow-violet-500/30 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none">
            <Sparkles className="h-7 w-7" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-violet-900 dark:text-violet-200">{t('teacher.auraPromoTitle')}</span>
            <span className="mt-0.5 block text-sm text-violet-700/80 dark:text-violet-300/80">{t('teacher.auraPromoDesc')}</span>
          </span>
          <span className="hidden shrink-0 rounded-full bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-violet-500/30 transition-colors group-hover:bg-violet-700 sm:inline-flex">
            {t('teacher.startNow')}
          </span>
        </Link>
      </section>
    </main>
  );
}
