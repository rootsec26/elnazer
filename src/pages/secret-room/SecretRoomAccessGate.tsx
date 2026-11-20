import { ReactNode, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSecretRoomAccess } from '../../hooks/useSecretRoomAccess';
import SecretRoomBackdrop from './SecretRoomBackdrop';
import './secretRoom.css';

/**
 * Wraps the secret-room pages. While access is being verified it shows a
 * dark loading screen; if the visitor never passed the code+password gate
 * (and isn't an admin) they are sent back to the platform home with replace,
 * so the back button can't return here.
 */
export default function SecretRoomAccessGate({ children }: { children: ReactNode }) {
  const access = useSecretRoomAccess();
  const navigate = useNavigate();

  useEffect(() => {
    if (access === 'denied') {
      navigate('/', { replace: true });
    }
  }, [access, navigate]);

  if (access !== 'granted') {
    return (
      <div className="sr-root sr-root--in" dir="rtl">
        <SecretRoomBackdrop />
        <div className="sr-loading">
          <div className="sr-spinner" aria-label="جارٍ التحقق" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
