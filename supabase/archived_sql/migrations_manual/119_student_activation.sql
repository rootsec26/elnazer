-- =====================================================================
-- 119_student_activation.sql
-- WhatsApp reverse-verification + manual admin activation.
-- Safe/idempotent: existing users have NO row in student_activation_profiles
-- and are treated as ACTIVE. New students submit phones once and stay
-- pending until an admin activates them.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- 1) Tables
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_activation_profiles (
    user_id                  UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    student_phone            TEXT,
    parent_phone             TEXT,
    verification_code        TEXT,
    student_phone_verified   BOOLEAN NOT NULL DEFAULT false,
    parent_phone_verified    BOOLEAN NOT NULL DEFAULT false,
    account_status           TEXT NOT NULL DEFAULT 'pending'
                             CHECK (account_status IN ('pending','active','rejected','suspended')),
    activated_at             TIMESTAMPTZ,
    activated_by             UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    admin_notes              TEXT,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS student_activation_student_phone_key
    ON public.student_activation_profiles (student_phone)
    WHERE student_phone IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS student_activation_verification_code_key
    ON public.student_activation_profiles (verification_code)
    WHERE verification_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS student_activation_status_idx
    ON public.student_activation_profiles (account_status);

CREATE TABLE IF NOT EXISTS public.admin_activation_activity (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    student_id  UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    action      TEXT NOT NULL,
    details     JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS admin_activation_activity_student_idx
    ON public.admin_activation_activity (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS admin_activation_activity_admin_idx
    ON public.admin_activation_activity (admin_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_rate_limits (
    user_id       UUID NOT NULL,
    scope         TEXT NOT NULL,
    window_start  TIMESTAMPTZ NOT NULL,
    window_secs   INTEGER NOT NULL,
    hits          INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, scope, window_start, window_secs)
);

ALTER TABLE public.student_activation_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activation_activity     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_rate_limits              ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.student_activation_profiles FROM anon, authenticated;
REVOKE ALL ON public.admin_activation_activity     FROM anon, authenticated;
REVOKE ALL ON public.user_rate_limits              FROM anon, authenticated;

-- Students may read ONLY their own activation row (admins use RPCs, not direct reads).
GRANT SELECT ON public.student_activation_profiles TO authenticated;

DROP POLICY IF EXISTS student_activation_select_own_or_admin ON public.student_activation_profiles;
CREATE POLICY student_activation_select_own_or_admin
    ON public.student_activation_profiles
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.admins
             WHERE user_id = auth.uid()
               AND role IN ('admin','super_admin')
        )
    );

-- No direct write policies: all writes go through SECURITY DEFINER RPCs.

-- ---------------------------------------------------------------------
-- 2) Helpers
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_activation_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.admins
         WHERE user_id = auth.uid()
           AND role IN ('admin','super_admin')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_account_active(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_status TEXT;
BEGIN
    IF p_user_id IS NULL THEN
        RETURN false;
    END IF;
    -- Admins/doctors/viewers are never blocked by the student activation system.
    IF public.is_admin(p_user_id) THEN
        RETURN true;
    END IF;
    SELECT account_status INTO v_status
      FROM public.student_activation_profiles
     WHERE user_id = p_user_id;
    -- No row => legacy/existing account => active.
    IF NOT FOUND THEN
        RETURN true;
    END IF;
    RETURN COALESCE(v_status,'active') = 'active';
END;
$$;

CREATE OR REPLACE FUNCTION public.normalize_egyptian_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_digits TEXT;
BEGIN
    IF p_phone IS NULL THEN RETURN NULL; END IF;
    v_digits := regexp_replace(p_phone, '\D', '', 'g');
    IF v_digits IS NULL OR v_digits = '' THEN RETURN NULL; END IF;
    -- 0020... international prefix
    IF v_digits LIKE '00%' THEN
        v_digits := substring(v_digits from 3);
    END IF;
    -- Local 01XXXXXXXXX (11 digits) -> 201XXXXXXXXX (12 digits)
    IF v_digits ~ '^01[0-2,5][0-9]{8}$' THEN
        v_digits := '2' || v_digits;
    -- Already international 201XXXXXXXXX
    ELSIF v_digits ~ '^20[0-9]{10}$' THEN
        NULL;
    -- Bare national significant number 1XXXXXXXXX (10 digits)
    ELSIF v_digits ~ '^1[0-2,5][0-9]{8}$' THEN
        v_digits := '20' || v_digits;
    END IF;
    RETURN v_digits;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_valid_egyptian_phone(p_phone TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
    SELECT public.normalize_egyptian_phone(p_phone) ~ '^20(10|11|12|15)[0-9]{8}$';
$$;

CREATE OR REPLACE FUNCTION public.generate_activation_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
-- pgcrypto lives in the `extensions` schema on Supabase; include it so
-- gen_random_bytes resolves regardless of which schema it was installed into.
SET search_path = pg_catalog, public, extensions
AS $$
DECLARE
    v_bytes BYTEA;
    v_num  BIGINT;
    v_i    INT := 0;
BEGIN
    LOOP
        v_bytes := gen_random_bytes(4);
        v_num := (
            (get_byte(v_bytes,0)::BIGINT << 24) |
            (get_byte(v_bytes,1)::BIGINT << 16) |
            (get_byte(v_bytes,2)::BIGINT << 8)  |
             get_byte(v_bytes,3)::BIGINT
        ) & 4294967295;
        -- Rejection sampling: keep values below largest multiple of 900000
        -- below 2^32 to avoid modulo bias.
        EXIT WHEN v_num < 4294000000 OR v_i >= 16;
        v_i := v_i + 1;
    END LOOP;
    RETURN (100000 + (v_num % 900000))::TEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_unique_activation_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_code TEXT;
    v_i    INT := 0;
BEGIN
    LOOP
        v_code := public.generate_activation_code();
        EXIT WHEN NOT EXISTS (
            SELECT 1 FROM public.student_activation_profiles
             WHERE verification_code = v_code
        );
        v_i := v_i + 1;
        IF v_i >= 20 THEN
            RAISE EXCEPTION 'could not allocate unique verification code';
        END IF;
    END LOOP;
    RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_user_rate_limit(
    p_scope          TEXT,
    p_max            INTEGER,
    p_window_seconds INTEGER DEFAULT 300
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_window_start TIMESTAMPTZ;
    v_hits INTEGER;
BEGIN
    IF v_uid IS NULL THEN RETURN false; END IF;
    IF p_scope IS NULL OR length(p_scope) = 0 OR p_max IS NULL OR p_max <= 0 THEN
        RETURN false;
    END IF;
    v_window_start := to_timestamp(
        floor(extract(epoch FROM now()) / GREATEST(p_window_seconds,1)) * GREATEST(p_window_seconds,1)
    );
    INSERT INTO public.user_rate_limits (user_id, scope, window_start, window_secs, hits)
    VALUES (v_uid, left(p_scope,80), v_window_start, p_window_seconds, 1)
    ON CONFLICT (user_id, scope, window_start, window_secs)
    DO UPDATE SET hits = public.user_rate_limits.hits + 1
    RETURNING hits INTO v_hits;

    IF random() < 0.02 THEN
        DELETE FROM public.user_rate_limits
         WHERE window_start < now() - interval '1 day';
    END IF;

    RETURN v_hits <= p_max;
END;
$$;

-- ---------------------------------------------------------------------
-- 3) Student-facing RPCs
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_activation_status()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    r     public.student_activation_profiles%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;

    SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = v_uid;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'account_status','active',
            'student_phone',NULL,
            'parent_phone',NULL,
            'verification_code',NULL,
            'student_phone_verified',false,
            'parent_phone_verified',false,
            'admin_notes',NULL,
            'activated_at',NULL,
            'has_activation_row',false,
            'needs_setup',false,
            'is_admin',public.is_activation_admin()
        );
    END IF;

    RETURN jsonb_build_object(
        'account_status', r.account_status,
        'student_phone', r.student_phone,
        'parent_phone', r.parent_phone,
        'verification_code', r.verification_code,
        'student_phone_verified', r.student_phone_verified,
        'parent_phone_verified', r.parent_phone_verified,
        'admin_notes', r.admin_notes,
        'activated_at', r.activated_at,
        'has_activation_row', true,
        'needs_setup', (r.account_status = 'pending' AND (r.student_phone IS NULL OR r.parent_phone IS NULL)),
        'is_admin', public.is_activation_admin()
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_my_activation_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_status JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;
    IF public.is_activation_admin() THEN
        RETURN public.get_my_activation_status();
    END IF;
    INSERT INTO public.student_activation_profiles (user_id, account_status)
    VALUES (v_uid, 'pending')
    ON CONFLICT (user_id) DO NOTHING;
    RETURN public.get_my_activation_status();
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_student_verification(
    p_student_phone TEXT,
    p_parent_phone  TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid       UUID := auth.uid();
    v_student   TEXT;
    v_parent    TEXT;
    r           public.student_activation_profiles%ROWTYPE;
    v_code      TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;
    IF NOT public.consume_user_rate_limit('verification_submit', 5, 300) THEN
        RAISE EXCEPTION 'rate_limited' USING ERRCODE = '42900';
    END IF;

    v_student := public.normalize_egyptian_phone(p_student_phone);
    v_parent  := public.normalize_egyptian_phone(p_parent_phone);

    IF v_student IS NULL OR NOT public.is_valid_egyptian_phone(v_student) THEN
        RAISE EXCEPTION 'invalid_student_phone' USING ERRCODE = '22023';
    END IF;
    IF v_parent IS NULL OR NOT public.is_valid_egyptian_phone(v_parent) THEN
        RAISE EXCEPTION 'invalid_parent_phone' USING ERRCODE = '22023';
    END IF;
    IF v_student = v_parent THEN
        RAISE EXCEPTION 'phones_must_differ' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = v_uid;

    -- Once an admin has confirmed either number, phones are locked.
    IF FOUND AND (r.student_phone_verified OR r.parent_phone_verified) THEN
        RAISE EXCEPTION 'phones_locked_by_admin' USING ERRCODE = '42501';
    END IF;
    IF FOUND AND r.account_status IN ('rejected','suspended') THEN
        RAISE EXCEPTION 'account_not_pending' USING ERRCODE = '42501';
    END IF;
    IF FOUND AND r.account_status = 'active' THEN
        RAISE EXCEPTION 'account_already_active' USING ERRCODE = '42501';
    END IF;

    -- Student phone must be unique across activation profiles AND legacy student_profiles.
    IF EXISTS (
        SELECT 1 FROM public.student_activation_profiles
         WHERE student_phone = v_student AND user_id <> v_uid
    ) THEN
        RAISE EXCEPTION 'student_phone_taken' USING ERRCODE = '23505';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.student_profiles sp
         WHERE sp.user_id <> v_uid
           AND public.normalize_egyptian_phone(sp.student_phone) = v_student
    ) THEN
        RAISE EXCEPTION 'student_phone_taken' USING ERRCODE = '23505';
    END IF;

    v_code := public.generate_unique_activation_code();

    INSERT INTO public.student_activation_profiles (
        user_id, student_phone, parent_phone, verification_code,
        student_phone_verified, parent_phone_verified,
        account_status, activated_at, activated_by, admin_notes
    ) VALUES (
        v_uid, v_student, v_parent, v_code,
        false, false,
        'pending', NULL, NULL, NULL
    )
    ON CONFLICT (user_id) DO UPDATE SET
        student_phone            = EXCLUDED.student_phone,
        parent_phone             = EXCLUDED.parent_phone,
        verification_code        = EXCLUDED.verification_code,
        student_phone_verified   = false,
        parent_phone_verified    = false,
        account_status           = 'pending',
        activated_at             = NULL,
        activated_by             = NULL,
        admin_notes              = NULL,
        updated_at               = now();

    RETURN public.get_my_activation_status();
END;
$$;

-- Future WhatsApp webhook hook (service_role only). Not wired to a provider yet.
CREATE OR REPLACE FUNCTION public.mark_phone_verified(p_code TEXT, p_from_phone TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_code   TEXT := upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g'));
    v_phone  TEXT := public.normalize_egyptian_phone(p_from_phone);
    r        public.student_activation_profiles%ROWTYPE;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF v_code !~ '^[0-9]{6}$' OR v_phone IS NULL THEN
        RETURN jsonb_build_object('matched', false);
    END IF;
    SELECT * INTO r FROM public.student_activation_profiles
     WHERE verification_code = v_code;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('matched', false);
    END IF;
    IF v_phone = r.student_phone THEN
        UPDATE public.student_activation_profiles
           SET student_phone_verified = true, updated_at = now()
         WHERE user_id = r.user_id;
        RETURN jsonb_build_object('matched', true, 'phone_type','student');
    ELSIF v_phone = r.parent_phone THEN
        UPDATE public.student_activation_profiles
           SET parent_phone_verified = true, updated_at = now()
         WHERE user_id = r.user_id;
        RETURN jsonb_build_object('matched', true, 'phone_type','parent');
    END IF;
    RETURN jsonb_build_object('matched', false);
END;
$$;

-- ---------------------------------------------------------------------
-- 4) Admin RPCs
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_activation_list(
    p_tab       TEXT DEFAULT 'pending',
    p_search    TEXT DEFAULT '',
    p_page      INTEGER DEFAULT 1,
    p_page_size INTEGER DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_phone   TEXT;
    v_digits  TEXT;
    v_offset  INTEGER;
    v_result  JSONB;
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_phone  := public.normalize_egyptian_phone(p_search);
    v_digits := regexp_replace(coalesce(p_search,''), '\D', '', 'g');
    v_offset := GREATEST((coalesce(p_page,1)-1),0) * GREATEST(coalesce(p_page_size,20),1);

    WITH base AS (
        SELECT
            u.id,
            u.email,
            u.created_at,
            u.last_sign_in_at,
            COALESCE(
                NULLIF(btrim(coalesce(p.full_name,'')),'') ,
                NULLIF(btrim(coalesce(p.display_name,'')),'') ,
                NULLIF(btrim(coalesce(sp.first_name,'') || ' ' || coalesce(sp.last_name,'')),'') ,
                NULLIF(btrim(coalesce(u.raw_user_meta_data->>'full_name','')),''),
                u.email
            ) AS full_name,
            COALESCE(p.academic_level, sp.academic_level, u.raw_user_meta_data->>'academic_level') AS academic_level,
            COALESCE(a.account_status,'active') AS account_status,
            a.student_phone,
            a.parent_phone,
            a.verification_code,
            COALESCE(a.student_phone_verified,false) AS student_phone_verified,
            COALESCE(a.parent_phone_verified,false)  AS parent_phone_verified,
            a.admin_notes,
            a.activated_at,
            a.created_at AS activation_created_at,
            COALESCE(a.created_at, u.created_at) AS sort_at
        FROM auth.users u
        LEFT JOIN public.profiles p           ON p.id = u.id
        LEFT JOIN public.student_profiles sp   ON sp.user_id = u.id
        LEFT JOIN public.student_activation_profiles a ON a.user_id = u.id
        WHERE NOT EXISTS (
            SELECT 1 FROM public.admins ad WHERE ad.user_id = u.id
        )
    ),
    filtered AS (
        SELECT *
        FROM base b
        WHERE
            (p_search IS NULL OR btrim(p_search) = '')
            OR (
                v_phone IS NOT NULL
                AND (b.student_phone = v_phone OR b.parent_phone = v_phone)
            )
            OR (
                v_digits <> ''
                AND (
                    coalesce(b.student_phone,'') LIKE '%' || v_digits || '%'
                    OR coalesce(b.parent_phone,'')  LIKE '%' || v_digits || '%'
                    OR coalesce(b.verification_code,'') LIKE '%' || upper(v_digits) || '%'
                )
            )
            OR (
                btrim(p_search) <> ''
                AND (
                    lower(coalesce(b.full_name,'')) LIKE '%' || lower(btrim(p_search)) || '%'
                    OR lower(coalesce(b.email,''))    LIKE '%' || lower(btrim(p_search)) || '%'
                )
            )
    ),
    counts AS (
        SELECT
            count(*) AS all_count,
            count(*) FILTER (WHERE account_status='pending')   AS pending_count,
            count(*) FILTER (WHERE account_status='active')    AS active_count,
            count(*) FILTER (WHERE account_status='rejected')  AS rejected_count,
            count(*) FILTER (WHERE account_status='suspended') AS suspended_count
        FROM filtered
    ),
    tabbed AS (
        SELECT *
        FROM filtered
        WHERE CASE coalesce(nullif(btrim(p_tab),''),'pending')
            WHEN 'pending'   THEN account_status='pending'
            WHEN 'active'    THEN account_status='active'
            WHEN 'rejected'  THEN account_status='rejected'
            WHEN 'suspended' THEN account_status='suspended'
            ELSE true
        END
    ),
    paged AS (
        SELECT *
        FROM tabbed
        ORDER BY sort_at DESC NULLS LAST, id
        LIMIT GREATEST(coalesce(p_page_size,20),1)
        OFFSET v_offset
    )
    SELECT jsonb_build_object(
        'rows', COALESCE((
            SELECT jsonb_agg(to_jsonb(x) ORDER BY x.sort_at DESC NULLS LAST, x.id)
            FROM paged x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM tabbed),
        'page', GREATEST(coalesce(p_page,1),1),
        'page_size', GREATEST(coalesce(p_page_size,20),1),
        'counts', (SELECT jsonb_build_object(
            'all', all_count,
            'pending', pending_count,
            'active', active_count,
            'rejected', rejected_count,
            'suspended', suspended_count
        ) FROM counts)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activation_set_phone_verified(
    p_student_id UUID,
    p_phone_type TEXT,
    p_verified   BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF p_phone_type NOT IN ('student','parent') THEN
        RAISE EXCEPTION 'invalid_phone_type' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.student_activation_profiles (user_id, account_status)
    VALUES (p_student_id, 'active')
    ON CONFLICT (user_id) DO NOTHING;

    IF p_phone_type = 'student' THEN
        UPDATE public.student_activation_profiles
           SET student_phone_verified = COALESCE(p_verified,false), updated_at = now()
         WHERE user_id = p_student_id;
    ELSE
        UPDATE public.student_activation_profiles
           SET parent_phone_verified = COALESCE(p_verified,false), updated_at = now()
         WHERE user_id = p_student_id;
    END IF;

    INSERT INTO public.admin_activation_activity (admin_id, student_id, action, details)
    VALUES (v_uid, p_student_id,
            CASE WHEN COALESCE(p_verified,false) THEN 'phone_verified' ELSE 'phone_unverified' END,
            jsonb_build_object('phone_type', p_phone_type));

    RETURN jsonb_build_object('success', true, 'phone_type', p_phone_type, 'verified', COALESCE(p_verified,false));
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activation_update_phones(
    p_student_id    UUID,
    p_student_phone TEXT,
    p_parent_phone  TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid      UUID := auth.uid();
    v_student  TEXT := public.normalize_egyptian_phone(p_student_phone);
    v_parent   TEXT := public.normalize_egyptian_phone(p_parent_phone);
    r          public.student_activation_profiles%ROWTYPE;
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF v_student IS NULL OR NOT public.is_valid_egyptian_phone(v_student) THEN
        RAISE EXCEPTION 'invalid_student_phone' USING ERRCODE = '22023';
    END IF;
    IF v_parent IS NULL OR NOT public.is_valid_egyptian_phone(v_parent) THEN
        RAISE EXCEPTION 'invalid_parent_phone' USING ERRCODE = '22023';
    END IF;
    IF v_student = v_parent THEN
        RAISE EXCEPTION 'phones_must_differ' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.student_activation_profiles
         WHERE student_phone = v_student AND user_id <> p_student_id
    ) THEN
        RAISE EXCEPTION 'student_phone_taken' USING ERRCODE = '23505';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.student_profiles sp
         WHERE sp.user_id <> p_student_id
           AND public.normalize_egyptian_phone(sp.student_phone) = v_student
    ) THEN
        RAISE EXCEPTION 'student_phone_taken' USING ERRCODE = '23505';
    END IF;

    SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = p_student_id;

    INSERT INTO public.student_activation_profiles (
        user_id, student_phone, parent_phone, verification_code,
        student_phone_verified, parent_phone_verified,
        account_status, activated_at, activated_by, admin_notes
    ) VALUES (
        p_student_id, v_student, v_parent,
        CASE WHEN r.verification_code IS NULL THEN public.generate_unique_activation_code() ELSE r.verification_code END,
        false, false,
        COALESCE(r.account_status,'active'), r.activated_at, r.activated_by, r.admin_notes
    )
    ON CONFLICT (user_id) DO UPDATE SET
        student_phone          = EXCLUDED.student_phone,
        parent_phone           = EXCLUDED.parent_phone,
        student_phone_verified = false,
        parent_phone_verified  = false,
        updated_at             = now();

    INSERT INTO public.admin_activation_activity (admin_id, student_id, action, details)
    VALUES (v_uid, p_student_id, 'phones_updated',
            jsonb_build_object('student_phone', v_student, 'parent_phone', v_parent));

    RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activation_set_status(
    p_student_id UUID,
    p_status     TEXT,
    p_notes      TEXT DEFAULT NULL,
    p_force      BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    r     public.student_activation_profiles%ROWTYPE;
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF p_status NOT IN ('pending','active','rejected','suspended') THEN
        RAISE EXCEPTION 'invalid_status' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = p_student_id;

    IF p_status = 'active' AND NOT COALESCE(p_force,false) THEN
        IF NOT FOUND OR NOT (r.student_phone_verified AND r.parent_phone_verified) THEN
            RAISE EXCEPTION 'activation_requires_verified_phones' USING ERRCODE = '22023';
        END IF;
    END IF;

    INSERT INTO public.student_activation_profiles (user_id, account_status)
    VALUES (p_student_id, p_status)
    ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.student_activation_profiles
       SET account_status = p_status,
           activated_at   = CASE WHEN p_status='active' THEN now() ELSE activated_at END,
           activated_by   = CASE WHEN p_status='active' THEN v_uid ELSE activated_by END,
           admin_notes    = COALESCE(p_notes, admin_notes),
           updated_at     = now()
     WHERE user_id = p_student_id;

    INSERT INTO public.admin_activation_activity (admin_id, student_id, action, details)
    VALUES (v_uid, p_student_id, 'status_changed',
            jsonb_build_object('status', p_status, 'notes', p_notes, 'forced', COALESCE(p_force,false)));

    RETURN jsonb_build_object('success', true, 'account_status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activation_regenerate_code(p_student_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM public.student_activation_profiles
         WHERE user_id = p_student_id AND student_phone IS NOT NULL AND parent_phone IS NOT NULL
    ) THEN
        RAISE EXCEPTION 'activation_phones_missing' USING ERRCODE = '22023';
    END IF;

    UPDATE public.student_activation_profiles
       SET verification_code = public.generate_unique_activation_code(), updated_at = now()
     WHERE user_id = p_student_id;

    INSERT INTO public.admin_activation_activity (admin_id, student_id, action, details)
    VALUES (v_uid, p_student_id, 'code_regenerated', '{}'::jsonb);

    RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_activation_bulk_activate(p_student_ids UUID[])
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid      UUID := auth.uid();
    v_id       UUID;
    v_activated UUID[] := ARRAY[]::UUID[];
    v_skipped  JSONB := '[]'::jsonb;
    r          public.student_activation_profiles%ROWTYPE;
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    IF p_student_ids IS NULL OR array_length(p_student_ids,1) IS NULL THEN
        RETURN jsonb_build_object('activated', '[]'::jsonb, 'skipped', '[]'::jsonb);
    END IF;

    FOREACH v_id IN ARRAY p_student_ids LOOP
        SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = v_id;
        IF FOUND AND r.student_phone_verified AND r.parent_phone_verified THEN
            UPDATE public.student_activation_profiles
               SET account_status='active', activated_at=now(), activated_by=v_uid, updated_at=now()
             WHERE user_id = v_id;
            INSERT INTO public.admin_activation_activity (admin_id, student_id, action, details)
            VALUES (v_uid, v_id, 'bulk_activated', '{}'::jsonb);
            v_activated := array_append(v_activated, v_id);
        ELSE
            v_skipped := v_skipped || jsonb_build_object(
                'id', v_id,
                'reason', CASE WHEN NOT FOUND THEN 'no_activation_row' ELSE 'phones_not_verified' END
            );
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'activated', to_jsonb(v_activated),
        'skipped', v_skipped
    );
END;
$$;

-- ---------------------------------------------------------------------
-- 5) updated_at trigger
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.student_activation_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS student_activation_profiles_updated_at ON public.student_activation_profiles;
CREATE TRIGGER student_activation_profiles_updated_at
    BEFORE UPDATE ON public.student_activation_profiles
    FOR EACH ROW EXECUTE FUNCTION public.student_activation_set_updated_at();

-- ---------------------------------------------------------------------
-- 6) DB-level enforcement on protected content tables.
--    Restrictive policies AND with existing permissive policies, so we do
--    not need to know every legacy policy name. service_role bypasses RLS.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_account_activation_on_table(p_table TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_relkind "char";
BEGIN
    SELECT c.relkind INTO v_relkind
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = p_table;
    IF v_relkind IS NULL OR v_relkind NOT IN ('r', 'p') THEN RETURN; END IF;

    EXECUTE format('DROP POLICY IF EXISTS activation_required_select ON public.%I', p_table);
    EXECUTE format('DROP POLICY IF EXISTS activation_required_insert ON public.%I', p_table);
    EXECUTE format('DROP POLICY IF EXISTS activation_required_update ON public.%I', p_table);
    EXECUTE format('DROP POLICY IF EXISTS activation_required_delete ON public.%I', p_table);

    EXECUTE format(
        'CREATE POLICY activation_required_select ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (public.is_account_active(auth.uid()))',
        p_table
    );
    EXECUTE format(
        'CREATE POLICY activation_required_insert ON public.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.is_account_active(auth.uid()))',
        p_table
    );
    EXECUTE format(
        'CREATE POLICY activation_required_update ON public.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()))',
        p_table
    );
    EXECUTE format(
        'CREATE POLICY activation_required_delete ON public.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.is_account_active(auth.uid()))',
        p_table
    );
END;
$$;

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'summaries','quizzes','quiz_questions','quiz_attempts',
        'courses','enrollments','course_summaries','course_videos','course_files',
        'units','unit_videos','unit_files',
        'lecture_progress','video_progress','video_notes','student_notes',
        'notifications','appeals',
        'assistant_messages','analytics','chats','messages','chat_participants',
        'ai_summaries','aura_sessions','aura_messages','aura_turn_analysis',
        'aura_lesson_specs','aura_verdicts','aura_free_conversations','aura_free_messages',
        'student_mistakes','course_enrollment_progress','review_details',
        'monthly_leaderboard','issued_certificates','secret_room_quiz_attempts'
    ];
BEGIN
    FOREACH t IN ARRAY tables LOOP
        PERFORM public.enforce_account_activation_on_table(t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 7) Grants
-- ---------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.is_activation_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_account_active(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.normalize_egyptian_phone(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_valid_egyptian_phone(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.generate_activation_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_unique_activation_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_user_rate_limit(TEXT,INTEGER,INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_activation_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ensure_my_activation_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_student_verification(TEXT,TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_phone_verified(TEXT,TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_activation_list(TEXT,TEXT,INTEGER,INTEGER) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_set_phone_verified(UUID,TEXT,BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_update_phones(UUID,TEXT,TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_set_status(UUID,TEXT,TEXT,BOOLEAN) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_regenerate_code(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_bulk_activate(UUID[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.enforce_account_activation_on_table(TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_activation_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_account_active(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.normalize_egyptian_phone(TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_valid_egyptian_phone(TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.consume_user_rate_limit(TEXT,INTEGER,INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_activation_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_my_activation_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_student_verification(TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_phone_verified(TEXT,TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_activation_list(TEXT,TEXT,INTEGER,INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_set_phone_verified(UUID,TEXT,BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_update_phones(UUID,TEXT,TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_set_status(UUID,TEXT,TEXT,BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_regenerate_code(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_bulk_activate(UUID[]) TO authenticated;

-- =====================================================================
-- ROLLBACK (manual):
--   DROP FUNCTION IF EXISTS public.admin_activation_bulk_activate(UUID[]);
--   DROP FUNCTION IF EXISTS public.admin_activation_regenerate_code(UUID);
--   DROP FUNCTION IF EXISTS public.admin_activation_set_status(UUID,TEXT,TEXT,BOOLEAN);
--   DROP FUNCTION IF EXISTS public.admin_activation_update_phones(UUID,TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.admin_activation_set_phone_verified(UUID,TEXT,BOOLEAN);
--   DROP FUNCTION IF EXISTS public.admin_activation_list(TEXT,TEXT,INTEGER,INTEGER);
--   DROP FUNCTION IF EXISTS public.mark_phone_verified(TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.submit_student_verification(TEXT,TEXT);
--   DROP FUNCTION IF EXISTS public.ensure_my_activation_profile();
--   DROP FUNCTION IF EXISTS public.get_my_activation_status();
--   DROP FUNCTION IF EXISTS public.consume_user_rate_limit(TEXT,INTEGER,INTEGER);
--   DROP FUNCTION IF EXISTS public.generate_unique_activation_code();
--   DROP FUNCTION IF EXISTS public.generate_activation_code();
--   DROP FUNCTION IF EXISTS public.is_valid_egyptian_phone(TEXT);
--   DROP FUNCTION IF EXISTS public.normalize_egyptian_phone(TEXT);
--   DROP FUNCTION IF EXISTS public.is_account_active(UUID);
--   DROP FUNCTION IF EXISTS public.is_activation_admin();
--   DROP FUNCTION IF EXISTS public.student_activation_set_updated_at();
--   DROP FUNCTION IF EXISTS public.enforce_account_activation_on_table(TEXT);
--   DROP TABLE IF EXISTS public.user_rate_limits;
--   DROP TABLE IF EXISTS public.admin_activation_activity;
--   DROP TABLE IF EXISTS public.student_activation_profiles;
--   -- Remove restrictive policies:
--   DO $$ DECLARE t TEXT; BEGIN
--     FOREACH t IN ARRAY ARRAY['summaries','quizzes', /* ...same list... */] LOOP
--       EXECUTE format('DROP POLICY IF EXISTS activation_required_select ON public.%I', t);
--       EXECUTE format('DROP POLICY IF EXISTS activation_required_insert ON public.%I', t);
--       EXECUTE format('DROP POLICY IF EXISTS activation_required_update ON public.%I', t);
--       EXECUTE format('DROP POLICY IF EXISTS activation_required_delete ON public.%I', t);
--     END LOOP;
--   END $$;
-- =====================================================================
