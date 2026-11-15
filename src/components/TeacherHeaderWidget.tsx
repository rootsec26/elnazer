import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import { VerifiedBadge, FacebookIcon } from './TeacherIdentity';
import { parseSocialLinks, type SocialLink } from '../lib/teacherProfile';

const OPEN_DELAY = 100;   // ms hover-intent before expanding
const CLOSE_DELAY = 150;  // ms grace period before collapsing

export interface TeacherHeaderData {
  name: string;
  tagline: string | null;
  photo: string | null;
  facebookUrl: string | null;
}

export function useTeacherHeaderData(): { data: TeacherHeaderData | null; loading: boolean } {
  const { language } = useLanguage();
  const [data, setData] = useState<TeacherHeaderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data: row } = await supabase
          .from('teacher_profile')
          .select('display_name, tagline_ar, tagline_en, photo_url, avatar_url, social_links')
          .limit(1)
          .maybeSingle();
        if (cancelled) return;
        if (row) {
          const r = row as Record<string, unknown>;
          const links: SocialLink[] = parseSocialLinks(r.social_links);
          const fb = links.find((l) => l.platform === 'facebook');
          setData({
            name: String(r.display_name || 'Mr Mido'),
            tagline: language === 'ar'
              ? (r.tagline_ar as string | null)
              : (r.tagline_en as string | null),
            photo: (r.photo_url as string | null) || (r.avatar_url as string | null) || null,
            facebookUrl: fb?.url || null,
          });
        }
      } catch {
        // Widget degrades to nothing rather than breaking the header.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [language]);

  return { data, loading };
}

export function TeacherAvatar({
  photo,
  name,
  size = 'md',
}: {
  photo: string | null;
  name: string;
  size?: 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'lg' ? 'h-12 w-12' : 'h-9 w-9';
  return (
    <span className={`relative inline-flex shrink-0 ${dim}`}>
      {photo && !failed ? (
        <img
          src={photo}
          alt={name}
          width={size === 'lg' ? 48 : 36}
          height={size === 'lg' ? 48 : 36}
          className={`${dim} rounded-full object-cover border border-amber-300/60 dark:border-amber-500/40 bg-amber-100 dark:bg-gray-800`}
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`${dim} rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-amber-950 font-black text-sm`} aria-hidden="true">
          {name.trim().charAt(0) || 'M'}
        </span>
      )}
    </span>
  );
}

/** Shared expanded-card content: avatar+name+badge (links /teacher),
 *  tagline, and the labeled Facebook button. Used by the header hover
 *  overlay AND the Home featured card modal — single source of truth. */
export function TeacherIdentityCard({ data }: { data: TeacherHeaderData }) {
  const { t } = useLanguage();
  const fbLabel = t('teacher.facebookAria');
  return (
    <>
      <Link
        to="/teacher"
        className="flex items-center gap-2 rounded-xl p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40"
      >
        <TeacherAvatar photo={data.photo} name={data.name} size="lg" />
        <span className="min-w-0">
          <span className="flex items-center gap-1">
            <span dir="ltr" className="truncate text-sm font-extrabold text-foreground">{data.name}</span>
            <VerifiedBadge className="w-4 h-4" />
          </span>
          <span className="block truncate text-[11px] font-semibold text-muted-foreground">
            {t('teacher.officialAccount')}
          </span>
        </span>
      </Link>
      {data.tagline && (
        <p className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">{data.tagline}</p>
      )}
      {data.facebookUrl && (
        <a
          href={data.facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={fbLabel}
          className="mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-xl bg-[#1877F2] px-3 text-sm font-bold text-white hover:bg-[#166fe5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 transition-colors motion-reduce:transition-none"
        >
          <FacebookIcon className="w-4 h-4 shrink-0" />
          <span dir="ltr">Facebook</span>
        </a>
      )}
    </>
  );
}

/** Collapsed header pill: avatar+verified badge + Facebook icon.
 *  Expands on hover / focus-within into an overlay card (no layout shift). */
export function TeacherHeaderWidget() {
  const { t } = useLanguage();
  const { data, loading } = useTeacherHeaderData();
  const [open, setOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };

  const scheduleOpen = () => {
    clearTimers();
    openTimer.current = setTimeout(() => setOpen(true), OPEN_DELAY);
  };
  const scheduleClose = () => {
    clearTimers();
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };
  const handleBlur = (e: React.FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) scheduleClose();
  };

  useEffect(() => () => clearTimers(), []);

  if (loading) {
    return (
      <div className="hidden lg:flex items-center gap-2" aria-hidden="true">
        <div className="h-11 w-11 animate-pulse rounded-full bg-muted" />
        <div className="h-11 w-11 animate-pulse rounded-full bg-muted" />
      </div>
    );
  }
  if (!data) return null;

  const fbLabel = t('teacher.facebookAria');

  return (
    <div
      className="relative hidden lg:block"
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
      onFocus={scheduleOpen}
      onBlur={handleBlur}
    >
      <div
        role="group"
        aria-label={t('teacher.widgetAria')}
        className="flex items-center gap-1.5 rounded-full border border-border bg-card/80 backdrop-blur px-1.5 py-1 shadow-sm dark:shadow-none"
      >
        <Link
          to="/teacher"
          aria-label={t('teacher.openProfile')}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40"
        >
          <TeacherAvatar photo={data.photo} name={data.name} />
        </Link>
        {data.facebookUrl && (
          <a
            href={data.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={fbLabel}
            title={fbLabel}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#1877F2] text-white hover:bg-[#166fe5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 transition-colors motion-reduce:transition-none"
          >
            <FacebookIcon className="w-5 h-5" />
          </a>
        )}
      </div>

      {/* Expanded overlay card — absolute so the header never reflows */}
      <div
        aria-hidden={!open}
        className={`absolute end-0 top-full z-[60] mt-2 w-60 origin-top rounded-2xl border border-border bg-popover p-3 shadow-xl transition-all duration-200 motion-reduce:transition-none ${
          open
            ? 'visible translate-y-0 opacity-100'
            : 'invisible -translate-y-1 opacity-0 pointer-events-none'
        }`}
      >
        <TeacherIdentityCard data={data} />
      </div>
    </div>
  );
}

/** Always-expanded variant for the mobile drawer (no hover on touch). */
export function TeacherHeaderWidgetDrawer({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useLanguage();
  const { data, loading } = useTeacherHeaderData();

  if (loading) {
    return <div className="h-14 animate-pulse rounded-2xl bg-muted" aria-hidden="true" />;
  }
  if (!data) return null;

  const tagline = data.tagline;
  const fb = data.facebookUrl;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <Link to="/teacher" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:focus-visible:ring-amber-400/40">
        <TeacherAvatar photo={data.photo} name={data.name} size="lg" />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span dir="ltr" className="truncate text-base font-extrabold text-foreground">{data.name}</span>
            <VerifiedBadge className="w-5 h-5" />
          </span>
          <span className="block text-xs font-semibold text-muted-foreground">
            {t('teacher.officialAccount')}
          </span>
          {tagline && <span className="mt-0.5 block truncate text-xs text-muted-foreground/80">{tagline}</span>}
        </span>
      </Link>
      {fb && (
        <a
          href={fb}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('teacher.facebookAria')}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-white hover:bg-[#166fe5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 transition-colors motion-reduce:transition-none"
        >
          <FacebookIcon className="w-5 h-5" />
        </a>
      )}
    </div>
  );
}
