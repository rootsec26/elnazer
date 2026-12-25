-- Fix auth signup 500: handle_new_user referenced profiles.semester,
-- profiles.semester_manually_set and public.platform_settings, none of
-- which exist in the live schema (schema drift vs archived_sql 120-123).
-- Nothing in the appcodebase reads those columns, so drop them from the
-- trigger instead of adding dead schema.

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
DECLARE
    v_username text;
BEGIN
    -- Only store a username when auth metadata already contains a valid,
    -- non-reserved, non-duplicate candidate. Otherwise the student picks
    -- one later from Profile or the community page (username is optional).
    v_username := public.username_candidate(NEW.raw_user_meta_data->>'username');
    IF v_username IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.username = v_username
    ) THEN
        v_username := NULL;
    END IF;

    INSERT INTO public.profiles (
        id, username, last_username_changed_at,
        full_name, email, academic_level, avatar_url
    )
    VALUES (
        NEW.id,
        v_username,
        CASE WHEN v_username IS NOT NULL THEN now() ELSE NULL END,
        COALESCE(
            NEW.raw_user_meta_data->>'full_name',
            NEW.raw_user_meta_data->>'name',
            CASE
                WHEN NEW.raw_user_meta_data ? 'first_name' AND NEW.raw_user_meta_data ? 'last_name'
                THEN (NEW.raw_user_meta_data->>'first_name') || ' ' || (NEW.raw_user_meta_data->>'last_name')
                ELSE NULL
            END,
            SPLIT_PART(NEW.email, '@', 1)
        ),
        NEW.email,
        NEW.raw_user_meta_data->>'academic_level',
        NEW.raw_user_meta_data->>'avatar_url'
    )
    -- RESTORED (120 changed this to DO NOTHING): backfill metadata onto a
    -- pre-existing profile row without overwriting anything already set.
    ON CONFLICT (id) DO UPDATE SET
        full_name      = COALESCE(EXCLUDED.full_name,      profiles.full_name),
        email          = COALESCE(EXCLUDED.email,          profiles.email),
        academic_level = COALESCE(EXCLUDED.academic_level, profiles.academic_level),
        avatar_url     = COALESCE(EXCLUDED.avatar_url,     profiles.avatar_url),
        updated_at     = NOW();

    -- RESTORED (120 dropped it): create the student_profiles row for
    -- students who sign up with registration metadata. All four NOT NULL
    -- columns are required before attempting the insert so a partial
    -- metadata payload can never fail the auth signup transaction.
    IF NEW.raw_user_meta_data ? 'first_name'
       AND NEW.raw_user_meta_data ? 'last_name'
       AND NEW.raw_user_meta_data ? 'student_phone'
       AND NEW.raw_user_meta_data ? 'parent_phone' THEN
        INSERT INTO public.student_profiles (
            user_id, first_name, last_name, student_phone,
            parent_phone, academic_level, secondary_level
        ) VALUES (
            NEW.id,
            NEW.raw_user_meta_data->>'first_name',
            NEW.raw_user_meta_data->>'last_name',
            NEW.raw_user_meta_data->>'student_phone',
            NEW.raw_user_meta_data->>'parent_phone',
            NEW.raw_user_meta_data->>'academic_level',
            NEW.raw_user_meta_data->>'secondary_level'
        )
        ON CONFLICT (user_id) DO UPDATE SET
            first_name      = EXCLUDED.first_name,
            last_name       = EXCLUDED.last_name,
            student_phone   = EXCLUDED.student_phone,
            parent_phone    = EXCLUDED.parent_phone,
            academic_level  = COALESCE(EXCLUDED.academic_level,  student_profiles.academic_level),
            secondary_level = COALESCE(EXCLUDED.secondary_level, student_profiles.secondary_level),
            updated_at      = NOW();
    END IF;

    RETURN NEW;
END;
$function$;
