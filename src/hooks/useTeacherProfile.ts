import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  parseSocialLinks,
  type TeacherProfile,
  type TeacherStats,
} from '../lib/teacherProfile';

const PROFILE_COLUMNS =
  'id, display_name, tagline_ar, tagline_en, bio_ar, bio_en, photo_url, avatar_url, ' +
  'experience_years, message_ar, message_en, social_links, show_stats';

export function useTeacherProfile() {
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [stats, setStats] = useState<TeacherStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, s] = await Promise.all([
          supabase.from('teacher_profile').select(PROFILE_COLUMNS).limit(1).maybeSingle(),
          supabase.rpc('get_teacher_stats'),
        ]);
        if (cancelled) return;
        if (p.data) {
          const row = p.data as unknown as Record<string, unknown>;
          setProfile({
            ...(row as unknown as TeacherProfile),
            social_links: parseSocialLinks(row.social_links),
          });
        }
        if (!s.error && s.data) setStats(s.data as TeacherStats);
      } catch {
        // Profile page degrades gracefully to the empty state.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { profile, stats, loading };
}
