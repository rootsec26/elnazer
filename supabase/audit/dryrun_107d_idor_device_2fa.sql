-- DRY-RUN 107d_idor_device_2fa — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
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
ALTER FUNCTION public.track_device_and_check_switch(uuid, text, text) RENAME TO track_device_and_check_switch__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.track_device_and_check_switch__internal(uuid, text, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.track_device_and_check_switch(p_student_id uuid, p_device_fingerprint text, p_ip_address text DEFAULT NULL)
RETURNS TABLE(is_allowed boolean, should_logout boolean, is_banned boolean, ban_message text, switch_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.track_device_and_check_switch__internal(p_student_id, p_device_fingerprint, p_ip_address);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.track_device_and_check_switch(uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.track_device_and_check_switch(uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ track_logout_and_check_ban =============================
ALTER FUNCTION public.track_logout_and_check_ban(uuid, text, text) RENAME TO track_logout_and_check_ban__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.track_logout_and_check_ban__internal(uuid, text, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.track_logout_and_check_ban(p_student_id uuid, p_ip_address text, p_device_fingerprint text)
RETURNS TABLE(logout_count integer, is_now_banned boolean, ban_message text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.track_logout_and_check_ban__internal(p_student_id, p_ip_address, p_device_fingerprint);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.track_logout_and_check_ban(uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.track_logout_and_check_ban(uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ enable_2fa =================================================
ALTER FUNCTION public.enable_2fa(uuid) RENAME TO enable_2fa__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enable_2fa__internal(uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.enable_2fa(p_user_id uuid)
RETURNS TABLE(five_digit_code text, backup_codes text[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY SELECT * FROM public.enable_2fa__internal(p_user_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enable_2fa(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.enable_2fa(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ disable_2fa ================================================
ALTER FUNCTION public.disable_2fa(uuid) RENAME TO disable_2fa__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.disable_2fa__internal(uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.disable_2fa(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.disable_2fa__internal(p_user_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.disable_2fa(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.disable_2fa(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ generate_new_2fa_code ======================================
ALTER FUNCTION public.generate_new_2fa_code(uuid) RENAME TO generate_new_2fa_code__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.generate_new_2fa_code__internal(uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.generate_new_2fa_code(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.generate_new_2fa_code__internal(p_user_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.generate_new_2fa_code(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.generate_new_2fa_code(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ is_2fa_verification_needed =================================
ALTER FUNCTION public.is_2fa_verification_needed(uuid, text) RENAME TO is_2fa_verification_needed__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.is_2fa_verification_needed__internal(uuid, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.is_2fa_verification_needed(p_user_id uuid, p_device_fingerprint text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.is_2fa_verification_needed__internal(p_user_id, p_device_fingerprint);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.is_2fa_verification_needed(uuid, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.is_2fa_verification_needed(uuid, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ verify_5digit_code =========================================
ALTER FUNCTION public.verify_5digit_code(uuid, text, text) RENAME TO verify_5digit_code__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.verify_5digit_code__internal(uuid, text, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.verify_5digit_code(p_user_id uuid, p_code text, p_device_fingerprint text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.verify_5digit_code__internal(p_user_id, p_code, p_device_fingerprint);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.verify_5digit_code(uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.verify_5digit_code(uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ trust_device / revoke_device_trust / logout_device ========
ALTER FUNCTION public.trust_device(uuid, uuid) RENAME TO trust_device__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.trust_device__internal(uuid, uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.trust_device(p_user_id uuid, p_fingerprint_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.trust_device__internal(p_user_id, p_fingerprint_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.trust_device(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.trust_device(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$ALTER FUNCTION public.revoke_device_trust(uuid, uuid) RENAME TO revoke_device_trust__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.revoke_device_trust__internal(uuid, uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.revoke_device_trust(p_user_id uuid, p_fingerprint_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.revoke_device_trust__internal(p_user_id, p_fingerprint_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.revoke_device_trust(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.revoke_device_trust(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$ALTER FUNCTION public.logout_device(uuid, text) RENAME TO logout_device__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.logout_device__internal(uuid, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.logout_device(p_user_id uuid, p_session_id text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.logout_device__internal(p_user_id, p_session_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.logout_device(uuid, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.logout_device(uuid, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ register_device_fingerprint =================================
ALTER FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) RENAME TO register_device_fingerprint__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.register_device_fingerprint__internal(uuid, text, jsonb, inet) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.register_device_fingerprint(p_user_id uuid, p_fingerprint_hash text, p_device_info jsonb, p_ip_address inet)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.register_device_fingerprint__internal(p_user_id, p_fingerprint_hash, p_device_info, p_ip_address);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.register_device_fingerprint(uuid, text, jsonb, inet) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ enforce_single_device_login =================================
ALTER FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) RENAME TO enforce_single_device_login__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enforce_single_device_login__internal(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.enforce_single_device_login(p_user_id uuid, p_session_id text, p_device_fingerprint text, p_device_info jsonb)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.enforce_single_device_login__internal(p_user_id, p_session_id, p_device_fingerprint, p_device_info);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.enforce_single_device_login(uuid, text, text, jsonb) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ enforce_critical_action_security =============================
ALTER FUNCTION public.enforce_critical_action_security(uuid, text, text, text) RENAME TO enforce_critical_action_security__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enforce_critical_action_security__internal(uuid, text, text, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.enforce_critical_action_security(p_user_id uuid, p_action text, p_fingerprint_hash text, p_totp_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.enforce_critical_action_security__internal(p_user_id, p_action, p_fingerprint_hash, p_totp_code);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.enforce_critical_action_security(uuid, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.enforce_critical_action_security(uuid, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ check_session_valid ==========================================
ALTER FUNCTION public.check_session_valid(uuid, text) RENAME TO check_session_valid__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.check_session_valid__internal(uuid, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.check_session_valid(p_user_id uuid, p_session_id text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.check_session_valid__internal(p_user_id, p_session_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.check_session_valid(uuid, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.check_session_valid(uuid, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- =====================================================================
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
-- and re-GRANT EXECUTE to anon/authenticated as before.$mig$;

  -- ===== privilege assertions (all __internal overloads) =====
  BEGIN IF has_function_privilege('anon','public.check_session_valid__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.check_session_valid__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('public','public.check_session_valid__internal(uuid, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV check_session_valid__internal PASS
'; ELSE v_report:=v_report||'PRIV check_session_valid__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV check_session_valid__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.disable_2fa__internal(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.disable_2fa__internal(uuid)','EXECUTE')=false AND has_function_privilege('public','public.disable_2fa__internal(uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV disable_2fa__internal PASS
'; ELSE v_report:=v_report||'PRIV disable_2fa__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV disable_2fa__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.enable_2fa__internal(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.enable_2fa__internal(uuid)','EXECUTE')=false AND has_function_privilege('public','public.enable_2fa__internal(uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV enable_2fa__internal PASS
'; ELSE v_report:=v_report||'PRIV enable_2fa__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV enable_2fa__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.enforce_critical_action_security__internal(uuid, text, text, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.enforce_critical_action_security__internal(uuid, text, text, text)','EXECUTE')=false AND has_function_privilege('public','public.enforce_critical_action_security__internal(uuid, text, text, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV enforce_critical_action_security__internal PASS
'; ELSE v_report:=v_report||'PRIV enforce_critical_action_security__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV enforce_critical_action_security__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.enforce_single_device_login__internal(uuid, text, text, jsonb)','EXECUTE')=false AND has_function_privilege('authenticated','public.enforce_single_device_login__internal(uuid, text, text, jsonb)','EXECUTE')=false AND has_function_privilege('public','public.enforce_single_device_login__internal(uuid, text, text, jsonb)','EXECUTE')=false THEN v_report:=v_report||'PRIV enforce_single_device_login__internal PASS
'; ELSE v_report:=v_report||'PRIV enforce_single_device_login__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV enforce_single_device_login__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.generate_new_2fa_code__internal(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.generate_new_2fa_code__internal(uuid)','EXECUTE')=false AND has_function_privilege('public','public.generate_new_2fa_code__internal(uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV generate_new_2fa_code__internal PASS
'; ELSE v_report:=v_report||'PRIV generate_new_2fa_code__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV generate_new_2fa_code__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.is_2fa_verification_needed__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.is_2fa_verification_needed__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('public','public.is_2fa_verification_needed__internal(uuid, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV is_2fa_verification_needed__internal PASS
'; ELSE v_report:=v_report||'PRIV is_2fa_verification_needed__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV is_2fa_verification_needed__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.logout_device__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.logout_device__internal(uuid, text)','EXECUTE')=false AND has_function_privilege('public','public.logout_device__internal(uuid, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV logout_device__internal PASS
'; ELSE v_report:=v_report||'PRIV logout_device__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV logout_device__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.register_device_fingerprint__internal(uuid, text, jsonb, inet)','EXECUTE')=false AND has_function_privilege('authenticated','public.register_device_fingerprint__internal(uuid, text, jsonb, inet)','EXECUTE')=false AND has_function_privilege('public','public.register_device_fingerprint__internal(uuid, text, jsonb, inet)','EXECUTE')=false THEN v_report:=v_report||'PRIV register_device_fingerprint__internal PASS
'; ELSE v_report:=v_report||'PRIV register_device_fingerprint__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV register_device_fingerprint__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.revoke_device_trust__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.revoke_device_trust__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('public','public.revoke_device_trust__internal(uuid, uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV revoke_device_trust__internal PASS
'; ELSE v_report:=v_report||'PRIV revoke_device_trust__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV revoke_device_trust__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.track_device_and_check_switch__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.track_device_and_check_switch__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('public','public.track_device_and_check_switch__internal(uuid, text, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV track_device_and_check_switch__internal PASS
'; ELSE v_report:=v_report||'PRIV track_device_and_check_switch__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV track_device_and_check_switch__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.track_logout_and_check_ban__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.track_logout_and_check_ban__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('public','public.track_logout_and_check_ban__internal(uuid, text, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV track_logout_and_check_ban__internal PASS
'; ELSE v_report:=v_report||'PRIV track_logout_and_check_ban__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV track_logout_and_check_ban__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.trust_device__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.trust_device__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('public','public.trust_device__internal(uuid, uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV trust_device__internal PASS
'; ELSE v_report:=v_report||'PRIV trust_device__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV trust_device__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.verify_5digit_code__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.verify_5digit_code__internal(uuid, text, text)','EXECUTE')=false AND has_function_privilege('public','public.verify_5digit_code__internal(uuid, text, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV verify_5digit_code__internal PASS
'; ELSE v_report:=v_report||'PRIV verify_5digit_code__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV verify_5digit_code__internal -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.check_session_valid('6393511e-d8ac-482d-b2aa-377da1f85852','probe-session'); v_report:=v_report||'D1 own check_session_valid no-forbidden PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D1 own -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.check_session_valid('d45c444e-b60a-498e-a4c0-f35c270a1773','probe-session'); v_report:=v_report||'D2 other check_session_valid NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D2 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.logout_device('d45c444e-b60a-498e-a4c0-f35c270a1773','probe-session'); v_report:=v_report||'D3 other logout_device NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D3 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.enable_2fa('d45c444e-b60a-498e-a4c0-f35c270a1773'); v_report:=v_report||'D4 other enable_2fa NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D4 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.track_logout_and_check_ban('d45c444e-b60a-498e-a4c0-f35c270a1773','127.0.0.1','fp'); v_report:=v_report||'D5 other track_logout NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D5 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.check_session_valid('6393511e-d8ac-482d-b2aa-377da1f85852','probe-session'); v_report:=v_report||'D6 admin check_session_valid-other PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'D6 admin -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
