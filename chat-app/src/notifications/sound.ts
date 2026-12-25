// Soft synthesized notification chime ("warm marimba / water drop") —
// no audio asset needed, so it works identically on web, iOS PWA,
// Android TWA and the Windows Electron shell.
//
// Autoplay policy: browsers block AudioContext until the first user
// gesture. We lazily create/resume the context and also hook global
// pointer/key listeners so the first tap anywhere unlocks sound.

let ctx: AudioContext | null = null;
let lastPlayedAt = 0;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

export function unlockNotificationSound(): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === "suspended") {
    c.resume().catch(() => {});
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockNotificationSound, { passive: true });
  window.addEventListener("keydown", unlockNotificationSound);
  window.addEventListener("touchstart", unlockNotificationSound, { passive: true });
}

interface VoiceOpts {
  freq: number;
  at: number; // seconds from now
  dur?: number;
  peak?: number;
}

// One marimba-like voice: fundamental + a short high partial, fast attack,
// exponential decay. Keeps the whole motif well under one second.
function voice(c: AudioContext, dest: AudioNode, { freq, at, dur = 0.5, peak = 0.5 }: VoiceOpts) {
  const t0 = c.currentTime + at;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t0);

  const partial = c.createOscillator();
  partial.type = "sine";
  partial.frequency.setValueAtTime(freq * 4, t0);
  const pg = c.createGain();
  pg.gain.setValueAtTime(0.18, t0);
  pg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.35);

  osc.connect(g);
  partial.connect(pg);
  pg.connect(g);
  g.connect(dest);
  osc.start(t0);
  partial.start(t0);
  osc.stop(t0 + dur + 0.05);
  partial.stop(t0 + dur + 0.05);
}

// Gentle two-note motif (E5 -> B5) with a soft "drop" tail — calm and
// non-intrusive, clearly different from a harsh system beep.
export function playNotifySound(): void {
  const c = getCtx();
  if (!c) return;
  // Debounce bursts (e.g. 5 messages at once) into a single chime.
  const now = performance.now();
  if (now - lastPlayedAt < 900) return;
  lastPlayedAt = now;

  if (c.state === "suspended") {
    c.resume().then(() => schedule(c)).catch(() => {});
    return;
  }
  schedule(c);
}

function schedule(c: AudioContext) {
  try {
    const master = c.createGain();
    master.gain.value = 0.16;
    master.connect(c.destination);
    voice(c, master, { freq: 659.25, at: 0, dur: 0.42, peak: 0.9 }); // E5
    voice(c, master, { freq: 987.77, at: 0.11, dur: 0.5, peak: 0.8 }); // B5
    voice(c, master, { freq: 1975.5, at: 0.11, dur: 0.22, peak: 0.15 }); // shimmer
  } catch {
    // Audio scheduling failed — silent by design, never break the app.
  }
}
