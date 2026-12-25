-- ============================================================
-- Migration 120: Student username system
-- - Ensures profiles.username exists, is lowercase/normalized,
--   format-validated, unique, and protected by a DB trigger.
-- - Adds safe RPCs for real-time availability checks and self-service
--   username updates (profiles SELECT is restricted by RLS).
-- - Updates the auth-user trigger so new accounts only receive a
--   username when auth metadata already contains a valid one; users
--   without one are forced through the username onboarding modal.
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Column + cleanup existing values
-- ------------------------------------------------------------
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS username TEXT;

-- Columns expected by the frontend onboarding/profile flow. They are added
-- here so get_user_initial_data and OnboardingModal upserts work on the
-- current live schema (profiles did not have them yet).
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS academic_level TEXT;
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS academic_system TEXT;

-- Normalize case/whitespace before validating.
UPDATE public.profiles
SET username = lower(btrim(username))
WHERE username IS NOT NULL
  AND username <> lower(btrim(username));

-- Existing usernames that do not satisfy the new format are cleared so
-- those students choose a valid username in the mandatory modal.
UPDATE public.profiles
SET username = NULL
WHERE username IS NOT NULL
  AND username !~ '^[a-z0-9_]{3,30}$';

-- If case variants ever created duplicates after normalization, keep the
-- oldest profile and clear the rest so the unique index can be created.
WITH ranked AS (
    SELECT
        id,
        row_number() OVER (
            PARTITION BY username
            ORDER BY created_at NULLS LAST, id
        ) AS rn
    FROM public.profiles
    WHERE username IS NOT NULL
)
UPDATE public.profiles p
SET username = NULL
FROM ranked r
WHERE p.id = r.id
  AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_unique_idx
    ON public.profiles (username)
    WHERE username IS NOT NULL;

ALTER TABLE public.profiles
    DROP CONSTRAINT IF EXISTS profiles_username_format_check;

ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_username_format_check
    CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,30}$');

