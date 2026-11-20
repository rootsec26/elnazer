import { useMemo } from 'react';
import './secretRoom.css';

interface Particle {
  left: string;
  top: string;
  size: number;
  delay: string;
  duration: string;
  opacity: number;
}

/** Deterministic pseudo-random so positions are stable across renders. */
function rand(seed: number): number {
  const x = Math.sin(seed * 9997.13) * 10000;
  return x - Math.floor(x);
}

/**
 * Ambient background for the secret-room pages: drifting violet/gold glows,
 * a slowly moving grid, floating dust particles and a vignette.
 * Pure CSS animations — cheap on mobile; disabled under
 * prefers-reduced-motion in secretRoom.css.
 */
export default function SecretRoomBackdrop() {
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        left: `${rand(i + 1) * 100}%`,
        top: `${rand(i + 101) * 100}%`,
        size: 1 + rand(i + 201) * 3,
        delay: `${rand(i + 301) * 12}s`,
        duration: `${7 + rand(i + 401) * 9}s`,
        opacity: 0.25 + rand(i + 501) * 0.55,
      })),
    []
  );

  return (
    <div className="sr-backdrop" aria-hidden="true">
      <div className="sr-glow sr-glow--purple" />
      <div className="sr-glow sr-glow--gold" />
      <div className="sr-grid" />
      {particles.map((p, i) => (
        <span
          key={i}
          className="sr-particle"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            animationDelay: p.delay,
            animationDuration: p.duration,
            opacity: p.opacity,
          }}
        />
      ))}
      <div className="sr-vignette" />
    </div>
  );
}
