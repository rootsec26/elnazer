-- Migration 81: "Mr Mido" teacher public identity
-- Additive extension of the EXISTING public.teacher_profile single-row table.
-- New columns only; legacy columns (avatar_url, hero_line1/2, hero_tagline)
-- are untouched so TeacherHeroWidget keeps working.
--
-- ROLLBACK (run manually if needed):
--   DROP FUNCTION IF EXISTS public.get_teacher_stats();
--   DROP FUNCTION IF EXISTS public.update_teacher_profile(text,text,text,text,text,text,integer,text,text,jsonb,boolean);
--   ALTER TABLE public.teacher_profile
--     DROP COLUMN IF EXISTS display_name, DROP COLUMN IF EXISTS tagline_ar,
--     DROP COLUMN IF EXISTS tagline_en, DROP COLUMN IF EXISTS bio_ar,
--     DROP COLUMN IF EXISTS bio_en, DROP COLUMN IF EXISTS photo_url,
--     DROP COLUMN IF EXISTS experience_years, DROP COLUMN IF EXISTS message_ar,
--     DROP COLUMN IF EXISTS message_en, DROP COLUMN IF EXISTS social_links,
--     DROP COLUMN IF EXISTS show_stats;
--   DROP POLICY IF EXISTS teacher_profile_public_select ON public.teacher_profile;

-- ── 1) New columns (additive) ──────────────────────────────────────────────
ALTER TABLE public.teacher_profile
  ADD COLUMN IF NOT EXISTS display_name      text        NOT NULL DEFAULT 'Mr Mido',
  ADD COLUMN IF NOT EXISTS tagline_ar        text,
  ADD COLUMN IF NOT EXISTS tagline_en        text,
  ADD COLUMN IF NOT EXISTS bio_ar            text,
  ADD COLUMN IF NOT EXISTS bio_en            text,
  ADD COLUMN IF NOT EXISTS photo_url         text,
  ADD COLUMN IF NOT EXISTS experience_years  integer     CHECK (experience_years IS NULL OR (experience_years >= 0 AND experience_years <= 80)),
  ADD COLUMN IF NOT EXISTS message_ar        text,
  ADD COLUMN IF NOT EXISTS message_en        text,
  ADD COLUMN IF NOT EXISTS social_links      jsonb       NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS show_stats        boolean     NOT NULL DEFAULT true;

-- ── 2) Seed the single existing row (no invented content) ──────────────────
UPDATE public.teacher_profile
SET display_name = 'Mr Mido',
    photo_url    = '/news.png',
    social_links = '[{"platform":"facebook","url":"https://www.facebook.com/mhmd.mhmd.bdalnby.878018"}]'::jsonb,
    updated_at   = now()
WHERE id = (SELECT id FROM public.teacher_profile ORDER BY updated_at DESC NULLS LAST LIMIT 1);

-- ── 3) Public read access (profile is public; writes stay RPC-only) ────────
DROP POLICY IF EXISTS teacher_profile_public_select ON public.teacher_profile;
CREATE POLICY teacher_profile_public_select
  ON public.teacher_profile FOR SELECT
  TO anon, authenticated
  USING (true);

