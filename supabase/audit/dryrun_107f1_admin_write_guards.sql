-- DRY-RUN 107f1_admin_write_guards — DO-block format; EXECUTE per stmt; rolls back.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 107f-1: guards for obvious write-IDOR functions (batch 1)
--
-- Pattern: CREATE OR REPLACE with an in-body authorization check FIRST.
-- Signatures and return types unchanged. Idempotent (OR REPLACE).
--
-- Functions covered (defs verified against live pg_get_functiondef snapshot):
--   admin_lift_ban          — lifted ANY ban; no caller check at all.
--   confirm_admin_action    — trusted caller-supplied p_admin_id for TOTP.
--   auto_grade_quiz_attempt — rewrote quiz_attempts grades for ANY attempt_id.
--   check_and_award_badges  — awarded badges for ANY p_student_id.
--
-- Callers: no frontend/edge callers found for admin_lift_ban,
-- confirm_admin_action, auto_grade_quiz_attempt (grep src/api/functions = 0).
-- check_and_award_badges is invoked post-quiz client-side for the SAME user.
--
-- ROLLBACK (commented): restore previous defs from _db_snapshot/function_defs_raw.txt
--   (entries prefixed admin_lift_ban|, confirm_admin_action|, auto_grade_quiz_attempt|,
--    check_and_award_badges|).
-- =====================================================================

