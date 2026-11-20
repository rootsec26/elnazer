import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import SecretRoomAccessGate from './SecretRoomAccessGate';
import SecretRoomBackdrop from './SecretRoomBackdrop';
import './secretRoom.css';

// ── Tunables ────────────────────────────────────────────────
const TYPEWRITER_MESSAGE = 'استنى بنوديك على الغرفة يا عزيزي الطالب';
const CHAR_INTERVAL_MS = 70; // ~60–80ms per character
const WAIT_AFTER_TYPING_MS = 5000; // pause once typing finishes
const FADE_OUT_MS = 600; // fade-out before leaving this page
const ENTER_PATH = '/secret-room';
// ────────────────────────────────────────────────────────────

function TypewriterExperience() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [entered, setEntered] = useState(false);

  // Code points (not UTF-16 units) so Arabic combining marks stay intact.
  const chars = useMemo(() => Array.from(TYPEWRITER_MESSAGE), []);
  const [visibleCount, setVisibleCount] = useState(0);
  const [phase, setPhase] = useState<'typing' | 'waiting' | 'leaving'>('typing');

  // Fade-in on mount.
  useEffect(() => {
    const t = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(t);
  }, []);

  // Typewriter — one character at a time. Reduced motion: show it all at once.
  useEffect(() => {
    if (reduceMotion) {
      setVisibleCount(chars.length);
      setPhase('waiting');
      return;
    }
    if (visibleCount >= chars.length) {
      setPhase('waiting');
      return;
    }
    const t = setTimeout(() => setVisibleCount(c => c + 1), CHAR_INTERVAL_MS);
    return () => clearTimeout(t);
  }, [visibleCount, chars.length, reduceMotion]);

  // After typing completes, wait WAIT_AFTER_TYPING_MS then fade out.
  useEffect(() => {
    if (phase !== 'waiting') return;
    const t = setTimeout(() => setPhase('leaving'), WAIT_AFTER_TYPING_MS);
    return () => clearTimeout(t);
  }, [phase]);

  // Leave with replace so Back can't return here and loop.
  useEffect(() => {
    if (phase !== 'leaving') return;
    const t = setTimeout(() => navigate(ENTER_PATH, { replace: true }), FADE_OUT_MS);
    return () => clearTimeout(t);
  }, [phase, navigate]);

  // IMPORTANT: render the typed portion as ONE substring in a single text
  // node — splitting into per-letter <span>s breaks Arabic letter joining.
  const typedText = chars.slice(0, visibleCount).join('');

  return (
    <div
      className={`sr-root ${entered ? (phase === 'leaving' ? 'sr-root--out' : 'sr-root--in') : ''}`}
      dir="rtl"
      lang="ar"
    >
      <SecretRoomBackdrop />
      <main className="sr-stage">
        <p className="sr-message" aria-live="polite">
          {typedText}
          <span className="sr-caret" aria-hidden="true" />
        </p>
      </main>
    </div>
  );
}

export default function SecretRoomEnterPage() {
  return (
    <SecretRoomAccessGate>
      <TypewriterExperience />
    </SecretRoomAccessGate>
  );
}
