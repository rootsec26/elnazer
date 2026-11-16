-- DRY-RUN 105_misc_locks — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 105: Misc security fixes
--  1. get_user_initial_data(p_user_id)  — IDOR: returned ANY user's
--     profile+role+ban status. Now requires p_user_id = auth.uid() OR
--     is_admin(). Return shape UNCHANGED.
--  2. check_user_access(user_id_param,…) — same IDOR + trusted
--     client-writable raw_user_meta_data->>'role' for teacher/admin
--     bypass. Now requires caller = target OR admin; role check moved
--     to user_roles/admins tables (server-side truth).
--  3. notifications "System can insert notifications" WITH CHECK(true)
--     → restricted to admin OR self (user_id = auth.uid()).
--  4. quizzes_with_ratings view → security_invoker so base-table RLS
--     applies instead of owner-bypassed reads.
-- =====================================================================

-- ---------- 1. get_user_initial_data ----------
CREATE OR REPLACE FUNCTION public.get_user_initial_data(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_profile JSONB;
    v_role TEXT;
    v_ban JSONB;
BEGIN
    -- IDOR fix: only self or admin may read another user's bootstrap data
    IF auth.uid() IS DISTINCT FROM p_user_id
       AND NOT public.is_admin(auth.uid()) THEN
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
        'display_name', COALESCE(p.display_name, au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name'),
        'avatar_url', p.avatar_url,
        'academic_level', p.academic_level,
        'email', au.email
    ) INTO v_profile
    FROM auth.users au
    LEFT JOIN public.profiles p ON p.id = au.id
    WHERE au.id = p_user_id;

    IF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'super_admin') THEN
        v_role := 'super_admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'admin') THEN
        v_role := 'admin';
    ELSIF EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id AND role = 'doctor') THEN
        v_role := 'doctor';
    ELSE
        SELECT role INTO v_role FROM public.user_roles WHERE user_id = p_user_id;
        IF v_role IS NULL THEN
            SELECT role INTO v_role FROM public.profiles WHERE id = p_user_id;
        END IF;
    END IF;

    BEGIN
        SELECT jsonb_build_object(
            'is_banned', true,
            'ban_type', ban_type,
            'ban_reason', ban_reason,
            'ban_expires_at', ban_expires_at,
            'days_remaining', GREATEST(0, EXTRACT(DAY FROM (ban_expires_at - NOW()))::INTEGER),
            'requires_admin', COALESCE(requires_admin, false)
        ) INTO v_ban
        FROM public.student_bans
        WHERE user_id = p_user_id
          AND is_active = true
          AND (ban_expires_at IS NULL OR ban_expires_at > NOW())
        LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
        v_ban := NULL;
    END;

    RETURN jsonb_build_object(
        'profile', v_profile,
        'role', v_role,
        'ban_status', COALESCE(v_ban, jsonb_build_object(
            'is_banned', false, 'ban_type', NULL, 'ban_reason', NULL,
            'ban_expires_at', NULL, 'days_remaining', NULL,
            'requires_admin', false
        ))
    );
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.get_user_initial_data(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.get_user_initial_data(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- 2. check_user_access ----------
CREATE OR REPLACE FUNCTION public.check_user_access(user_id_param uuid, unit_id_param uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
    -- IDOR fix: caller must be the target user or an admin
    IF auth.uid() IS DISTINCT FROM user_id_param
       AND NOT public.is_admin(auth.uid()) THEN
        RETURN false;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM user_subscriptions us
        JOIN units u ON u.grade_id = us.grade_id
        WHERE u.id = unit_id_param
          AND us.user_id = user_id_param
          AND us.is_active = true
          AND (us.end_date IS NULL OR us.end_date > NOW())
    ) OR EXISTS (
        -- role from server-side tables only (user_metadata is spoofable)
        SELECT 1 FROM public.admins a
        WHERE a.user_id = user_id_param
    ) OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = user_id_param
          AND ur.role IN ('teacher', 'admin')
    );
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.check_user_access(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.check_user_access(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- 3. notifications INSERT lockdown ----------
DROP POLICY IF EXISTS "System can insert notifications" ON public.notifications$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "notifications_insert_self_or_admin" ON public.notifications$mig$;
  EXECUTE $mig$CREATE POLICY "notifications_insert_self_or_admin" ON public.notifications
    FOR INSERT TO authenticated
    WITH CHECK (public.is_admin(auth.uid()) OR user_id = auth.uid())$mig$;
  EXECUTE $mig$-- ---------- 4. quizzes_with_ratings → security_invoker ----------
ALTER VIEW public.quizzes_with_ratings SET (security_invoker = true)$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- student calls get_user_initial_data(<other-uuid>) → empty profile
--   -- student INSERT notification user_id=<other> → RLS violation
--   -- student INSERT notification user_id=auth.uid() → OK
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "notifications_insert_self_or_admin" ON public.notifications;
-- CREATE POLICY "System can insert notifications" ON public.notifications
--   FOR INSERT TO authenticated WITH CHECK (true);
-- ALTER VIEW public.quizzes_with_ratings SET (security_invoker = false);
-- (get_user_initial_data / check_user_access: restore defs above.)$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  BEGIN IF (has_function_privilege('anon','public.get_user_initial_data(uuid)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.get_user_initial_data(uuid)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.get_user_initial_data PASS
'; ELSE v_report:=v_report||'PRIV public.get_user_initial_data FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.get_user_initial_data -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.check_user_access(uuid, uuid)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.check_user_access(uuid, uuid)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.check_user_access PASS
'; ELSE v_report:=v_report||'PRIV public.check_user_access FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.check_user_access -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='get_user_initial_data'; v_report:=v_report||format('OVL get_user_initial_data n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL get_user_initial_data -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='check_user_access'; v_report:=v_report||format('OVL check_user_access n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL check_user_access -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.get_user_initial_data('6393511e-d8ac-482d-b2aa-377da1f85852'::uuid)->'profile'->>'id')='6393511e-d8ac-482d-b2aa-377da1f85852' THEN 'M1 get_user_initial_data self PASS'||E'\n' ELSE 'M1 self -> FAIL'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'M1 -> '||SQLERRM||E'\n'; END;
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.get_user_initial_data('d45c444e-b60a-498e-a4c0-f35c270a1773'::uuid)->'profile'->>'id') IS NULL THEN 'M2 get_user_initial_data other NULL PASS'||E'\n' ELSE 'M2 other -> FAIL (data leaked)'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'M2 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,user_email,title,message) VALUES('d45c444e-b60a-498e-a4c0-f35c270a1773','','probe','probe'); v_report:=v_report||'M3 student notify-other NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'M3 notify-other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,user_email,title,message,type) VALUES('6393511e-d8ac-482d-b2aa-377da1f85852','','probe','probe','custom'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('M4 student self-notify rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'M4 -> '||SQLERRM||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.get_user_initial_data('6393511e-d8ac-482d-b2aa-377da1f85852'::uuid)->'profile'->>'id') IS NOT NULL THEN 'M5 admin get_user_initial_data other PASS'||E'\n' ELSE 'M5 -> FAIL'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'M5 -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
