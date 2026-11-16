-- DRY-RUN 107b_idor_admin_notifications — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 107b: admin/notification function IDOR lockdown
--
-- Verified live defs — NONE of these checked the caller:
--   unban_student(p_student_id)              → anyone unbans anyone!
--   ban_student_for_sharing(...)             → anyone bans anyone 21d
--   create_notification(p_user_id,...)       → notify anyone
--   send_bulk_notification(p_user_ids[],...) → spam anyone
--   notify_all_active_students(...)          → mass-mail all students
--
-- Legit callers:
--   ban_student_for_sharing ← validate_lecture_code (107a) which now
--     passes auth.uid() as p_student_id → guard p_student_id=auth.uid()
--     keeps that path working.
--   create_notification ← possibly frontend self-notifications and
--     admin panels → allow self OR admin.
--   Edge Functions calling with service_role → auth.role()='service_role'
--     → exempt via the standard guard preamble.
-- =====================================================================

-- ---------- unban_student: admin only --------------------------------
CREATE OR REPLACE FUNCTION public.unban_student(p_student_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'admin_unban_student') THEN
        RETURN public.admin_unban_student(p_student_id);
    END IF;

    UPDATE public.student_bans
    SET is_active = false, updated_at = NOW()
    WHERE student_id = p_student_id AND is_active = true;

    UPDATE public.profiles
    SET banned_until = NULL, ban_reason = NULL
    WHERE id = p_student_id;

    RETURN jsonb_build_object('success', true, 'message', 'Student unbanned successfully');
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.unban_student(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.unban_student(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- ban_student_for_sharing: self only (internal callers pass
-- auth.uid()-derived id; direct abuse = banning a victim) -------------
CREATE OR REPLACE FUNCTION public.ban_student_for_sharing(
    p_student_id uuid, p_lecture_id uuid, p_attempted_code text,
    p_victim_student_id uuid,
    p_ip_address text DEFAULT NULL, p_device_fingerprint text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_banned_until TIMESTAMPTZ;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_banned_until := NOW() + INTERVAL '21 days';

    UPDATE public.profiles
    SET banned_until = v_banned_until,
        ban_reason = 'Code sharing violation detected. Account suspended for 21 days.',
        updated_at = NOW()
    WHERE id = p_student_id;

    INSERT INTO public.lecture_violations (
        lecture_id, offender_student_id, victim_student_id,
        attempted_code, ip_address, device_fingerprint, banned_until
    ) VALUES (
        p_lecture_id, p_student_id, p_victim_student_id,
        p_attempted_code, p_ip_address, p_device_fingerprint, v_banned_until
    );

    INSERT INTO public.lecture_access_logs (
        lecture_id, student_id, access_type, code_used,
        ip_address, device_fingerprint
    ) VALUES (
        p_lecture_id, p_student_id, 'violation', p_attempted_code,
        p_ip_address, p_device_fingerprint
    );

    RETURN true;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- create_notification: self or admin -----------------------
CREATE OR REPLACE FUNCTION public.create_notification(
    p_user_id uuid, p_title text, p_message text, p_type text,
    p_priority text DEFAULT 'normal', p_action_url text DEFAULT NULL,
    p_action_type text DEFAULT 'navigate',
    p_related_content_type text DEFAULT NULL,
    p_related_content_id text DEFAULT NULL,
    p_related_content_title text DEFAULT NULL,
    p_sender_id uuid DEFAULT NULL, p_sender_name text DEFAULT NULL,
    p_icon_type text DEFAULT 'default', p_image_url text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_notification_id UUID;
    v_user_email TEXT;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    SELECT email INTO v_user_email FROM auth.users WHERE id = p_user_id;

    INSERT INTO notifications (
        user_id, user_email, title, message, type, priority,
        action_url, action_type, related_content_type,
        related_content_id, related_content_title,
        sender_id, sender_name, icon_type, image_url
    ) VALUES (
        p_user_id, v_user_email, p_title, p_message, p_type, p_priority,
        p_action_url, p_action_type, p_related_content_type,
        p_related_content_id, p_related_content_title,
        p_sender_id, p_sender_name, p_icon_type, p_image_url
    )
    RETURNING id INTO v_notification_id;

    RETURN v_notification_id;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.create_notification(uuid, text, text, text, text, text, text, text, text, text, uuid, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.create_notification(uuid, text, text, text, text, text, text, text, text, text, uuid, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- send_bulk_notification: admin only -----------------------
CREATE OR REPLACE FUNCTION public.send_bulk_notification(
    p_user_ids uuid[], p_title text, p_message text, p_type text,
    p_priority text DEFAULT 'normal', p_action_url text DEFAULT NULL,
    p_sender_id uuid DEFAULT NULL, p_sender_name text DEFAULT NULL,
    p_related_content_title text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_count INTEGER := 0;
    v_user_id UUID;
    v_user_email TEXT;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    FOREACH v_user_id IN ARRAY p_user_ids LOOP
        SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
        IF v_user_email IS NOT NULL THEN
            INSERT INTO notifications (
                user_id, user_email, title, message, type, priority,
                action_url, sender_id, sender_name, related_content_title
            ) VALUES (
                v_user_id, v_user_email, p_title, p_message, p_type, p_priority,
                p_action_url, p_sender_id, p_sender_name, p_related_content_title
            );
            v_count := v_count + 1;
        END IF;
    END LOOP;

    RETURN v_count;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- notify_all_active_students: admin only -------------------
CREATE OR REPLACE FUNCTION public.notify_all_active_students(
    p_title text, p_message text, p_type text,
    p_priority text DEFAULT 'normal', p_action_url text DEFAULT NULL,
    p_sender_id uuid DEFAULT NULL, p_sender_name text DEFAULT NULL,
    p_related_content_title text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_count INTEGER := 0;
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    INSERT INTO notifications (
        user_id, user_email, title, message, type, priority,
        action_url, sender_id, sender_name, related_content_title
    )
    SELECT
        au.id, au.email, p_title, p_message, p_type, p_priority,
        p_action_url, p_sender_id, p_sender_name, p_related_content_title
    FROM auth.users au
    WHERE au.email IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM admins a WHERE a.user_id = au.id);

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.notify_all_active_students(text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.notify_all_active_students(text, text, text, text, text, uuid, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- student calls unban_student(victim) → 42501 forbidden
--   -- student calls create_notification(other_id,...) → forbidden
--   -- student calls create_notification(auth.uid(),...) → OK
--   -- admin calls send_bulk_notification → OK
--   -- service_role edge function → all OK
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- Restore previous definitions of the five functions (defs captured in
-- supabase/audit/ function dumps / this session's pg_get_functiondef
-- output); re-GRANT EXECUTE to anon/PUBLIC if previously granted.$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  BEGIN IF (has_function_privilege('anon','public.unban_student(uuid)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.unban_student(uuid)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.unban_student PASS
'; ELSE v_report:=v_report||'PRIV public.unban_student FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.unban_student -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.ban_student_for_sharing PASS
'; ELSE v_report:=v_report||'PRIV public.ban_student_for_sharing FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.ban_student_for_sharing -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.create_notification(uuid, text, text, text, text, text, text, text, text, text, uuid, text, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.create_notification(uuid, text, text, text, text, text, text, text, text, text, uuid, text, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.create_notification PASS
'; ELSE v_report:=v_report||'PRIV public.create_notification FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.create_notification -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.send_bulk_notification PASS
'; ELSE v_report:=v_report||'PRIV public.send_bulk_notification FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.send_bulk_notification -> '||SQLERRM||E'
'; END;
  BEGIN IF (has_function_privilege('anon','public.notify_all_active_students(text, text, text, text, text, uuid, text, text)','EXECUTE'))=false AND (has_function_privilege('authenticated','public.notify_all_active_students(text, text, text, text, text, uuid, text, text)','EXECUTE'))=true THEN v_report:=v_report||'PRIV public.notify_all_active_students PASS
'; ELSE v_report:=v_report||'PRIV public.notify_all_active_students FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV public.notify_all_active_students -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='unban_student'; v_report:=v_report||format('OVL unban_student n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL unban_student -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ban_student_for_sharing'; v_report:=v_report||format('OVL ban_student_for_sharing n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL ban_student_for_sharing -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='create_notification'; v_report:=v_report||format('OVL create_notification n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL create_notification -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='send_bulk_notification'; v_report:=v_report||format('OVL send_bulk_notification n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL send_bulk_notification -> '||SQLERRM||E'
'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='notify_all_active_students'; v_report:=v_report||format('OVL notify_all_active_students n=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL notify_all_active_students -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.create_notification('6393511e-d8ac-482d-b2aa-377da1f85852','probe','msg','custom'); v_report:=v_report||'N1 student self-notify PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N1 self-notify -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.create_notification('d45c444e-b60a-498e-a4c0-f35c270a1773','probe','msg','custom'); v_report:=v_report||'N2 student notify-other NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N2 notify-other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.send_bulk_notification(ARRAY['d45c444e-b60a-498e-a4c0-f35c270a1773']::uuid[],'t','m','custom'); v_report:=v_report||'N3 student bulk NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N3 bulk denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.notify_all_active_students('t','m','custom'); v_report:=v_report||'N4 student notify-all NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N4 notify-all denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.unban_student('d45c444e-b60a-498e-a4c0-f35c270a1773'); v_report:=v_report||'N5 student unban NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N5 unban denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.ban_student_for_sharing('d45c444e-b60a-498e-a4c0-f35c270a1773','00000000-0000-0000-0000-000000000000','X','6393511e-d8ac-482d-b2aa-377da1f85852'); v_report:=v_report||'N6 student ban-for-sharing NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N6 ban-for-sharing denied PASS ('||SQLERRM||')'||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.create_notification('6393511e-d8ac-482d-b2aa-377da1f85852','probe','msg','custom'); v_report:=v_report||'N7 admin notify-student PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N7 -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.send_bulk_notification(ARRAY['6393511e-d8ac-482d-b2aa-377da1f85852']::uuid[],'t','m','custom'); v_report:=v_report||'N8 admin bulk PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N8 -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.notify_all_active_students('t','m','custom'); v_report:=v_report||'N9 admin notify-all PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N9 -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.unban_student('6393511e-d8ac-482d-b2aa-377da1f85852'); v_report:=v_report||'N10 admin unban PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N10 -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
