import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import SecretRoomAccessGate from './SecretRoomAccessGate';
import SecretRoomBackdrop from './SecretRoomBackdrop';
import TypewriterCard, { SecretCardTextData, TYPEWRITER_START_GAP_MS } from './TypewriterCard';
import { getSecretCardTexts, getTodayDailySecret } from '../../lib/secretRoomContent';
import './secretRoom.css';

function SecretRoomContent() {
  const navigate = useNavigate();
  const { user, displayName } = useAuth();
  const [entered, setEntered] = useState(false);
  const [cardTexts, setCardTexts] = useState<Partial<Record<'vault' | 'daily', SecretCardTextData>>>({});
  const [textsReady, setTextsReady] = useState(false);
  const [dailyIsNew, setDailyIsNew] = useState(false);
  const [vaultDone, setVaultDone] = useState(false);

  useEffect(() => {
    const t = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [texts, todaySecret] = await Promise.all([
        getSecretCardTexts(),
        getTodayDailySecret(),
      ]);
      if (cancelled) return;
      const map: Partial<Record<'vault' | 'daily', SecretCardTextData>> = {};
      for (const row of texts) {
        if (row.card_key === 'vault' || row.card_key === 'daily') {
          map[row.card_key] = { title: row.title, body: row.body };
        }
      }
      setCardTexts(map);
      setDailyIsNew(!!todaySecret);
      setTextsReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const studentName =
    displayName ||
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.display_name as string | undefined) ||
    null;

  return (
    <div
      className={`sr-root ${entered ? 'sr-root--in' : ''}`}
      dir="rtl"
      lang="ar"
    >
      <SecretRoomBackdrop />

      <button
        type="button"
        className="sr-back-btn"
        onClick={() => navigate('/', { replace: true })}
      >
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
        العودة للمنصة
      </button>

      <main className="sr-room">
        <span className="sr-room__badge">وصول خاص</span>
        <h1 className="sr-room__title">الغرفة السرية</h1>
        <p className="sr-room__welcome">
          {studentName
            ? `أهلاً بيك يا ${studentName}، سرّك بأمان هنا`
            : 'أهلاً بيك يا عزيزي الطالب، سرّك بأمان هنا'}
        </p>

        <div className="sr-cards">
          <TypewriterCard
            cardKey="vault"
            text={cardTexts.vault}
            active={entered && textsReady}
            onNavigate={() => navigate('/secret-room/vault')}
            onDone={() => setVaultDone(true)}
          />
          <TypewriterCard
            cardKey="daily"
            text={cardTexts.daily}
            active={vaultDone}
            startDelayMs={TYPEWRITER_START_GAP_MS}
            badge={dailyIsNew ? 'جديد' : null}
            onNavigate={() => navigate('/secret-room/daily')}
          />
        </div>
      </main>
    </div>
  );
}

export default function SecretRoomPage() {
  return (
    <SecretRoomAccessGate>
      <SecretRoomContent />
    </SecretRoomAccessGate>
  );
}