-- ---------- admin_lift_ban ----------
CREATE OR REPLACE FUNCTION public.admin_lift_ban(p_ban_id uuid, p_admin_id uuid, p_is_engineer boolean DEFAULT false)
 RETURNS TABLE(success boolean, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_ban RECORD;
BEGIN
    -- 107f: only admins may lift bans; p_admin_id must match the caller.
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND (auth.uid() IS NULL OR NOT public.is_admin(auth.uid())
            OR p_admin_id IS DISTINCT FROM auth.uid()) THEN
        RETURN QUERY SELECT false::BOOLEAN, 'Forbidden'::TEXT;
        RETURN;
    END IF;

    SELECT * INTO v_ban
    FROM public.student_bans
    WHERE id = p_ban_id;

    IF v_ban IS NULL THEN
        RETURN QUERY SELECT false::BOOLEAN, 'Ban not found'::TEXT;
        RETURN;
    END IF;

    IF v_ban.ban_type = 'wrong_lecture_code' AND NOT p_is_engineer THEN
        RETURN QUERY SELECT false::BOOLEAN, 'Only the engineer can lift a wrong-lecture-code ban. Admin must contact engineer.'::TEXT;
        RETURN;
    END IF;

    UPDATE public.student_bans
    SET is_active = false, updated_at = NOW()
    WHERE id = p_ban_id;

    RETURN QUERY SELECT true::BOOLEAN, 'Ban lifted successfully'::TEXT;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- confirm_admin_action ----------
CREATE OR REPLACE FUNCTION public.confirm_admin_action(p_admin_id uuid, p_totp_code text, p_action_type text, p_target_type text DEFAULT NULL::text, p_target_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    v_is_valid BOOLEAN;
    v_verification_id UUID;
BEGIN
    -- 107f: TOTP may only be confirmed for the CALLING admin.
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND (auth.uid() IS NULL OR p_admin_id IS DISTINCT FROM auth.uid()
            OR NOT public.is_admin(auth.uid())) THEN
        RETURN jsonb_build_object('verified', false, 'reason', 'forbidden', 'message', 'Forbidden');
    END IF;

    v_is_valid := public.verify_totp_code(p_admin_id, p_totp_code);

    IF NOT v_is_valid THEN
        INSERT INTO public.admin_action_verifications (admin_id, action_type, target_type, target_id, was_verified)
        VALUES (p_admin_id, p_action_type, p_target_type, p_target_id, false);

        RETURN jsonb_build_object(
            'verified', false,
            'reason', 'invalid_totp',
            'message', 'Invalid TOTP code. Please try again.'
        );
    END IF;

    UPDATE public.admin_action_verifications
    SET was_verified = true, verified_at = NOW(), totp_code = encode(digest(p_totp_code, 'sha256'), 'hex')
    WHERE admin_id = p_admin_id
    AND action_type = p_action_type
    AND was_verified = false
    AND created_at > NOW() - INTERVAL '5 minutes'
    RETURNING id INTO v_verification_id;

    RETURN jsonb_build_object(
        'verified', true,
        'verification_id', v_verification_id,
        'message', 'Action verified successfully'
    );
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- auto_grade_quiz_attempt ----------
-- Writes final grades: restrict to service_role or admin. Students must use
-- submit_quiz_attempt / evaluate-quiz-answers instead.
CREATE OR REPLACE FUNCTION public.auto_grade_quiz_attempt(attempt_id_param uuid)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  total_score DECIMAL := 0;
  total_marks INTEGER := 0;
  result JSON;
BEGIN
  -- 107f: grading is server/admin only.
  IF auth.role() IS DISTINCT FROM 'service_role'
     AND (auth.uid() IS NULL OR NOT public.is_admin(auth.uid())) THEN
    RETURN json_build_object('error', 'forbidden');
  END IF;

  SELECT
    COALESCE(SUM(
      CASE
        WHEN qo.is_correct THEN qq.marks
        ELSE 0
      END
    ), 0),
    COALESCE(SUM(qq.marks), 0)
  INTO total_score, total_marks
  FROM quiz_answers qa
  JOIN quiz_questions qq ON qa.question_id = qq.id
  LEFT JOIN question_options qo ON qa.selected_option_id = qo.id
  WHERE qa.attempt_id = attempt_id_param;

  UPDATE quiz_attempts
  SET
    score = total_score,
    total_marks = total_marks,
    percentage = CASE
      WHEN total_marks > 0 THEN (total_score / total_marks) * 100
      ELSE 0
    END,
    status = 'completed',
    completed_at = NOW()
  WHERE id = attempt_id_param;

  SELECT json_build_object(
    'score', total_score,
    'total_marks', total_marks,
    'percentage', CASE WHEN total_marks > 0 THEN (total_score / total_marks) * 100 ELSE 0 END,
    'passed', total_score >= (SELECT passing_marks FROM quizzes q JOIN quiz_attempts qa ON q.id = qa.quiz_id WHERE qa.id = attempt_id_param)
  ) INTO result;

  RETURN result;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.auto_grade_quiz_attempt(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.auto_grade_quiz_attempt(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- check_and_award_badges ----------
CREATE OR REPLACE FUNCTION public.check_and_award_badges(p_student_id uuid)
 RETURNS TABLE(badge_id uuid, badge_name text, is_new boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
    badge_record RECORD;
    criteria_met BOOLEAN;
    already_has_badge BOOLEAN;
BEGIN
    -- 107f: self or admin/service_role only.
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND (auth.uid() IS NULL
            OR (p_student_id IS DISTINCT FROM auth.uid() AND NOT public.is_admin(auth.uid()))) THEN
        RETURN;
    END IF;

    FOR badge_record IN SELECT * FROM public.badges WHERE is_active = true LOOP
        SELECT EXISTS(
            SELECT 1 FROM public.student_badges
            WHERE student_id = p_student_id AND badge_id = badge_record.id
        ) INTO already_has_badge;

        IF NOT already_has_badge THEN
            criteria_met := false;

            CASE badge_record.criteria_type
                WHEN 'quiz_score' THEN
                    SELECT EXISTS(
                        SELECT 1 FROM public.quiz_attempts
                        WHERE user_id = p_student_id
                        AND score >= badge_record.criteria_value
                    ) INTO criteria_met;

                WHEN 'streak_days' THEN
                    SELECT COALESCE(current_streak, 0) >= badge_record.criteria_value
                    FROM public.leaderboard_cache
                    WHERE student_id = p_student_id
                    INTO criteria_met;

                WHEN 'courses_completed' THEN
                    SELECT COUNT(*) >= badge_record.criteria_value
                    FROM public.course_enrollments
                    WHERE student_id = p_student_id AND status = 'completed'
                    INTO criteria_met;

                WHEN 'study_hours' THEN
                    SELECT COALESCE(
                        (SELECT SUM(EXTRACT(EPOCH FROM (ended_at - started_at))) / 3600
                         FROM public.study_sessions
                         WHERE student_id = p_student_id), 0
                    ) >= badge_record.criteria_value
                    INTO criteria_met;

                WHEN 'points_threshold' THEN
                    SELECT COALESCE(total_points, 0) >= badge_record.criteria_value
                    FROM public.leaderboard_cache
                    WHERE student_id = p_student_id
                    INTO criteria_met;

                WHEN 'quizzes_completed' THEN
                    SELECT COUNT(*) >= badge_record.criteria_value
                    FROM public.quiz_attempts
                    WHERE user_id = p_student_id
                    INTO criteria_met;
            END CASE;

            IF criteria_met THEN
                INSERT INTO public.student_badges (student_id, badge_id, earned_at, notified)
                VALUES (p_student_id, badge_record.id, NOW(), false);

                INSERT INTO public.gamification_activity (student_id, activity_type, description, points_change)
                VALUES (p_student_id, 'badge_earned', 'Earned badge: ' || badge_record.name, badge_record.points_reward);

                badge_id := badge_record.id;
                badge_name := badge_record.name;
                is_new := true;
                RETURN NEXT;
            END IF;
        END IF;
    END LOOP;

    RETURN;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.check_and_award_badges(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.check_and_award_badges(uuid) TO authenticated, service_role$mig$;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('admin_lift_ban','confirm_admin_action','auto_grade_quiz_attempt','check_and_award_badges'); v_report:=v_report||format('FN count=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'FN -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.admin_lift_ban(uuid,uuid,boolean)','EXECUTE')=false AND has_function_privilege('authenticated','public.admin_lift_ban(uuid,uuid,boolean)','EXECUTE')=true THEN v_report:=v_report||'PRIV admin_lift_ban PASS
'; ELSE v_report:=v_report||'PRIV admin_lift_ban FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV admin_lift_ban -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.auto_grade_quiz_attempt(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.auto_grade_quiz_attempt(uuid)','EXECUTE')=true THEN v_report:=v_report||'PRIV auto_grade PASS
'; ELSE v_report:=v_report||'PRIV auto_grade FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV auto_grade -> '||SQLERRM||E'
'; END;
  BEGIN UPDATE public.student_bans SET is_active=false WHERE id='00000000-0000-0000-0000-000000000000'; v_report:=v_report||'P1 ban-update NO-ERROR
'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.admin_lift_ban('00000000-0000-0000-0000-000000000000'::uuid,'6393511e-d8ac-482d-b2aa-377da1f85852'::uuid,false) WHERE success=false; v_report:=v_report||format('F1 student admin_lift_ban blocked rows=%s %s\n',v_cnt,CASE WHEN v_cnt=1 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'F1 -> '||SQLERRM||E'\n'; END;
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.auto_grade_quiz_attempt('00000000-0000-0000-0000-000000000000'::uuid)->>'error')='forbidden' THEN 'F2 student auto_grade forbidden PASS'||E'\n' ELSE 'F2 auto_grade NOT-forbidden -> FAIL'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'F2 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.check_and_award_badges('d45c444e-b60a-498e-a4c0-f35c270a1773'::uuid); v_report:=v_report||format('F3 student badges-for-other rows=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'F3 -> '||SQLERRM||E'\n'; END;
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.confirm_admin_action('6393511e-d8ac-482d-b2aa-377da1f85852'::uuid,'000000','probe','probe')->>'reason')='forbidden' THEN 'F4 student confirm_admin_action forbidden PASS'||E'\n' ELSE 'F4 NOT-forbidden -> FAIL'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'F4 -> '||SQLERRM||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.admin_lift_ban('00000000-0000-0000-0000-000000000000'::uuid,'d45c444e-b60a-498e-a4c0-f35c270a1773'::uuid,false) WHERE message='Ban not found'; v_report:=v_report||format('F5 admin admin_lift_ban guard-passed rows=%s %s\n',v_cnt,CASE WHEN v_cnt=1 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'F5 -> '||SQLERRM||E'\n'; END;
  BEGIN v_report:=v_report||(SELECT CASE WHEN (public.auto_grade_quiz_attempt('00000000-0000-0000-0000-000000000000'::uuid)->>'error') IS NULL THEN 'F6 admin auto_grade guard-passed PASS'||E'\n' ELSE 'F6 -> FAIL'||E'\n' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||CASE WHEN SQLERRM LIKE '%forbidden%' THEN 'F6 admin auto_grade -> FAIL ('||SQLERRM||')'||E'\n' ELSE 'F6 admin auto_grade guard-passed (body err: '||SQLERRM||') PASS'||E'\n' END; END;
  BEGIN IF has_function_privilege('anon','public.confirm_admin_action(uuid, text, text, text, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.confirm_admin_action(uuid, text, text, text, uuid)','EXECUTE')=true THEN v_report:=v_report||'PRIV confirm_admin_action PASS'||E'\n'; ELSE v_report:=v_report||'PRIV confirm_admin_action FAIL'||E'\n'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV confirm_admin_action -> '||SQLERRM||E'\n'; END;
  BEGIN IF has_function_privilege('anon','public.check_and_award_badges(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.check_and_award_badges(uuid)','EXECUTE')=true THEN v_report:=v_report||'PRIV check_and_award_badges PASS'||E'\n'; ELSE v_report:=v_report||'PRIV check_and_award_badges FAIL'||E'\n'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV check_and_award_badges -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('admin_lift_ban','confirm_admin_action','auto_grade_quiz_attempt','check_and_award_badges'); v_report:=v_report||format('OVL batch1 n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'OVL -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'
' || v_report;
END $dryrun$;
