import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ArrowRight } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  TeacherAvatar,
  useTeacherHeaderData,
} from './TeacherHeaderWidget';
import { VerifiedSeal, SocialIconButton } from './TeacherIdentity';
import { useTeacherProfile } from '../hooks/useTeacherProfile';
import type { TeacherProfile } from '../lib/teacherProfile';

/** Featured Home card: circular teacher photo + "Mr Mido" + scalloped
 *  verified seal. Clicking opens a modal with a large photo and the
 *  teacher's profile data (same DB row as the header widget). */
export function TeacherHomeCard() {
  const { t, language, dir } = useLanguage();
  const { data, loading } = useTeacherHeaderData();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (loading) {
    return <div className="mx-auto h-24 w-56 animate-pulse rounded-3xl bg-muted" aria-hidden="true" />;
  }
  if (!data) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('teacher.widgetAria')}
        className="group mx-auto flex cursor-pointer items-center gap-3 rounded-full border border-amber-200/70 bg-card/90 py-2 pl-2 pr-5 shadow-md dark:shadow-none backdrop-blur transition-all duration-200 hover:-translate-y-1 hover:shadow-xl dark:hover:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40 motion-reduce:transition-none dark:border-amber-500/30"
      >
        <TeacherAvatar photo={data.photo} name={data.name} size="lg" />
        <span className="flex items-center gap-1.5">
          <span dir="ltr" className="text-base font-extrabold text-foreground">{data.name}</span>
          <VerifiedSeal className="h-6 w-6 drop-shadow-[0_0_5px_rgba(29,155,240,0.55)] transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none" />
        </span>
      </button>

      {open && <TeacherProfileModal name={data.name} photo={data.photo} onClose={() => setOpen(false)} dir={dir} lang={language} />}
    </>
  );
}

export function TeacherProfileModal({
  name,
  photo,
  onClose,
  dir,
  lang,
}: {
  name: string;
  photo: string | null;
  onClose: () => void;
  dir: string;
  lang: string;
}) {
  const { t } = useLanguage();
  const { profile, loading } = useTeacherProfile();
  const [photoFailed, setPhotoFailed] = useState(false);

  const p: TeacherProfile | null = profile;
  const isAr = lang === 'ar';
  const tagline = p ? (isAr ? p.tagline_ar : p.tagline_en) : null;
  const bio = p ? (isAr ? p.bio_ar : p.bio_en) : null;
  const bigPhoto = (p?.photo_url || p?.avatar_url || photo) && !photoFailed ? (p?.photo_url || p?.avatar_url || photo) : null;
  const socials = p?.social_links?.filter((l) => l.url) || [];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={name}
        className="relative w-full max-w-sm rounded-3xl border border-border bg-popover p-6 pt-8 text-center shadow-2xl dark:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('aria.closeMenu')}
          className="absolute end-3 top-3 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40"
        >
          <X className="h-4 w-4" />
        </button>

        {loading ? (
          <div className="mx-auto h-40 w-40 animate-pulse rounded-[2rem] bg-muted" aria-hidden="true" />
        ) : (
          <div className="mx-auto h-40 w-40 overflow-hidden rounded-[2rem] border-2 border-amber-300/60 bg-gradient-to-br from-amber-100 to-amber-200 shadow-lg dark:shadow-none dark:border-amber-500/40 dark:from-gray-800 dark:to-gray-900">
            {bigPhoto ? (
              <img
                src={bigPhoto}
                alt={name}
                width={160}
                height={160}
                className="h-full w-full object-cover"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <span className="text-6xl font-black text-amber-600/60 dark:text-amber-300/60" aria-hidden="true">
                  {name.trim().charAt(0) || 'M'}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-1.5">
          <span dir="ltr" className="text-xl font-black text-foreground">{name}</span>
          <VerifiedSeal className="h-6 w-6 drop-shadow-[0_0_5px_rgba(29,155,240,0.55)]" />
        </div>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">{t('teacher.officialAccount')}</p>

        {tagline && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{tagline}</p>}

        {bio && (
          <p className="mt-3 whitespace-pre-line text-start text-sm leading-relaxed text-foreground/80 line-clamp-4">{bio}</p>
        )}

        {!!p?.experience_years && (
          <p className="mt-3 text-xs font-bold text-amber-700 dark:text-amber-300">
            {t('teacher.experience')}: {p.experience_years} {t('teacher.years')}
          </p>
        )}

        {socials.length > 0 && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {socials.map((l, i) => <SocialIconButton key={i} link={l} />)}
          </div>
        )}

        <Link
          to="/teacher"
          onClick={onClose}
          className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-white transition-colors hover:bg-amber-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40"
        >
          {t('teacher.openProfile')}
          <ArrowRight className={`h-4 w-4 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
