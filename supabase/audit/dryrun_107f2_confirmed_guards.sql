-- DRY-RUN 107f2_confirmed_guards — DO-block; EXECUTE per stmt; rolls back. WRITE-ONLY (not yet executed).
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 107f-2: confirmed-only write/read guards (batch 2)
--
-- Scope limited to functions verified this round:
--   get_security_alerts   — returned all security_alerts (emails, IPs,
--                           device info) to ANY caller. Frontend caller is
--                           admin-only UI (useSecurityAlerts.ts:110 guards
--                           with isAdmin; SecurityAlertsTab).
--   analyze_login_attempt — internal-only (sole caller:
--                           record_login_attempt, SECURITY DEFINER → runs
--                           as owner). Direct anon/auth EXECUTE allowed
--                           fake risk-score/alert spam.
--
-- Deliberately EXCLUDED (unverified timing): record_login_attempt —
-- may be invoked pre-session during login; needs caller-flow proof
-- before locking. See report.
--
-- ROLLBACK: restore defs from _db_snapshot/function_defs_raw.txt
-- (get_security_alerts|, analyze_login_attempt|) and re-GRANT as before.
-- =====================================================================

-- ---------- get_security_alerts: admin-only ----------
CREATE OR REPLACE FUNCTION public.get_security_alerts(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_severity text DEFAULT NULL::text, p_resolved boolean DEFAULT NULL::boolean, p_alert_type text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, alert_type text, severity text, user_id uuid, user_email text, title text, description text, details jsonb, ip_address inet, device_info jsonb, is_resolved boolean, resolved_by uuid, resolved_at timestamp with time zone, resolution_notes text, created_at timestamp with time zone, user_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    -- 107f-2: security alerts are admin-only data.
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND (auth.uid() IS NULL OR NOT public.is_admin(auth.uid())) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        sa.id, sa.alert_type, sa.severity, sa.user_id, sa.user_email,
        sa.title, sa.description, sa.details, sa.ip_address, sa.device_info,
        sa.is_resolved, sa.resolved_by, sa.resolved_at, sa.resolution_notes,
        sa.created_at,
        COALESCE(p.full_name, au.raw_user_meta_data->>'full_name', au.email) as user_name
    FROM public.security_alerts sa
    LEFT JOIN public.profiles p ON p.id = sa.user_id
    LEFT JOIN auth.users au ON au.id = sa.user_id
    WHERE (p_severity IS NULL OR sa.severity = p_severity)
    AND (p_resolved IS NULL OR sa.is_resolved = p_resolved)
    AND (p_alert_type IS NULL OR sa.alert_type = p_alert_type)
    ORDER BY sa.created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- analyze_login_attempt: internal/service only ----------
REVOKE EXECUTE ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) TO service_role$mig$;
  BEGIN IF has_function_privilege('anon','public.get_security_alerts(integer,integer,text,boolean,text)','EXECUTE')=false AND has_function_privilege('authenticated','public.get_security_alerts(integer,integer,text,boolean,text)','EXECUTE')=true THEN v_report:=v_report||'PRIV get_security_alerts PASS
'; ELSE v_report:=v_report||'PRIV get_security_alerts FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV gsa -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.analyze_login_attempt(uuid,text,inet,text,jsonb,text)','EXECUTE')=false AND has_function_privilege('authenticated','public.analyze_login_attempt(uuid,text,inet,text,jsonb,text)','EXECUTE')=false THEN v_report:=v_report||'PRIV analyze_login_attempt PASS
'; ELSE v_report:=v_report||'PRIV analyze_login_attempt FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV ala -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.get_security_alerts(5,0,NULL,NULL,NULL); v_report:=v_report||'G1 student get_security_alerts NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'G1 student alerts denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.analyze_login_attempt('6393511e-d8ac-482d-b2aa-377da1f85852'::uuid,'x@x.invalid','127.0.0.1'::inet,'fp','{}'::jsonb,'ua'); v_report:=v_report||'G2 student analyze_login_attempt NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'G2 analyze denied PASS ('||SQLERRM||')'||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.get_security_alerts(5,0,NULL,NULL,NULL); v_report:=v_report||format('G3 admin get_security_alerts rows=%s %s\n',v_cnt,CASE WHEN v_cnt>=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'G3 admin alerts -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'
' || v_report;
END $dryrun$;
