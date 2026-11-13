import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTeacherProfile } from '../hooks/useTeacherProfile';
import { VerifiedBadge, FacebookIcon, SocialIconButton } from '../components/TeacherIdentity';
import { supabase } from '../lib/supabase';
import { Sparkles, Play, Newspaper, User } from 'lucide-react';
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
  useEffect(() => {
    const el = ref.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  }, [target, duration]);
  return { ref, value };
}

function StatCard({ label, value }: { label: string; value: number }) {
  const { ref, value: display } = useCountUp(value);
  return (
    <div className="rounded-2xl border border-amber-200/60 dark:border-amber-500/20 bg-white/70 dark:bg-gray-900/60 backdrop-blur px-4 py-5 text-center">
      <span ref={ref} className="block text-3xl font-black text-amber-600 dark:text-amber-300 tabular-nums">{display}</span>
      <span className="mt-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">{label}</span>
    </div>
  );
}

const STAT_KEYS: { key: keyof TeacherStats; labelKey: string }[] = [
  { key: 'students', labelKey: 'teacher.statStudents' },
  { key: 'videos',   labelKey: 'teacher.statVideos' },
  { key: 'courses',  labelKey: 'teacher.statCourses' },
  { key: 'quizzes',  labelKey: 'teacher.statQuizzes' },
  { key: 'news',     labelKey: 'teacher.statNews' },
  { key: 'summaries',labelKey: 'teacher.statSummaries' },
];

export default function TeacherPage() {
  const { t, language } = useLanguage();
  const { profile, stats, loading } = useTeacherProfile();
  const [content, setContent] = useState<ContentItem[]>([]);
  const [photoFailed, setPhotoFailed] = useState(false);

  const isAr = language === 'ar';
  const name = profile?.display_name || 'Mr Mido';
  const tagline = isAr ? profile?.tagline_ar : profile?.tagline_en;
  const bio = isAr ? profile?.bio_ar : profile?.bio_en;
  const message = isAr ? profile?.message_ar : profile?.message_en;
  const photo = profile?.photo_url || profile?.avatar_url || null;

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
    ? STAT_KEYS.map(({ key, labelKey }) => ({ label: t(labelKey as any), value: stats[key] || 0 }))
        .filter((s) => s.value > 0)
    : [];

  const hasContent =
    !!bio || !!message || !!tagline || visibleStats.length > 0 ||
    (profile?.social_links?.length || 0) > 0 || content.length > 0 || !!profile?.experience_years;

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:py-14" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="flex flex-col sm:flex-row items-center gap-6 text-center sm:text-start">
        <div className="relative h-28 w-28 sm:h-36 sm:w-36 shrink-0 overflow-hidden rounded-3xl border-2 border-amber-400/50 bg-gradient-to-br from-amber-100 to-amber-200 dark:from-gray-800 dark:to-gray-900 shadow-lg">
          {photo && !photoFailed ? (
            <img
              src={photo}
              alt={name}
              width={144}
              height={144}
              className="h-full w-full object-cover"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <User className="h-14 w-14 text-amber-500/50" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <h1 className="text-3xl sm:text-4xl font-black text-amber-950 dark:text-amber-200">
              <span dir="ltr">{name}</span>
            </h1>
            <VerifiedBadge className="w-6 h-6" />
          </div>
          {tagline && <p className="mt-2 text-base text-gray-600 dark:text-gray-300">{tagline}</p>}
        </div>
      </header>

      {!hasContent && (
        <p className="mt-10 rounded-2xl border border-dashed border-gray-300 dark:border-gray-600 p-8 text-center text-gray-500 dark:text-gray-400">
          {t('teacher.emptyState')}
        </p>
      )}

      {/* Stats */}
      {visibleStats.length > 0 && (
        <section className="mt-10" aria-label={t('teacher.statsTitle')}>
          <h2 className="mb-4 text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.statsTitle')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {visibleStats.map((s) => <StatCard key={s.label} label={s.label} value={s.value} />)}
          </div>
        </section>
      )}

      {/* About */}
      {(bio || profile?.experience_years) && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.aboutTitle')}</h2>
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/60 p-5">
            {bio && <p className="whitespace-pre-line text-gray-700 dark:text-gray-200 leading-relaxed">{bio}</p>}
            {!!profile?.experience_years && (
              <p className="mt-3 text-sm font-semibold text-amber-700 dark:text-amber-300">
                {t('teacher.experience')}: {profile.experience_years} {t('teacher.years')}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Word from Mr Mido */}
      {message && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.wordTitle')}</h2>
          <figure className="rounded-2xl border-r-4 border-amber-400 bg-amber-50/70 dark:bg-amber-950/20 p-5">
            <blockquote className="whitespace-pre-line text-gray-700 dark:text-gray-200 leading-relaxed">{message}</blockquote>
          </figure>
        </section>
      )}

      {/* Latest content */}
      {content.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.latestTitle')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {content.map((item) => (
              <li key={`${item.kind}-${item.id}`} className="flex items-center gap-3 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-900/60 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300">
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

      {/* Social links */}
      {(profile?.social_links?.length || 0) > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold text-amber-900 dark:text-amber-200">{t('teacher.followTitle')}</h2>
          <div className="flex flex-wrap gap-3">
            {profile!.social_links.map((l, i) => <SocialIconButton key={i} link={l} />)}
          </div>
        </section>
      )}

      {/* AuraAI promo */}
      <section className="mt-12">
        <a
          href="/aura"
          className="flex items-center gap-4 rounded-2xl border border-violet-300/60 dark:border-violet-500/30 bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/40 dark:to-indigo-950/40 p-5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 transition-shadow"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-600 text-white">
            <Sparkles className="h-6 w-6" />
          </span>
          <span>
            <span className="block font-bold text-violet-900 dark:text-violet-200">{t('teacher.auraPromoTitle')}</span>
            <span className="block text-sm text-violet-700/80 dark:text-violet-300/80">{t('teacher.auraPromoDesc')}</span>
          </span>
        </a>
      </section>
    </main>
  );
}
