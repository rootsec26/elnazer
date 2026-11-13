// Shared types + pure validation for the "Mr Mido" teacher public profile.
// Mirrors the server-side rules in migration 81 (update_teacher_profile RPC).

export type SocialPlatform =
  | 'facebook' | 'youtube' | 'instagram' | 'tiktok'
  | 'telegram' | 'whatsapp' | 'x' | 'website';

export interface SocialLink {
  platform: SocialPlatform | string;
  url: string;
}

export interface TeacherProfile {
  id: string;
  display_name: string;
  tagline_ar: string | null;
  tagline_en: string | null;
  bio_ar: string | null;
  bio_en: string | null;
  photo_url: string | null;
  avatar_url: string | null; // legacy column used by TeacherHeroWidget
  experience_years: number | null;
  message_ar: string | null;
  message_en: string | null;
  social_links: SocialLink[];
  show_stats: boolean;
}

export interface TeacherStats {
  students?: number;
  videos?: number;
  quizzes?: number;
  courses?: number;
  news?: number;
  summaries?: number;
}

const PLATFORM_HOSTS: Record<string, string[]> = {
  facebook:  ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
  youtube:   ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
  instagram: ['instagram.com', 'www.instagram.com'],
  tiktok:    ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com'],
  telegram:  ['t.me', 'telegram.me', 'telegram.org', 'www.telegram.org'],
  whatsapp:  ['wa.me', 'api.whatsapp.com', 'web.whatsapp.com', 'whatsapp.com', 'www.whatsapp.com'],
  // x and website: any https host
};

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  'facebook', 'youtube', 'instagram', 'tiktok', 'telegram', 'whatsapp', 'x', 'website',
];

/** Returns an error string if the URL is invalid for the platform, else null. */
export function validateSocialUrl(platform: string, url: string): string | null {
  const p = platform.toLowerCase();
  const u = (url || '').trim();
  if (!SOCIAL_PLATFORMS.includes(p as SocialPlatform)) return 'unknown platform';
  if (!/^https:\/\//i.test(u)) return 'must start with https://';
  let host: string;
  try {
    host = new URL(u).hostname.toLowerCase();
  } catch {
    return 'invalid URL';
  }
  const allowed = PLATFORM_HOSTS[p];
  if (allowed && !allowed.includes(host)) return `host not allowed: ${host}`;
  return null;
}

/** Validate the whole social_links array. Returns first error or null. */
export function validateSocialLinks(links: SocialLink[]): string | null {
  if (!Array.isArray(links)) return 'social_links must be an array';
  if (links.length > 10) return 'too many links (max 10)';
  for (const l of links) {
    if (!l.url || !l.url.trim()) continue; // empty rows are skipped by caller
    const err = validateSocialUrl(l.platform, l.url);
    if (err) return `${l.platform}: ${err}`;
  }
  return null;
}

/** photo_url: relative app path (no protocol-relative), our https, or empty. */
export function validatePhotoUrl(url: string): string | null {
  const u = (url || '').trim();
  if (!u) return null;
  if (u.startsWith('//')) return 'protocol-relative paths not allowed';
  if (u.startsWith('/') || /^https:\/\//i.test(u)) return null;
  return 'must be a relative path or https URL';
}

/** Parse the jsonb social_links column defensively. */
export function parseSocialLinks(raw: unknown): SocialLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is SocialLink => !!l && typeof l === 'object' && typeof (l as SocialLink).url === 'string')
    .map((l) => ({ platform: String(l.platform || 'website'), url: String(l.url) }))
    .filter((l) => /^https:\/\//i.test(l.url));
}
