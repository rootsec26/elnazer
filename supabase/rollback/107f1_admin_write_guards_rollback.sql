-- ROLLBACK for 107f1_admin_write_guards — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.993Z


-- restore admin_lift_ban
admin_lift_ban|p_ban_id uuid, p_admin_id uuid, p_is_engineer boolean
CREATE OR REPLACE FUNCTION public.admin_lift_ban(p_ban_id uuid, p_admin_id uuid, p_is_engineer boolean DEFAULT false)
 RETURNS TABLE(success boolean, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_ban RECORD;
BEGIN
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.admin_lift_ban TO anon, authenticated, service_role;

-- restore confirm_admin_action
confirm_admin_action|p_admin_id uuid, p_totp_code text, p_action_type text, p_target_type text, p_target_id uuid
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
    -- Verify TOTP code
    v_is_valid := public.verify_totp_code(p_admin_id, p_totp_code);
    
    IF NOT v_is_valid THEN
        -- Log failed attempt
        INSERT INTO public.admin_action_verifications (admin_id, action_type, target_type, target_id, was_verified)
        VALUES (p_admin_id, p_action_type, p_target_type, p_target_id, false);
        
        RETURN jsonb_build_object(
            'verified', false,
            'reason', 'invalid_totp',
            'message', 'Invalid TOTP code. Please try again.'
        );
    END IF;
    
    -- Update verification log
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.confirm_admin_action TO anon, authenticated, service_role;

-- restore auto_grade_quiz_attempt
auto_grade_quiz_attempt|attempt_id_param uuid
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
  -- حساب الدرجة الكلية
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

  -- تحديث المحاولة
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

  -- إرجاع النتيجة
  SELECT json_build_object(
    'score', total_score,
    'total_marks', total_marks,
    'percentage', CASE WHEN total_marks > 0 THEN (total_score / total_marks) * 100 ELSE 0 END,
    'passed', total_score >= (SELECT passing_marks FROM quizzes q JOIN quiz_attempts qa ON q.id = qa.quiz_id WHERE qa.id = attempt_id_param)
  ) INTO result;

  RETURN result;
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.auto_grade_quiz_attempt TO anon, authenticated, service_role;

-- restore check_and_award_badges
check_and_award_badges|p_student_id uuid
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
    FOR badge_record IN SELECT * FROM public.badges WHERE is_active = true LOOP
        -- Check if student already has this badge
        SELECT EXISTS(
            SELECT 1 FROM public.student_badges 
            WHERE student_id = p_student_id AND badge_id = badge_record.id
        ) INTO already_has_badge;
        
        IF NOT already_has_badge THEN
            criteria_met := false;
            
            -- Check criteria based on badge type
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
                -- Award the badge
                INSERT INTO public.student_badges (student_id, badge_id, earned_at, notified)
                VALUES (p_student_id, badge_record.id, NOW(), false);
                
                -- Log the activity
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
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.check_and_award_badges TO anon, authenticated, service_role;

-- ROLLBACK END