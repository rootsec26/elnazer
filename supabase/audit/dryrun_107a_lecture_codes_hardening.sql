-- DRY-RUN 107a_lecture_codes_hardening — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 107a: lecture-code RPC hardening
--
-- Verified defects (live pg_proc defs):
--
-- 1) validate_lecture_code_with_attempts(..., p_correct_code, ...)
--    compared p_entered_code = p_correct_code — the CORRECT CODE came
--    from the CLIENT. Any caller could pass p_correct_code =
--    p_entered_code and always succeed. It also INSERTed into
--    student_bans for an arbitrary p_student_id → IDOR ban-write.
--    The only frontend caller (useStudentSecurity.ts:231) is dead code
--    (no component invokes validateLectureCode), so tightening is safe.
--
-- 2) validate_lecture_code(p_lecture_id, p_student_id, p_code, ...)
--    looks the code up server-side (good) BUT trusts p_student_id:
--    passing a victim's id + attacker's own code triggers
--    ban_student_for_sharing() against the VICTIM → IDOR ban-write.
--
-- Fix (both): identity = auth.uid() ONLY; p_student_id params ignored;
-- anon rejected; rate limit via check_rate_limit_database;
-- SET search_path; REVOKE PUBLIC/anon; GRANT authenticated/service_role.
-- Return shapes UNCHANGED.
-- =====================================================================

