/**
 * Input validation for community chat message text.
 *
 * Shared by the `community-messages` Edge Function (authoritative check
 * before anything is stored) and by the frontend (instant feedback), so
 * both sides apply exactly the same rules.
 *
 * Messages are rendered as plain text; these rules are defence in depth so
 * no active-content payload is ever persisted, whatever renders it later.
 *
 * Pure module: no Deno/Node APIs.
 */

export const COMMUNITY_MAX_MESSAGE_LENGTH = 2000;

export type CommunityMessageTextResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'invalid_type' | 'empty' | 'too_long' | 'active_content' };

// Control characters (except tab / newline / carriage return), the BOM and
// the bidi embedding/override/isolate controls used by "Trojan Source"
// spoofs. Zero-width joiners are kept: compound emoji need them.
const UNSAFE_CHARACTERS =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFEFF\u202A-\u202E\u2066-\u2069]/g;

// Executable constructs that have no legitimate place in a chat message.
// Plain comparisons (`a < b`), generics, LaTeX and URLs do not match.
const ACTIVE_CONTENT_PATTERNS: RegExp[] = [
  /<(script|iframe|object|embed|applet|frame|frameset|meta|link|base|form|svg|math|style)\b/i,
  /<[a-z][^<>]{0,500}\son[a-z]{3,}\s*=/i,
  /\b(?:href|src|action|formaction|xlink:href)\s*=\s*["']?\s*(?:javascript|vbscript|data)\s*:/i,
];

/** Normalises line endings and strips invisible/unsafe characters. */
export function normalizeCommunityMessageText(raw: string): string {
  return raw.replace(/\r\n?/g, '\n').replace(UNSAFE_CHARACTERS, '').trim();
}

/** Returns the first active-content fragment found, or null when clean. */
export function findActiveContent(text: string): string | null {
  for (const pattern of ACTIVE_CONTENT_PATTERNS) {
    const match = pattern.exec(text);
    if (match) return match[0];
  }
  return null;
}

export function validateCommunityMessageText(
  raw: unknown,
  options: { allowEmpty?: boolean } = {},
): CommunityMessageTextResult {
  if (typeof raw !== 'string') return { ok: false, reason: 'invalid_type' };

  const text = normalizeCommunityMessageText(raw);
  if (text.length === 0) {
    return options.allowEmpty ? { ok: true, text: '' } : { ok: false, reason: 'empty' };
  }
  if (text.length > COMMUNITY_MAX_MESSAGE_LENGTH) return { ok: false, reason: 'too_long' };

  if (findActiveContent(text)) return { ok: false, reason: 'active_content' };

  return { ok: true, text };
}
