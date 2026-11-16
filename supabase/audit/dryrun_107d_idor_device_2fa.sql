-- DRY-RUN 107d_idor_device_2fa — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
-- Migration 107d: device/session/2FA IDOR lockdown (batch 1)
--
-- Pattern: RENAME original → __internal (EXECUTE revoked from
-- PUBLIC/anon/authenticated) → new public wrapper with same signature
-- that enforces caller = target OR admin OR service_role, then
-- delegates. Bodies are preserved verbatim inside __internal.
--
-- Covered here (student-callable, write/security-sensitive):
--   track_device_and_check_switch, track_logout_and_check_ban,
--   enable_2fa, disable_2fa, generate_new_2fa_code,
--   is_2fa_verification_needed, verify_5digit_code,
--   trust_device, revoke_device_trust, logout_device,
--   register_device_fingerprint, enforce_single_device_login,
--   enforce_critical_action_security, check_session_valid
--
-- NOTE: functions invoked during LOGIN run after auth → auth.uid()
-- exists. service_role (edge functions / admin tooling) is exempt.
-- =====================================================================

-- ============ track_device_and_check_switch ==========================
ALTER FUNCTION public.track_device_and_check_switch(uuid, text, text) RENAME TO track_device_and_check_switch__internal;
REVOKE EXECUTE ON FUNCTION public.track_device_and_check_switch__internal(uuid, text, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.track_device_and_check_switch(p_student_id uuid, p_device_fingerprint text, p_ip_address text DEFAULT NULL)
RETURNS TABLE(is_allowed boolean, should_logout boolean, is_banned boolean, ban_message text, switch_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.track_device_and_check_switch__internal(p_student_id, p_device_fingerprint, p_ip_address);
END $$;
REVOKE EXECUTE ON FUNCTION public.track_device_and_check_switch(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.track_device_and_check_switch(uuid, text, text) TO authenticated, service_role;

-- ============ track_logout_and_check_ban =============================
ALTER FUNCTION public.track_logout_and_check_ban(uuid, text, text) RENAME TO track_logout_and_check_ban__internal;
REVOKE EXECUTE ON FUNCTION public.track_logout_and_check_ban__internal(uuid, text, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.track_logout_and_check_ban(p_student_id uuid, p_ip_address text, p_device_fingerprint text)
RETURNS TABLE(logout_count integer, is_now_banned boolean, ban_message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.track_logout_and_check_ban__internal(p_student_id, p_ip_address, p_device_fingerprint);
END $$;
REVOKE EXECUTE ON FUNCTION public.track_logout_and_check_ban(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.track_logout_and_check_ban(uuid, text, text) TO authenticated, service_role;

-- ============ enable_2fa =================================================
ALTER FUNCTION public.enable_2fa(uuid) RENAME TO enable_2fa__internal;
REVOKE EXECUTE ON FUNCTION public.enable_2fa__internal(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.enable_2fa(p_user_id uuid)
RETURNS TABLE(five_digit_code text, backup_codes text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.enable_2fa__internal(p_user_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.enable_2fa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enable_2fa(uuid) TO authenticated, service_role;

-- ============ disable_2fa ================================================
ALTER FUNCTION public.disable_2fa(uuid) RENAME TO disable_2fa__internal;
REVOKE EXECUTE ON FUNCTION public.disable_2fa__internal(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.disable_2fa(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.disable_2fa__internal(p_user_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.disable_2fa(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.disable_2fa(uuid) TO authenticated, service_role;

-- ============ generate_new_2fa_code ======================================
ALTER FUNCTION public.generate_new_2fa_code(uuid) RENAME TO generate_new_2fa_code__internal;
REVOKE EXECUTE ON FUNCTION public.generate_new_2fa_code__internal(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.generate_new_2fa_code(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.generate_new_2fa_code__internal(p_user_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.generate_new_2fa_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_new_2fa_code(uuid) TO authenticated, service_role;

-- ============ is_2fa_verification_needed =================================
ALTER FUNCTION public.is_2fa_verification_needed(uuid, text) RENAME TO is_2fa_verification_needed__internal;
REVOKE EXECUTE ON FUNCTION public.is_2fa_verification_needed__internal(uuid, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.is_2fa_verification_needed(p_user_id uuid, p_device_fingerprint text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.is_2fa_verification_needed__internal(p_user_id, p_device_fingerprint);
END $$;
REVOKE EXECUTE ON FUNCTION public.is_2fa_verification_needed(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_2fa_verification_needed(uuid, text) TO authenticated, service_role;

-- ============ verify_5digit_code =========================================
ALTER FUNCTION public.verify_5digit_code(uuid, text, text) RENAME TO verify_5digit_code__internal;
REVOKE EXECUTE ON FUNCTION public.verify_5digit_code__internal(uuid, text, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.verify_5digit_code(p_user_id uuid, p_code text, p_device_fingerprint text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.verify_5digit_code__internal(p_user_id, p_code, p_device_fingerprint);
END $$;
REVOKE EXECUTE ON FUNCTION public.verify_5digit_code(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_5digit_code(uuid, text, text) TO authenticated, service_role;

-- ============ trust_device / revoke_device_trust / logout_device ========
ALTER FUNCTION public.trust_device(uuid, uuid) RENAME TO trust_device__internal;
REVOKE EXECUTE ON FUNCTION public.trust_device__internal(uuid, uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.trust_device(p_user_id uuid, p_fingerprint_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.trust_device__internal(p_user_id, p_fingerprint_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.trust_device(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trust_device(uuid, uuid) TO authenticated, service_role;

ALTER FUNCTION public.revoke_device_trust(uuid, uuid) RENAME TO revoke_device_trust__internal;
REVOKE EXECUTE ON FUNCTION public.revoke_device_trust__internal(uuid, uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.revoke_device_trust(p_user_id uuid, p_fingerprint_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.revoke_device_trust__internal(p_user_id, p_fingerprint_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.revoke_device_trust(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_device_trust(uuid, uuid) TO authenticated, service_role;

ALTER FUNCTION public.logout_device(uuid, text) RENAME TO logout_device__internal;
REVOKE EXECUTE ON FUNCTION public.logout_device__internal(uuid, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.logout_device(p_user_id uuid, p_session_id text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.logout_device__internal(p_user_id, p_session_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.logout_device(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.logout_device(uuid, text) TO authenticated, service_role;

-- ============ register_device_fingerprint =================================
ALTER FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) RENAME TO register_device_fingerprint__internal;
REVOKE EXECUTE ON FUNCTION public.register_device_fingerprint__internal(uuid, text, jsonb, inet) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.register_device_fingerprint(p_user_id uuid, p_fingerprint_hash text, p_device_info jsonb, p_ip_address inet)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.register_device_fingerprint__internal(p_user_id, p_fingerprint_hash, p_device_info, p_ip_address);
END $$;
REVOKE EXECUTE ON FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) TO authenticated, service_role;

-- ============ enforce_single_device_login =================================
ALTER FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) RENAME TO enforce_single_device_login__internal;
REVOKE EXECUTE ON FUNCTION public.enforce_single_device_login__internal(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.enforce_single_device_login(p_user_id uuid, p_session_id text, p_device_fingerprint text, p_device_info jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.enforce_single_device_login__internal(p_user_id, p_session_id, p_device_fingerprint, p_device_info);
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) TO authenticated, service_role;

-- ============ enforce_critical_action_security =============================
ALTER FUNCTION public.enforce_critical_action_security(uuid, text, text, text) RENAME TO enforce_critical_action_security__internal;
REVOKE EXECUTE ON FUNCTION public.enforce_critical_action_security__internal(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.enforce_critical_action_security(p_user_id uuid, p_action text, p_fingerprint_hash text, p_totp_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.enforce_critical_action_security__internal(p_user_id, p_action, p_fingerprint_hash, p_totp_code);
END $$;
REVOKE EXECUTE ON FUNCTION public.enforce_critical_action_security(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enforce_critical_action_security(uuid, text, text, text) TO authenticated, service_role;

-- ============ check_session_valid ==========================================
ALTER FUNCTION public.check_session_valid(uuid, text) RENAME TO check_session_valid__internal;
REVOKE EXECUTE ON FUNCTION public.check_session_valid__internal(uuid, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.check_session_valid(p_user_id uuid, p_session_id text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.check_session_valid__internal(p_user_id, p_session_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.check_session_valid(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_session_valid(uuid, text) TO authenticated, service_role;

-- =====================================================================
-- Manual verification:
--   -- student calls track_device_and_check_switch(victim_id,...) → 42501
--   -- student calls own id → works
--   -- service_role → works
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- For each function: DROP the new wrapper, then
--   ALTER FUNCTION public.<name>__internal(<args>) RENAME TO <name>;
-- and re-GRANT EXECUTE to anon/authenticated as before.

SELECT set_config('request.jwt.claims', json_build_object('sub',(SELECT id::text FROM public.profiles LIMIT 1),'role','authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $probe$ DECLARE v_report TEXT:=''; v_cnt INT; BEGIN
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR(check 104)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR(check 103)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR(check 105)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE NOTICE '%', v_report;
END $probe$;
ROLLBACK;
