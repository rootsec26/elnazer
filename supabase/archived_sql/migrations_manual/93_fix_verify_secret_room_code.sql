-- =====================================================================
-- Migration 93: Harden verify_secret_room_code
--
-- Problems fixed:
--   1. p_user_email was trusted from the caller → anyone could verify a
--      code "as" any student email (anon-callable RPC).
--   2. No authentication requirement (anon + PUBLIC had EXECUTE).
--   3. No rate limiting on code guessing.
--   4. SECURITY DEFINER without SET search_path.
--
-- NOTE: The frontend never calls this RPC (the live secret-room flow uses
-- validate_secret_room_access). Signature/return shape is preserved.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.verify_secret_room_code(
    p_code        TEXT,
    p_user_email  TEXT DEFAULT NULL  -- KEPT for signature compatibility; IGNORED
)
RETURNS TABLE(
    is_valid          BOOLEAN,
    can_enter         BOOLEAN,
    reason            TEXT,
    remaining_uses    INTEGER,
    code_id           UUID,
    room_title        TEXT,
    room_description  TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_code_record      secret_room_codes%ROWTYPE;
    v_user_id          UUID;
    v_user_email       TEXT;
    v_device_fingerprint TEXT;
    v_rate             JSONB;
BEGIN
    -- 1. Authentication is mandatory — identity comes from the JWT only.
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN QUERY SELECT false, false, 'Login required', 0, NULL::UUID, NULL::TEXT, NULL::TEXT;
        RETURN;
    END IF;

    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
    IF v_user_email IS NULL THEN
        RETURN QUERY SELECT false, false, 'Login required', 0, NULL::UUID, NULL::TEXT, NULL::TEXT;
        RETURN;
    END IF;

    -- 2. Rate limit: 10 attempts / 10 minutes per user (existing helper).
    v_rate := public.check_rate_limit_database(
        p_user_id       => v_user_id,
        p_ip_address    => NULL,
        p_endpoint      => 'verify_secret_room_code',
        p_max_requests  => 10,
        p_window_seconds=> 600
    );
    IF COALESCE((v_rate->>'allowed')::BOOLEAN, false) = false THEN
        RETURN QUERY SELECT false, false, 'Too many attempts. Please try again later.', 0, NULL::UUID, NULL::TEXT, NULL::TEXT;
        RETURN;
    END IF;

    -- Device fingerprint (unchanged logic)
    v_device_fingerprint := md5(
        COALESCE(current_setting('request.headers', true)::jsonb->>'user-agent', '') ||
        COALESCE(inet_client_addr()::TEXT, '')
    );

    -- Find the code
    SELECT * INTO v_code_record
    FROM secret_room_codes
    WHERE code = p_code
    LIMIT 1;

    IF v_code_record IS NULL THEN
        RETURN QUERY SELECT false, false, 'الكود غير صالح أو غير موجود', 0, NULL::UUID, NULL::TEXT, NULL::TEXT;
        RETURN;
    END IF;

    IF NOT v_code_record.is_active THEN
        RETURN QUERY SELECT false, false, 'الكود غير مفعل', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description;
        RETURN;
    END IF;

    IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < now() THEN
        RETURN QUERY SELECT false, false, 'انتهت صلاحية الكود', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description;
        RETURN;
    END IF;

    IF v_code_record.current_uses >= v_code_record.max_uses THEN
        RETURN QUERY SELECT false, false, 'تم استنفاد عدد مرات الدخول', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description;
        RETURN;
    END IF;

    -- Email binding now uses ONLY the authenticated user's email.
    IF v_code_record.student_email IS NOT NULL AND lower(v_code_record.student_email) <> lower(v_user_email) THEN
        RETURN QUERY SELECT false, false, 'هذا الكود مخصص لطالب آخر', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description;
        RETURN;
    END IF;

    -- Success: update usage + audit entry (unchanged)
    UPDATE secret_room_codes
    SET
        current_uses = current_uses + 1,
        last_used_at = now(),
        first_used_at = COALESCE(first_used_at, now()),
        is_used = true,
        use_history = use_history || jsonb_build_object(
            'entered_at', now(),
            'ip_address', inet_client_addr()::TEXT,
            'user_agent', current_setting('request.headers', true)::jsonb->>'user-agent'
        )
    WHERE id = v_code_record.id;

    INSERT INTO secret_room_entries (
        code_id, code, student_email, student_id, student_name,
        ip_address, user_agent, device_fingerprint
    )
    VALUES (
        v_code_record.id, p_code, v_user_email, v_user_id, v_code_record.student_name,
        inet_client_addr()::TEXT,
        current_setting('request.headers', true)::jsonb->>'user-agent',
        v_device_fingerprint
    );

    RETURN QUERY SELECT
        true,
        true,
        'الكود صالح - يمكنك الدخول للغرفة السرية',
        v_code_record.max_uses - v_code_record.current_uses - 1,
        v_code_record.id,
        v_code_record.room_title,
        v_code_record.room_description;
END;
$$;

-- 3. Lock down EXECUTE: authenticated users only (anon/PUBLIC removed).
REVOKE EXECUTE ON FUNCTION public.verify_secret_room_code(TEXT, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.verify_secret_room_code(TEXT, TEXT) TO authenticated;

-- =====================================================================
-- ROLLBACK (review before running — restores the previous function body
-- and grants. Keep commented until needed.)
-- =====================================================================
-- CREATE OR REPLACE FUNCTION public.verify_secret_room_code(
--     p_code TEXT, p_user_email TEXT DEFAULT NULL
-- ) RETURNS TABLE(is_valid BOOLEAN, can_enter BOOLEAN, reason TEXT,
--     remaining_uses INTEGER, code_id UUID, room_title TEXT,
--     room_description TEXT)
-- LANGUAGE plpgsql SECURITY DEFINER
-- AS $function$
-- DECLARE
--     v_code_record secret_room_codes%ROWTYPE;
--     v_user_email TEXT;
--     v_device_fingerprint TEXT;
-- BEGIN
--     v_user_email := COALESCE(p_user_email, (
--         SELECT email FROM auth.users WHERE id = auth.uid()
--     ));
--     v_device_fingerprint := md5(
--         COALESCE(current_setting('request.headers', true)::jsonb->>'user-agent', '') ||
--         COALESCE(inet_client_addr()::TEXT, '')
--     );
--     SELECT * INTO v_code_record FROM secret_room_codes WHERE code = p_code LIMIT 1;
--     IF v_code_record IS NULL THEN
--         RETURN QUERY SELECT false, false, 'الكود غير صالح أو غير موجود', 0, NULL::UUID, NULL::TEXT, NULL::TEXT; RETURN;
--     END IF;
--     IF NOT v_code_record.is_active THEN
--         RETURN QUERY SELECT false, false, 'الكود غير مفعل', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description; RETURN;
--     END IF;
--     IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < now() THEN
--         RETURN QUERY SELECT false, false, 'انتهت صلاحية الكود', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description; RETURN;
--     END IF;
--     IF v_code_record.current_uses >= v_code_record.max_uses THEN
--         RETURN QUERY SELECT false, false, 'تم استنفاد عدد مرات الدخول', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description; RETURN;
--     END IF;
--     IF v_code_record.student_email IS NOT NULL AND v_code_record.student_email != v_user_email THEN
--         RETURN QUERY SELECT false, false, 'هذا الكود مخصص لطالب آخر', 0, v_code_record.id, v_code_record.room_title, v_code_record.room_description; RETURN;
--     END IF;
--     UPDATE secret_room_codes SET current_uses = current_uses + 1, last_used_at = now(),
--         first_used_at = COALESCE(first_used_at, now()), is_used = true,
--         use_history = use_history || jsonb_build_object('entered_at', now(),
--             'ip_address', inet_client_addr()::TEXT,
--             'user_agent', current_setting('request.headers', true)::jsonb->>'user-agent')
--     WHERE id = v_code_record.id;
--     INSERT INTO secret_room_entries (code_id, code, student_email, student_id, student_name,
--         ip_address, user_agent, device_fingerprint)
--     VALUES (v_code_record.id, p_code, v_user_email, auth.uid(), v_code_record.student_name,
--         inet_client_addr()::TEXT,
--         current_setting('request.headers', true)::jsonb->>'user-agent', v_device_fingerprint);
--     RETURN QUERY SELECT true, true, 'الكود صالح - يمكنك الدخول للغرفة السرية',
--         v_code_record.max_uses - v_code_record.current_uses - 1,
--         v_code_record.id, v_code_record.room_title, v_code_record.room_description;
-- END;
-- $function$;
-- GRANT EXECUTE ON FUNCTION public.verify_secret_room_code(TEXT, TEXT) TO PUBLIC, anon, authenticated;
