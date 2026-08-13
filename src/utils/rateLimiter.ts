const RATE_LIMIT_STORE_PREFIX = 'rl_';
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 60 * 1000; // 1 minute
const COOLDOWN_MS = 5 * 60 * 1000; // 5-minute cooldown after max attempts exceeded

interface RateLimitEntry {
  attempts: number[];
  cooldownUntil: number;
}

/**
 * Client-side rate limiter using localStorage.
 * Tracks attempts per action key (e.g. "login", "signup", "reset-password").
 * Returns true if the attempt is allowed, false if rate-limited.
 */
export function checkRateLimit(
  actionKey: string,
  maxAttempts: number = DEFAULT_MAX_ATTEMPTS,
  windowMs: number = DEFAULT_WINDOW_MS
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const storageKey = `${RATE_LIMIT_STORE_PREFIX}${actionKey}`;

  try {
    const stored = localStorage.getItem(storageKey);
    let entry: RateLimitEntry = stored
      ? JSON.parse(stored)
      : { attempts: [], cooldownUntil: 0 };

    // Check if in cooldown
    if (entry.cooldownUntil && now < entry.cooldownUntil) {
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil((entry.cooldownUntil - now) / 1000),
      };
    }

    // Filter to only recent attempts within the window
    const recentAttempts = entry.attempts.filter(
      (time: number) => now - time < windowMs
    );

    if (recentAttempts.length >= maxAttempts) {
      // Max attempts exceeded — enter cooldown
      entry = { attempts: recentAttempts, cooldownUntil: now + COOLDOWN_MS };
      localStorage.setItem(storageKey, JSON.stringify(entry));
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(COOLDOWN_MS / 1000),
      };
    }

    // Record this attempt
    recentAttempts.push(now);
    entry = { attempts: recentAttempts, cooldownUntil: 0 };
    localStorage.setItem(storageKey, JSON.stringify(entry));

    return { allowed: true, retryAfterSeconds: 0 };
  } catch {
    // localStorage unavailable — fail open
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

/**
 * Reset rate limit for a given action key (e.g. after successful auth).
 */
export function resetRateLimit(actionKey: string): void {
  try {
    localStorage.removeItem(`${RATE_LIMIT_STORE_PREFIX}${actionKey}`);
  } catch {
    // Best-effort cleanup
  }
}
