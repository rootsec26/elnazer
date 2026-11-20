import { ReactNode, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SecretRoomAccessGate from './SecretRoomAccessGate';
import SecretRoomBackdrop from './SecretRoomBackdrop';
import './secretRoom.css';

/**
 * Shared shell for /secret-room/* sub-pages: same dark/gold theme,
 * same SecretRoomAccessGate protection, back button to the room.
 */
export default function SecretRoomSubLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const t = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(t);
  }, []);

  return (
    <SecretRoomAccessGate>
      <div className={`sr-root ${entered ? 'sr-root--in' : ''}`} dir="rtl" lang="ar">
        <SecretRoomBackdrop />

        <button
          type="button"
          className="sr-back-btn"
          onClick={() => navigate('/secret-room', { replace: true })}
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          رجوع للغرفة
        </button>

        <main className="sr-subpage">
          <header className="sr-subpage__head">
            <h1 className="sr-subpage__title">{title}</h1>
            {subtitle && <p className="sr-subpage__subtitle">{subtitle}</p>}
          </header>
          {children}
        </main>
      </div>
    </SecretRoomAccessGate>
  );
}
