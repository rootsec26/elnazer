-- ============================================================
-- Migration 135: Reverse WhatsApp Verification - gap fixes
-- 1) Allow REJECTED students to resubmit phones (back to
--    pending with a fresh code). Suspended/active stay blocked.
-- 2) student_phone uniqueness now only blocks phones that are
--    already verified or belong to an ACTIVE account (spec:
--    prevent duplicates among approved accounts).
-- 3) Add student_activation_profiles to the realtime
--    publication so the verification gate auto-refreshes.
-- ============================================================

CREATE OR REPLACE FUNCTION public.submit_student_verification(p_student_phone text, p_parent_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
    -- Suspended/active accounts cannot resubmit (admin decision stands).
    -- Rejected accounts MAY resubmit: they return to pending with a new code.
    IF FOUND AND r.account_status IN ('suspended') THEN
        RAISE EXCEPTION 'account_not_pending' USING ERRCODE = '42501';
    END IF;
    IF FOUND AND r.account_status = 'active' THEN
        RAISE EXCEPTION 'account_already_active' USING ERRCODE = '42501';
    END IF;

    -- Student phone must be unique among VERIFIED or ACTIVE accounts
    -- (and legacy student_profiles rows), not merely pending ones.
    IF EXISTS (
        SELECT 1 FROM public.student_activation_profiles
         WHERE student_phone = v_student
           AND user_id <> v_uid
           AND (student_phone_verified OR account_status = 'active')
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
$function$;

-- Realtime: let the verification gate react to admin approve/reject instantly.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'student_activation_profiles'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.student_activation_profiles;
    END IF;
END $$;
