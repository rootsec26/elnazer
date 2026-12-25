-- Grade change cooldown: students may change academic_level once per 30 days.
-- Admins bypass the cooldown. grade_updated_at is stamped on every change;
-- the initial onboarding write leaves it NULL so the first real change is free.

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS grade_updated_at timestamptz;

CREATE OR REPLACE FUNCTION public.change_my_academic_level(p_level text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_level text := btrim(COALESCE(p_level, ''));
    v_updated_at timestamptz;
    v_days_left integer;
    v_is_admin boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    IF char_length(v_level) < 2 OR char_length(v_level) > 120 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_level');
    END IF;

    -- Only canonical content levels or active dynamic-stage slugs are accepted.
    IF v_level NOT IN (
        '1st Secondary','2nd Secondary','3rd Secondary',
        'Azhari 1st Secondary','Azhari 2nd Secondary','Azhari 3rd Secondary',
        'Baccalaureate 2nd Secondary',
        '1st Preparatory','2nd Preparatory','3rd Preparatory'
    ) AND NOT EXISTS (
        SELECT 1 FROM public.stage_cards sc WHERE sc.id = v_level AND sc.is_active
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_level');
    END IF;

    SELECT p.grade_updated_at INTO v_updated_at
    FROM public.profiles p WHERE p.id = v_uid;

    v_is_admin := public.community_user_is_admin(v_uid);

    IF NOT v_is_admin AND v_updated_at IS NOT NULL
       AND v_updated_at > now() - interval '30 days' THEN
        v_days_left := CEIL(EXTRACT(EPOCH FROM (v_updated_at + interval '30 days' - now())) / 86400)::int;
        RETURN jsonb_build_object(
            'success', false,
            'error', 'grade_cooldown',
            'days_remaining', GREATEST(v_days_left, 1)
        );
    END IF;

    UPDATE public.profiles
    SET academic_level = v_level,
        grade_updated_at = now(),
        updated_at = now()
    WHERE id = v_uid;

    -- Mirror into auth metadata so clients reading user_metadata stay in sync.
    UPDATE auth.users
    SET raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb)
        || jsonb_build_object('academic_level', v_level)
    WHERE id = v_uid;

    RETURN jsonb_build_object('success', true, 'academic_level', v_level);
END;
$$;

REVOKE ALL ON FUNCTION public.change_my_academic_level(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_my_academic_level(text) TO authenticated, service_role;
