import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useTeacherProfile } from '../hooks/useTeacherProfile';
import { supabase } from '../lib/supabase';
import { Users, Clock, GraduationCap, BookOpen } from 'lucide-react';
import AuraMark from '../components/AuraMark';
import TeacherBackdrop from '../components/teacher/TeacherBackdrop';
import TeacherHero from '../components/teacher/TeacherHero';
import TeacherStats from '../components/teacher/TeacherStats';
import TeacherAbout from '../components/teacher/TeacherAbout';
import TeacherFeatures, { type LatestItem } from '../components/teacher/TeacherFeatures';
import { TeacherTestimonials, TeacherFollow, TeacherCta } from '../components/teacher/TeacherSocial';
import { teacherContent, pick } from '../lib/teacherContent';
import type { SocialLink } from '../lib/teacherProfile';

interface ContentItem {
  id: string;
  title: string;
  kind: 'video' | 'news';
  url?: string | null;
  created_at?: string;
}

const C = teacherContent;

export default function TeacherPage() {
  const { t, language } = useLanguage();
  const { profile, stats, loading } = useTeacherProfile();
  const [content, setContent] = useState<ContentItem[]>([]);
  const [photoFailed, setPhotoFailed] = useState(false);

  const isAr = language === 'ar';
  const tx = (x: { ar: string; en: string }) => pick(x, isAr);

  const name = profile?.display_name || 'Mr Mido';
  const tagline = isAr ? profile?.tagline_ar : profile?.tagline_en;
  const bio = isAr ? profile?.bio_ar : profile?.bio_en;
  const message = isAr ? profile?.message_ar : profile?.message_en;
  const photo = profile?.photo_url || profile?.avatar_url || null;
  const facebook = profile?.social_links?.find((l) => l.platform === 'facebook' && l.url);
  const otherLinks: SocialLink[] = (profile?.social_links || []).filter(
    (l) => l.platform !== 'facebook' && l.url
  );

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

  const latestItems: LatestItem[] = content.map((item) => ({
    id: `${item.kind}-${item.id}`,
    title: item.title,
    url: item.url ?? null,
  }));

  // Stats: real values only — missing/failed data renders as "—", never a placeholder.
  const statItems = [
    { icon: Users, label: tx(C.stats.studentsLabel), value: stats?.students ?? null },
    {
      icon: Clock,
      label: tx(C.stats.experienceLabel),
      value: profile?.experience_years ?? null,
    },
    {
      icon: GraduationCap,
      label: tx(C.stats.coursesLabel),
      value: stats?.courses ?? null,
    },
    {
      icon: BookOpen,
      label: tx(C.stats.lessonsLabel),
      value: stats ? (stats.videos ?? 0) + (stats.summaries ?? 0) : null,
    },
  ];

  const resolvedBio = bio || tx(C.about.fallbackBio);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <main className="relative w-full overflow-hidden font-cairo" dir={isAr ? 'rtl' : 'ltr'}>
      <TeacherBackdrop />

      <div className="relative">
        <TeacherHero
          name={name}
          photo={photo}
          photoFailed={photoFailed}
          onPhotoError={() => setPhotoFailed(true)}
          role={C.hero.role}
          intro={C.hero.intro}
          tagline={tagline}
          startLearning={C.hero.startLearning}
          followFacebook={C.hero.followFacebook}
          floatingBadge={C.hero.floatingBadge}
          facebookUrl={facebook?.url ?? null}
          isAr={isAr}
        />

        <TeacherStats title={t('teacher.statsTitle')} items={statItems} />

        <TeacherAbout
          title={C.about.title}
          bio={resolvedBio}
          wordTitle={C.about.wordTitle}
          message={message}
          isAr={isAr}
        />

        <TeacherFeatures isAr={isAr} latestItems={latestItems} />

        <TeacherTestimonials isAr={isAr} />

        <TeacherFollow
          facebookUrl={facebook?.url ?? null}
          otherLinks={otherLinks}
          isAr={isAr}
        />

        {/* ── AURAAI PROMO — uses the platform's own AuraMark icon ── */}
        <section className="aura-theme relative mx-auto w-full max-w-6xl px-6 pb-10 md:px-10">
          <Link
            to="/aura"
            className="group flex items-center gap-4 rounded-3xl border border-[var(--aura-card-border)] bg-[var(--aura-card)] p-5 shadow-sm dark:shadow-none transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:hover:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aura-ring)] sm:gap-5 sm:p-6"
          >
            <span
              role="img"
              aria-label="AuraAI"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--aura-accent-line)] bg-[var(--aura-accent-soft)] transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none sm:h-14 sm:w-14"
            >
              <AuraMark className="h-6 w-6 sm:h-7 sm:w-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-[var(--aura-text)]">{t('teacher.auraPromoTitle')}</span>
              <span className="mt-0.5 block text-sm text-[var(--aura-muted)]">{t('teacher.auraPromoDesc')}</span>
            </span>
            <span
              className="hidden shrink-0 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-md dark:shadow-none transition-colors group-hover:opacity-90 sm:inline-flex"
              style={{ backgroundColor: 'var(--aura-accent-strong)' }}
            >
              {t('teacher.startNow')}
            </span>
          </Link>
        </section>

        <TeacherCta isAr={isAr} />
      </div>
    </main>
  );
}
