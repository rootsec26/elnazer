-- ============================================================
-- Global phone gate: students missing student_phone or
-- parent_phone in student_activation_profiles must be forced to
-- enter them before using the platform.
--
-- 1) get_my_activation_status: needs_setup is now true whenever
--    either phone is missing/blank — regardless of account_status.
-- 2) is_account_active: an 'active' row with missing phones no
--    longer counts as active (DB-level enforcement via the
--    restrictive activation_required_* policies).
-- 3) submit_student_verification: allow an 'active' account to
--    submit phones ONLY while phones are still missing (goes back
--    to 'pending' + WhatsApp verification). Active accounts that
--    already have both phones remain locked ('account_already_active').
-- ============================================================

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
        'needs_setup', (
            r.student_phone IS NULL OR btrim(r.student_phone) = ''
            OR r.parent_phone IS NULL OR btrim(r.parent_phone) = ''
        ),
        'is_admin', public.is_activation_admin()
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
    v_status  TEXT;
    v_student TEXT;
    v_parent  TEXT;
BEGIN
    IF p_user_id IS NULL THEN
        RETURN false;
    END IF;
    -- Admins/doctors/viewers are never blocked by the student activation system.
    IF public.is_admin(p_user_id) THEN
        RETURN true;
    END IF;
    SELECT account_status, student_phone, parent_phone
      INTO v_status, v_student, v_parent
      FROM public.student_activation_profiles
     WHERE user_id = p_user_id;
    -- No row => legacy/existing account => active (frontend gate still applies).
    IF NOT FOUND THEN
        RETURN true;
    END IF;
    IF COALESCE(v_status,'active') <> 'active' THEN
        RETURN false;
    END IF;
    -- Active but missing either phone => still gated until phones are saved
    -- and WhatsApp verification completes.
    RETURN (
        v_student IS NOT NULL AND btrim(v_student) <> ''
        AND v_parent IS NOT NULL AND btrim(v_parent) <> ''
    );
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
    -- Active accounts may only submit while a phone is still missing;
    -- otherwise phones are locked ('account_already_active').
    IF FOUND AND r.account_status = 'active'
       AND r.student_phone IS NOT NULL AND btrim(r.student_phone) <> ''
       AND r.parent_phone IS NOT NULL AND btrim(r.parent_phone) <> '' THEN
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

REVOKE ALL ON FUNCTION public.get_my_activation_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_account_active(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_student_verification(TEXT,TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_activation_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_account_active(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_student_verification(TEXT,TEXT) TO authenticated;
