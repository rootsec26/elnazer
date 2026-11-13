import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import {
  TeacherAvatar,
  TeacherIdentityCard,
  useTeacherHeaderData,
} from './TeacherHeaderWidget';
import { VerifiedBadge } from './TeacherIdentity';

/** Featured Home card: circular teacher photo + "Mr Mido" + verified badge.
 *  Clicking opens a modal rendering the SAME expanded identity card used by
 *  the header hover widget (TeacherIdentityCard) — no duplicated content. */
export function TeacherHomeCard() {
  const { t } = useLanguage();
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
        className="group mx-auto flex cursor-pointer items-center gap-3 rounded-full border border-amber-200/70 bg-card/90 py-2 pl-2 pr-5 shadow-md backdrop-blur transition-all duration-200 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 motion-reduce:transition-none dark:border-amber-500/30"
      >
        <TeacherAvatar photo={data.photo} name={data.name} size="lg" />
        <span className="flex items-center gap-1.5">
          <span dir="ltr" className="text-base font-extrabold text-foreground">{data.name}</span>
          <VerifiedBadge className="w-5 h-5" />
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={data.name}
            className="relative w-full max-w-xs rounded-2xl border border-border bg-popover p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('aria.closeMenu')}
              className="absolute end-2 top-2 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            >
              <X className="h-4 w-4" />
            </button>
            <TeacherIdentityCard data={data} />
          </div>
        </div>
      )}
    </>
  );
}