-- ------------------------------------------------------------
-- 2. Username helpers
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_username(p_username text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT lower(btrim(p_username));
$$;

CREATE OR REPLACE FUNCTION public.username_is_reserved(p_username text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT public.normalize_username(p_username) = ANY (ARRAY[
        'admin', 'administrator', 'root', 'system', 'support', 'help',
        'official', 'staff', 'moderator', 'mod', 'security', 'api', 'www',
        'mail', 'email', 'null', 'undefined', 'anonymous', 'user',
        'username', 'profile', 'settings', 'login', 'signup', 'verify',
        'verification', 'teacher', 'student', 'doctor', 'superadmin',
        'super_admin', 'alnazir', 'al_nazir', 'nazir'
    ]);
$$;

-- Returns a DB-safe username candidate: normalized + valid + not reserved.
-- Used by the auth trigger so invalid metadata can never create a bad row.
CREATE OR REPLACE FUNCTION public.username_candidate(p_username text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT CASE
        WHEN public.normalize_username(p_username) ~ '^[a-z0-9_]{3,30}$'
         AND NOT public.username_is_reserved(p_username)
        THEN public.normalize_username(p_username)
        ELSE NULL
    END;
$$;

REVOKE ALL ON FUNCTION public.normalize_username(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.username_is_reserved(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.username_candidate(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.normalize_username(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.username_is_reserved(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.username_candidate(text) TO service_role;

-- ------------------------------------------------------------
-- 3. Trigger: enforce format on every profiles write
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_username_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF NEW.username IS NULL THEN
        RETURN NEW;
    END IF;

    NEW.username := public.normalize_username(NEW.username);

    IF NEW.username IS NULL OR NEW.username !~ '^[a-z0-9_]{3,30}$' THEN
        RAISE EXCEPTION 'invalid username format'
            USING ERRCODE = '22023';
    END IF;

    -- Reserved names are blocked for normal users. Service-role/migration
    -- writes (auth.uid() IS NULL) and admins may still set them if needed.
    IF public.username_is_reserved(NEW.username)
       AND v_uid IS NOT NULL
       AND NOT public.is_admin() THEN
        RAISE EXCEPTION 'username is reserved'
            USING ERRCODE = '22023';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_username_rules ON public.profiles;
CREATE TRIGGER trg_enforce_profile_username_rules
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_profile_username_rules();

-- ------------------------------------------------------------
-- 4. Public availability RPC (anon allowed for sign-up page)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT public.username_candidate(p_username) IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.profiles p
           WHERE p.username = public.username_candidate(p_username)
       );
$$;

REVOKE ALL ON FUNCTION public.is_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(text)
    TO anon, authenticated, service_role;

-- ------------------------------------------------------------
-- 5. Self-service username update RPC
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_my_username(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_normalized text;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    v_normalized := public.normalize_username(p_username);

    IF v_normalized IS NULL OR v_normalized !~ '^[a-z0-9_]{3,30}$' THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_username');
    END IF;

    IF public.username_is_reserved(v_normalized) THEN
        RETURN jsonb_build_object('success', false, 'error', 'reserved_username');
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.username = v_normalized
          AND p.id <> v_uid
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'username_taken');
    END IF;

    INSERT INTO public.profiles (id, username)
    VALUES (v_uid, v_normalized)
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        updated_at = now();

    RETURN jsonb_build_object('success', true, 'username', v_normalized);
EXCEPTION
    WHEN unique_violation THEN
        RETURN jsonb_build_object('success', false, 'error', 'username_taken');
    WHEN check_violation THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_username');
END;
$$;

REVOKE ALL ON FUNCTION public.set_my_username(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_username(text)
    TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. Auth trigger: do not auto-fill invalid usernames
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
    v_username text;
BEGIN
    -- Only store a username when auth metadata already contains a valid,
    -- non-reserved, non-duplicate candidate. Otherwise the mandatory
    -- username modal collects it after first login.
    v_username := public.username_candidate(NEW.raw_user_meta_data->>'username');
    IF v_username IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.profiles p WHERE p.username = v_username
    ) THEN
        v_username := NULL;
    END IF;

    INSERT INTO public.profiles (id, username, full_name, avatar_url, semester, semester_manually_set)
    VALUES (
        NEW.id,
        v_username,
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
        NEW.raw_user_meta_data->>'avatar_url',
        COALESCE((
            SELECT (value->>'semester')::int
            FROM public.platform_settings
            WHERE key = 'default_semester'
        ), 1),
        false
    )
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- ------------------------------------------------------------
-- 7. Include username in the bootstrap RPC used by AuthContext
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_profile JSONB;
    v_role TEXT;
BEGIN
    -- IDOR fix: only self or admin may read another user's bootstrap data.
    -- public.is_admin() is the live no-arg helper (checks auth.uid()).
    IF auth.uid() IS DISTINCT FROM p_user_id
       AND NOT public.is_admin() THEN
        RETURN jsonb_build_object(
            'profile', NULL,
            'role', NULL,
            'ban_status', jsonb_build_object(
                'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
                'ban_expires_at', NULL, 'days_remaining', NULL,
                'requires_admin', false)
        );
    END IF;

    SELECT jsonb_build_object(
        'id', p.id,
        'display_name', COALESCE(p.display_name, p.full_name, au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name'),
        'avatar_url', p.avatar_url,
        'academic_level', COALESCE(p.academic_level, au.raw_user_meta_data->>'academic_level'),
        'academic_system', COALESCE(p.academic_system, au.raw_user_meta_data->>'academic_system'),
        'username', p.username,
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

    -- Live admins table uses roles: admin / doctor / student_admin.
    -- Map student_admin to 'admin' for the frontend role union.
    SELECT CASE a.role
               WHEN 'super_admin' THEN 'super_admin'
               WHEN 'admin' THEN 'admin'
               WHEN 'doctor' THEN 'doctor'
               WHEN 'student_admin' THEN 'admin'
               ELSE NULL
           END
      INTO v_role
    FROM public.admins a
    WHERE a.user_id = p_user_id
    ORDER BY CASE a.role
                 WHEN 'super_admin' THEN 0
                 WHEN 'admin' THEN 1
                 WHEN 'doctor' THEN 2
                 ELSE 3
             END
    LIMIT 1;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', jsonb_build_object(
            'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
            'ban_expires_at', NULL, 'days_remaining', NULL,
            'requires_admin', false
        )
    );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.get_user_initial_data(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_user_initial_data(uuid) TO authenticated, service_role;

COMMIT;

-- ============================================================
-- Verification snippets (run manually after applying):
--   SELECT is_username_available('student_2026');       -- anon/auth OK
--   SELECT set_my_username('my_username');              -- authenticated only
--   SELECT username FROM profiles WHERE username IS NOT NULL;
-- ============================================================