-- ---------- validate_lecture_code (server-side code lookup already) --
CREATE OR REPLACE FUNCTION public.validate_lecture_code(
    p_lecture_id         uuid,
    p_student_id         uuid,   -- IGNORED: identity = auth.uid()
    p_code               text,
    p_ip_address         text DEFAULT NULL,
    p_device_fingerprint text DEFAULT NULL
)
RETURNS TABLE(status text, message text, is_banned boolean, ban_days_remaining integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_student_id UUID := auth.uid();
    v_code_record RECORD;
    v_ban_check RECORD;
    v_rate JSONB;
BEGIN
    IF v_student_id IS NULL THEN
        RETURN QUERY SELECT 'invalid'::TEXT, 'Login required.'::TEXT, false, 0;
        RETURN;
    END IF;

    v_rate := public.check_rate_limit_database(
        p_user_id        => v_student_id,
        p_ip_address     => NULL,
        p_endpoint       => 'validate_lecture_code',
        p_max_requests   => 10,
        p_window_seconds => 600
    );
    IF COALESCE((v_rate->>'allowed')::BOOLEAN, false) = false THEN
        RETURN QUERY SELECT 'invalid'::TEXT, 'Too many attempts. Please try again later.'::TEXT, false, 0;
        RETURN;
    END IF;

    SELECT * INTO v_ban_check FROM public.is_student_banned(v_student_id);
    IF v_ban_check.is_banned THEN
        RETURN QUERY SELECT
            'banned'::TEXT,
            'Your account is suspended for ' || v_ban_check.days_remaining || ' days. Reason: ' || v_ban_check.ban_reason,
            true, v_ban_check.days_remaining;
        RETURN;
    END IF;

    SELECT * INTO v_code_record
    FROM public.lecture_codes
    WHERE unique_code = upper(p_code)
      AND lecture_id = p_lecture_id;

    IF v_code_record IS NULL THEN
        RETURN QUERY SELECT 'invalid'::TEXT, 'Invalid code. Please check and try again.'::TEXT, false, 0;
        RETURN;
    END IF;

    IF v_code_record.student_id != v_student_id THEN
        PERFORM public.ban_student_for_sharing(
            v_student_id, p_lecture_id, upper(p_code),
            v_code_record.student_id, p_ip_address, p_device_fingerprint
        );
        RETURN QUERY SELECT
            'banned'::TEXT,
            'ACCOUNT SUSPENDED: Code sharing detected. Your account is suspended for 21 days.'::TEXT,
            true, 21;
        RETURN;
    END IF;

    IF v_code_record.is_used THEN
        RETURN QUERY SELECT 'used'::TEXT, 'This code has already been used.'::TEXT, false, 0;
        RETURN;
    END IF;

    UPDATE public.lecture_codes
    SET is_used = true, used_at = NOW(),
        ip_address = p_ip_address, device_fingerprint = p_device_fingerprint
    WHERE id = v_code_record.id;

    INSERT INTO public.lecture_access_logs (
        lecture_id, student_id, access_type, code_used,
        ip_address, device_fingerprint
    ) VALUES (
        p_lecture_id, v_student_id, 'code', upper(p_code),
        p_ip_address, p_device_fingerprint
    );

    RETURN QUERY SELECT 'success'::TEXT, 'Code validated successfully. Access granted.'::TEXT, false, 0;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.validate_lecture_code(uuid, uuid, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.validate_lecture_code(uuid, uuid, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- validate_lecture_code_with_attempts -----------------------
-- p_correct_code is now IGNORED: the expected code is looked up
-- server-side from lecture_codes for THIS student + lecture.
CREATE OR REPLACE FUNCTION public.validate_lecture_code_with_attempts(
    p_student_id         uuid,   -- IGNORED: identity = auth.uid()
    p_lecture_id         uuid,
    p_entered_code       text,
    p_correct_code       text DEFAULT NULL,  -- IGNORED (kept for signature compat)
    p_ip_address         text DEFAULT NULL,
    p_device_fingerprint text DEFAULT NULL
)
RETURNS TABLE(is_valid boolean, is_banned boolean, ban_message text, attempts_remaining integer, requires_admin boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_student_id    UUID := auth.uid();
    v_wrong_attempts INTEGER;
    v_is_correct    BOOLEAN;
    v_existing_ban  INTEGER;
    v_expected      TEXT;
    v_rate          JSONB;
BEGIN
    IF v_student_id IS NULL THEN
        RETURN QUERY SELECT false, false, 'Login required.'::TEXT, 0, false;
        RETURN;
    END IF;

    v_rate := public.check_rate_limit_database(
        p_user_id        => v_student_id,
        p_ip_address     => NULL,
        p_endpoint       => 'validate_lecture_code_with_attempts',
        p_max_requests   => 10,
        p_window_seconds => 600
    );
    IF COALESCE((v_rate->>'allowed')::BOOLEAN, false) = false THEN
        RETURN QUERY SELECT false, false, 'Too many attempts. Please try again later.'::TEXT, 0, false;
        RETURN;
    END IF;

    SELECT COUNT(*) INTO v_existing_ban
    FROM public.student_bans
    WHERE student_id = v_student_id
      AND ban_type = 'wrong_lecture_code'
      AND is_active = true;

    IF v_existing_ban > 0 THEN
        RETURN QUERY SELECT
            false::BOOLEAN, true::BOOLEAN,
            'You are permanently banned from accessing this course. Contact the engineer to restore access.'::TEXT,
            0::INTEGER, true::BOOLEAN;
        RETURN;
    END IF;

    -- Server-side expected code for THIS student + lecture.
    SELECT lc.unique_code INTO v_expected
    FROM public.lecture_codes lc
    WHERE lc.lecture_id = p_lecture_id
      AND lc.student_id  = v_student_id
    ORDER BY lc.created_at DESC
    LIMIT 1;

    v_is_correct := (v_expected IS NOT NULL AND upper(p_entered_code) = upper(v_expected));

    INSERT INTO public.lecture_code_attempts (
        student_id, lecture_id, attempted_code, is_correct,
        ip_address, device_fingerprint
    ) VALUES (
        v_student_id, p_lecture_id, p_entered_code, v_is_correct,
        p_ip_address, p_device_fingerprint
    );

    IF v_is_correct THEN
        UPDATE public.lecture_code_attempts
        SET metadata = jsonb_build_object('reset_at', NOW())
        WHERE student_id = v_student_id AND lecture_id = p_lecture_id AND is_correct = false;
        RETURN QUERY SELECT true::BOOLEAN, false::BOOLEAN, NULL::TEXT, 3::INTEGER, false::BOOLEAN;
        RETURN;
    END IF;

    SELECT COUNT(*) INTO v_wrong_attempts
    FROM public.lecture_code_attempts
    WHERE student_id = v_student_id
      AND lecture_id = p_lecture_id
      AND is_correct = false
      AND attempt_at > NOW() - INTERVAL '1 hour';

    IF v_wrong_attempts >= 3 THEN
        INSERT INTO public.student_bans (
            student_id, ban_type, ban_reason, ban_duration_days, ban_expires_at,
            violation_count, max_violations, device_fingerprint, ip_address,
            metadata
        ) VALUES (
            v_student_id, 'wrong_lecture_code',
            'Entered wrong lecture code 3 times. Permanent ban until admin contacts engineer.',
            NULL, NULL,
            v_wrong_attempts, 3, p_device_fingerprint, p_ip_address,
            jsonb_build_object('lecture_id', p_lecture_id, 'attempts', v_wrong_attempts)
        );
        RETURN QUERY SELECT
            false::BOOLEAN, true::BOOLEAN,
            'You entered the wrong code 3 times. You are permanently banned. Contact the admin to reach the engineer.'::TEXT,
            0::INTEGER, true::BOOLEAN;
        RETURN;
    END IF;

    RETURN QUERY SELECT
        false::BOOLEAN, false::BOOLEAN,
        format('Wrong code. Attempt %s/3. After 3 wrong attempts, you will be permanently banned.', v_wrong_attempts)::TEXT,
        (3 - v_wrong_attempts)::INTEGER,
        false::BOOLEAN;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.validate_lecture_code_with_attempts(uuid, uuid, text, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.validate_lecture_code_with_attempts(uuid, uuid, text, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- call with_attempts(p_correct_code := p_entered_code) → still fails
--     unless entered matches the DB code for auth.uid()
--   -- pass victim's p_student_id → ban/logs go to CALLER, not victim
--   -- 11 rapid calls → rate-limit message
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- Restore previous definitions of validate_lecture_code and
-- validate_lecture_code_with_attempts from pg_get_functiondef backup /
-- earlier migrations; re-GRANT EXECUTE to anon if it was granted before.$mig$;

  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.student_bans WHERE student_id='d45c444e-b60a-498e-a4c0-f35c270a1773'; v_report:=v_report||format('L0 victim bans before=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'L0 -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM * FROM public.validate_lecture_code('00000000-0000-0000-0000-000000000001','d45c444e-b60a-498e-a4c0-f35c270a1773','WRONG-CODE'); v_report:=v_report||'L1 student call victim-id NO-ERROR -> check bans next'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'L1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.student_bans WHERE student_id='d45c444e-b60a-498e-a4c0-f35c270a1773'; v_report:=v_report||format('L2 victim bans after=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS (no IDOR ban)' ELSE 'FAIL-VIDOR' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'L2 -> '||SQLERRM||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','anon')::text, true);
  EXECUTE 'SET LOCAL ROLE anon';
  v_report := v_report || format('IDENTITY anon cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM * FROM public.validate_lecture_code('00000000-0000-0000-0000-000000000001','6393511e-d8ac-482d-b2aa-377da1f85852','X'); v_report:=v_report||'L3 anon call -> unexpected success FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'L3 anon -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  PERFORM set_config('request.jwt.claims', '', true);
  BEGIN IF (has_function_privilege('anon','public.validate_lecture_code(uuid, uuid, text, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.validate_lecture_code(uuid, uuid, text, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.validate_lecture_code PASS
'; ELSE v_report:=v_report||'PRIV public.validate_lecture_code FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.validate_lecture_code -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.validate_lecture_code_with_attempts(uuid, uuid, text, text, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.validate_lecture_code_with_attempts(uuid, uuid, text, text, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.validate_lecture_code_with_attempts PASS
'; ELSE v_report:=v_report||'PRIV public.validate_lecture_code_with_attempts FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.validate_lecture_code_with_attempts -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='validate_lecture_code'; v_report:=v_report||format('OVL validate_lecture_code n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL validate_lecture_code -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='validate_lecture_code_with_attempts'; v_report:=v_report||format('OVL validate_lecture_code_with_attempts n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL validate_lecture_code_with_attempts -> '||SQLERRM||E'
'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
