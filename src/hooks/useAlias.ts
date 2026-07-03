import { createHash } from 'crypto';

/**
 * Generate a deterministic alias for a student based on their user ID, grade and a secret.
 * The secret can be any string stored in environment variables (e.g., process.env.ALIAS_SECRET).
 * The function returns a short, human‑readable alias like "Aurora‑7F2A".
 */
export function useAlias(userId: string, grade: string): string {
  const secret = typeof process !== 'undefined' && process.env?.ALIAS_SECRET ? process.env.ALIAS_SECRET : 'default-secret';
  const raw = `${userId}-${grade}-${secret}`;
  // SHA‑256 and take the first 4 bytes for brevity
  const hash = createHash('sha256').update(raw).digest('hex').substring(0, 8).toUpperCase();
  // Add a cute prefix for visual appeal
  const prefixes = ['Aurora', 'Nebula', 'Phoenix', 'Orion', 'Zenith', 'Eclipse'];
  const prefix = prefixes[parseInt(hash.slice(0, 2), 16) % prefixes.length];
  return `${prefix}-${hash}`;
}
