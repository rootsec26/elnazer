import { useEffect, useMemo, useState } from 'react';
import { Sparkles, CalendarDays, Quote } from 'lucide-react';
import SecretRoomSubLayout from './SecretRoomSubLayout';
import { getRevealedDailySecrets, SecretDailySecret } from '../../lib/secretRoomContent';

function todayISODate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateAr(iso: string): string {
  try {
    // reveal_date is YYYY-MM-DD — parse as local date to avoid TZ shift
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('ar-EG', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
  } catch {
    return iso;
  }
}

function useCountdownToMidnight() {
  const [remaining, setRemaining] = useState('');
  useEffect(() => {
    const update = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      const diff = Math.max(0, next.getTime() - now.getTime());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setRemaining(
        `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);
  return remaining;
}

export default function SecretRoomDailyPage() {
  const [secrets, setSecrets] = useState<SecretDailySecret[] | null>(null);
  const countdown = useCountdownToMidnight();
  const today = todayISODate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const data = await getRevealedDailySecrets();
      if (!cancelled) setSecrets(data);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { todaySecret, archive } = useMemo(() => {
    const list = secrets ?? [];
    const todays = list.find(s => s.reveal_date === today) ?? null;
    const past = list.filter(s => s.reveal_date < today);
    return { todaySecret: todays, archive: past };
  }, [secrets, today]);

  return (
    <SecretRoomSubLayout title="سر اليوم" subtitle="كل يوم سر جديد بيستناك">
      {secrets === null ? (
        <div className="sr-empty"><div className="sr-spinner" /></div>
      ) : !todaySecret ? (
        <div className="sr-empty">
          <Sparkles className="h-10 w-10 text-[#c99b3f]/50" aria-hidden="true" />
          <p>لسه مفيش سر لليوم ده — ارجع بكرة</p>
        </div>
      ) : (
        <>
          <article className="sr-daily-card">
            <div className="sr-daily-card__ribbon">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              سر اليوم
            </div>
            <p className="sr-daily-card__phrase" dir="ltr">{todaySecret.phrase}</p>
            <p className="sr-daily-card__meaning">{todaySecret.meaning_ar}</p>
            {todaySecret.example_sentence && (
              <div className="sr-daily-card__example">
                <Quote className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                <p dir="ltr">{todaySecret.example_sentence}</p>
              </div>
            )}
            {todaySecret.note && (
              <p className="sr-daily-card__note">{todaySecret.note}</p>
            )}
            <div className="sr-daily-card__countdown">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              <span>السر الجاي بعد</span>
              <span className="sr-daily-card__timer" dir="ltr">{countdown}</span>
            </div>
          </article>

          {archive.length > 0 && (
            <section className="sr-archive">
              <h2 className="sr-archive__title">أرشيف الأسرار</h2>
              <ul className="sr-archive__list">
                {archive.map(secret => (
                  <li key={secret.id} className="sr-archive__item">
                    <div className="sr-archive__head">
                      <span className="sr-archive__phrase" dir="ltr">{secret.phrase}</span>
                      <span className="sr-archive__date">{formatDateAr(secret.reveal_date)}</span>
                    </div>
                    <p className="sr-archive__meaning">{secret.meaning_ar}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </SecretRoomSubLayout>
  );
}