-- ── 4) update_teacher_profile — admin/editor only, server-side validation ──
CREATE OR REPLACE FUNCTION public.update_teacher_profile(
  p_display_name     text    DEFAULT NULL,
  p_tagline_ar       text    DEFAULT NULL,
  p_tagline_en       text    DEFAULT NULL,
  p_bio_ar           text    DEFAULT NULL,
  p_bio_en           text    DEFAULT NULL,
  p_photo_url        text    DEFAULT NULL,
  p_experience_years integer DEFAULT NULL,
  p_message_ar       text    DEFAULT NULL,
  p_message_en       text    DEFAULT NULL,
  p_social_links     jsonb   DEFAULT NULL,
  p_show_stats       boolean DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row_id   uuid;
  v_link     jsonb;
  v_platform text;
  v_url      text;
  v_host     text;
BEGIN
  -- Editor check: active super_admin / admin only
  IF NOT EXISTS (
    SELECT 1 FROM public.admins a
    WHERE a.user_id = auth.uid()
      AND a.role IN ('super_admin','admin')
      AND a.is_active = true
  ) THEN
    RAISE EXCEPTION 'forbidden: admin role required';
  END IF;

  -- Length caps
  IF p_display_name IS NOT NULL AND char_length(p_display_name) > 120 THEN
    RAISE EXCEPTION 'display_name too long';
  END IF;
  IF p_tagline_ar   IS NOT NULL AND char_length(p_tagline_ar)   > 300 THEN RAISE EXCEPTION 'tagline_ar too long';   END IF;
  IF p_tagline_en   IS NOT NULL AND char_length(p_tagline_en)   > 300 THEN RAISE EXCEPTION 'tagline_en too long';   END IF;
  IF p_bio_ar       IS NOT NULL AND char_length(p_bio_ar)       > 4000 THEN RAISE EXCEPTION 'bio_ar too long';       END IF;
  IF p_bio_en       IS NOT NULL AND char_length(p_bio_en)       > 4000 THEN RAISE EXCEPTION 'bio_en too long';       END IF;
  IF p_message_ar   IS NOT NULL AND char_length(p_message_ar)   > 1000 THEN RAISE EXCEPTION 'message_ar too long';   END IF;
  IF p_message_en   IS NOT NULL AND char_length(p_message_en)   > 1000 THEN RAISE EXCEPTION 'message_en too long';   END IF;
  IF p_photo_url    IS NOT NULL AND char_length(p_photo_url)    > 1000 THEN RAISE EXCEPTION 'photo_url too long';    END IF;

  -- photo_url: relative app path (no '//'), our storage host, or https
  IF p_photo_url IS NOT NULL AND btrim(p_photo_url) <> '' THEN
    IF p_photo_url !~ '^https://' AND p_photo_url !~ '^/' THEN
      RAISE EXCEPTION 'photo_url must be a relative path or https URL';
    END IF;
    IF p_photo_url ~ '^//' THEN
      RAISE EXCEPTION 'photo_url protocol-relative paths not allowed';
    END IF;
  END IF;

  -- social_links validation: [{platform,url}], https only, host per platform
  IF p_social_links IS NOT NULL THEN
    IF jsonb_typeof(p_social_links) <> 'array' THEN
      RAISE EXCEPTION 'social_links must be a JSON array';
    END IF;
    IF jsonb_array_length(p_social_links) > 10 THEN
      RAISE EXCEPTION 'too many social links (max 10)';
    END IF;
    FOR v_link IN SELECT * FROM jsonb_array_elements(p_social_links) LOOP
      v_platform := lower(coalesce(v_link->>'platform',''));
      v_url      := coalesce(v_link->>'url','');
      IF v_platform NOT IN ('facebook','youtube','instagram','tiktok','telegram','whatsapp','x','website') THEN
        RAISE EXCEPTION 'unknown social platform: %', v_platform;
      END IF;
      IF v_url !~ '^https://' THEN
        RAISE EXCEPTION 'social URL must start with https://';
      END IF;
      -- extract host (strip optional port/path)
      v_host := lower(substring(v_url from 'https://([^/:?#]+)'));
      IF v_host IS NULL THEN
        RAISE EXCEPTION 'invalid social URL';
      END IF;
      IF v_platform = 'facebook' AND v_host <> ALL (ARRAY['facebook.com','www.facebook.com','m.facebook.com','fb.com','www.fb.com']) THEN
        RAISE EXCEPTION 'facebook URL host not allowed: %', v_host;
      END IF;
      IF v_platform = 'youtube'   AND v_host <> ALL (ARRAY['youtube.com','www.youtube.com','m.youtube.com','youtu.be']) THEN
        RAISE EXCEPTION 'youtube URL host not allowed: %', v_host;
      END IF;
      IF v_platform = 'instagram' AND v_host <> ALL (ARRAY['instagram.com','www.instagram.com']) THEN
        RAISE EXCEPTION 'instagram URL host not allowed: %', v_host;
      END IF;
      IF v_platform = 'tiktok'    AND v_host <> ALL (ARRAY['tiktok.com','www.tiktok.com','vm.tiktok.com']) THEN
        RAISE EXCEPTION 'tiktok URL host not allowed: %', v_host;
      END IF;
      IF v_platform = 'telegram'  AND v_host <> ALL (ARRAY['t.me','telegram.me','telegram.org','www.telegram.org']) THEN
        RAISE EXCEPTION 'telegram URL host not allowed: %', v_host;
      END IF;
      IF v_platform = 'whatsapp'  AND v_host <> ALL (ARRAY['wa.me','api.whatsapp.com','web.whatsapp.com','whatsapp.com','www.whatsapp.com']) THEN
        RAISE EXCEPTION 'whatsapp URL host not allowed: %', v_host;
      END IF;
      -- x and website: any https host allowed
    END LOOP;
  END IF;

  SELECT id INTO v_row_id FROM public.teacher_profile
  ORDER BY updated_at DESC NULLS LAST LIMIT 1;
  IF v_row_id IS NULL THEN
    RAISE EXCEPTION 'teacher_profile row not found';
  END IF;

  UPDATE public.teacher_profile SET
    display_name     = coalesce(p_display_name, display_name),
    tagline_ar       = coalesce(p_tagline_ar, tagline_ar),
    tagline_en       = coalesce(p_tagline_en, tagline_en),
    bio_ar           = coalesce(p_bio_ar, bio_ar),
    bio_en           = coalesce(p_bio_en, bio_en),
    photo_url        = coalesce(p_photo_url, photo_url),
    experience_years = coalesce(p_experience_years, experience_years),
    message_ar       = coalesce(p_message_ar, message_ar),
    message_en       = coalesce(p_message_en, message_en),
    social_links     = coalesce(p_social_links, social_links),
    show_stats       = coalesce(p_show_stats, show_stats),
    updated_at       = now()
  WHERE id = v_row_id;

  RETURN jsonb_build_object('ok', true, 'id', v_row_id);
END;
$$;

REVOKE ALL ON FUNCTION public.update_teacher_profile(text,text,text,text,text,text,integer,text,text,jsonb,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_teacher_profile(text,text,text,text,text,text,integer,text,text,jsonb,boolean) TO authenticated;

-- ── 5) get_teacher_stats — public aggregates, real tables only ─────────────
CREATE OR REPLACE FUNCTION public.get_teacher_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stats jsonb := '{}'::jsonb;
  v_count bigint;
BEGIN
  -- Students (role = student in profiles)
  SELECT count(*) INTO v_count FROM public.profiles WHERE role = 'student';
  v_stats := v_stats || jsonb_build_object('students', v_count);

  -- Course videos (no publish flag exists -> all rows are live content)
  IF to_regclass('public.course_videos') IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.course_videos;
    v_stats := v_stats || jsonb_build_object('videos', v_count);
  END IF;

  -- Published quizzes
  IF to_regclass('public.quizzes') IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.quizzes WHERE is_published = true;
    v_stats := v_stats || jsonb_build_object('quizzes', v_count);
  END IF;

  -- Published courses
  IF to_regclass('public.courses') IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.courses WHERE is_published = true;
    v_stats := v_stats || jsonb_build_object('courses', v_count);
  END IF;

  -- Active news items
  IF to_regclass('public.news') IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.news WHERE is_active = true;
    v_stats := v_stats || jsonb_build_object('news', v_count);
  END IF;

  -- Approved/published summaries
  IF to_regclass('public.summaries') IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.summaries
    WHERE status IN ('published','approved','active');
    v_stats := v_stats || jsonb_build_object('summaries', v_count);
  END IF;

  RETURN v_stats;
END;
$$;

REVOKE ALL ON FUNCTION public.get_teacher_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_teacher_stats() TO anon, authenticated;
