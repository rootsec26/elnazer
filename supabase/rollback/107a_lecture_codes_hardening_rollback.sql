-- ROLLBACK for 107a_lecture_codes_hardening — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.994Z


-- restore validate_lecture_code
validate_lecture_code|p_lecture_id uuid, p_student_id uuid, p_code text, p_ip_address text, p_device_fingerprint text
CREATE OR REPLACE FUNCTION public.validate_lecture_code(p_lecture_id uuid, p_student_id uuid, p_code text, p_ip_address text DEFAULT NULL::text, p_device_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(status text, message text, is_banned boolean, ban_days_remaining integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_code_record RECORD;
    v_ban_check RECORD;
BEGIN
    -- First check if student is banned
    SELECT * INTO v_ban_check FROM public.is_student_banned(p_student_id);
    
    IF v_ban_check.is_banned THEN
        RETURN QUERY SELECT 
            'banned'::TEXT,
            'Your account is suspended for ' || v_ban_check.days_remaining || ' days. Reason: ' || v_ban_check.ban_reason,
            true,
            v_ban_check.days_remaining;
        RETURN;
    END IF;
    
    -- Check if code exists and get owner
    SELECT * INTO v_code_record
    FROM public.lecture_codes
    WHERE unique_code = upper(p_code)
    AND lecture_id = p_lecture_id;
    
    -- Code doesn't exist
    IF v_code_record IS NULL THEN
        RETURN QUERY SELECT 
            'invalid'::TEXT,
            'Invalid code. Please check and try again.'::TEXT,
            false,
            0;
        RETURN;
    END IF;
    
    -- Code belongs to another student (SHARING DETECTED!)
    IF v_code_record.student_id != p_student_id THEN
        -- Apply 21-day ban
        PERFORM public.ban_student_for_sharing(
            p_student_id, p_lecture_id, upper(p_code),
            v_code_record.student_id, p_ip_address, p_device_fingerprint
        );
        
        RETURN QUERY SELECT 
            'banned'::TEXT,
            'ACCOUNT SUSPENDED: Code sharing detected. Your account is suspended for 21 days.'::TEXT,
            true,
            21;
        RETURN;
    END IF;
    
    -- Code already used
    IF v_code_record.is_used THEN
        RETURN QUERY SELECT 
            'used'::TEXT,
            'This code has already been used.'::TEXT,
            false,
            0;
        RETURN;
    END IF;
    
    -- SUCCESS: Code is valid and belongs to this student
    UPDATE public.lecture_codes
    SET is_used = true,
        used_at = NOW(),
        ip_address = p_ip_address,
        device_fingerprint = p_device_fingerprint
    WHERE id = v_code_record.id;
    
    -- Log successful access
    INSERT INTO public.lecture_access_logs (
        lecture_id, student_id, access_type, code_used,
        ip_address, device_fingerprint
    ) VALUES (
        p_lecture_id, p_student_id, 'code', upper(p_code),
        p_ip_address, p_device_fingerprint
    );
    
    RETURN QUERY SELECT 
        'success'::TEXT,
        'Code validated successfully. Access granted.'::TEXT,
        false,
        0;
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.validate_lecture_code TO anon, authenticated, service_role;

-- restore validate_lecture_code_with_attempts
validate_lecture_code_with_attempts|p_student_id uuid, p_lecture_id uuid, p_entered_code text, p_correct_code text, p_ip_address text, p_device_fingerprint text
CREATE OR REPLACE FUNCTION public.validate_lecture_code_with_attempts(p_student_id uuid, p_lecture_id uuid, p_entered_code text, p_correct_code text, p_ip_address text DEFAULT NULL::text, p_device_fingerprint text DEFAULT NULL::text)
 RETURNS TABLE(is_valid boolean, is_banned boolean, ban_message text, attempts_remaining integer, requires_admin boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_wrong_attempts INTEGER;
    v_is_correct BOOLEAN;
    v_existing_ban INTEGER;
BEGIN
    -- Check if already banned for wrong codes
    SELECT COUNT(*) INTO v_existing_ban
    FROM public.student_bans
    WHERE student_id = p_student_id
    AND ban_type = 'wrong_lecture_code'
    AND is_active = true;
    
    IF v_existing_ban > 0 THEN
        RETURN QUERY SELECT 
            false::BOOLEAN, 
            true::BOOLEAN, 
            'You are permanently banned from accessing this course. Contact the engineer to restore access.'::TEXT,
            0::INTEGER,
            true::BOOLEAN;
        RETURN;
    END IF;
    
    -- Check if code is correct
    v_is_correct := (p_entered_code = p_correct_code);
    
    -- Record the attempt
    INSERT INTO public.lecture_code_attempts (
        student_id, lecture_id, attempted_code, is_correct,
        ip_address, device_fingerprint
    ) VALUES (
        p_student_id, p_lecture_id, p_entered_code, v_is_correct,
        p_ip_address, p_device_fingerprint
    );
    
    IF v_is_correct THEN
        -- Reset wrong attempts count by updating metadata
        UPDATE public.lecture_code_attempts
        SET metadata = jsonb_build_object('reset_at', NOW())
        WHERE student_id = p_student_id AND lecture_id = p_lecture_id AND is_correct = false;
        
        RETURN QUERY SELECT true::BOOLEAN, false::BOOLEAN, NULL::TEXT, 3::INTEGER, false::BOOLEAN;
        RETURN;
    END IF;
    
    -- Count wrong attempts for this lecture
    SELECT COUNT(*) INTO v_wrong_attempts
    FROM public.lecture_code_attempts
    WHERE student_id = p_student_id
    AND lecture_id = p_lecture_id
    AND is_correct = false
    AND attempt_at > NOW() - INTERVAL '1 hour'; -- Reset after 1 hour
    
    -- If 3 wrong attempts, permanent ban
    IF v_wrong_attempts >= 3 THEN
        INSERT INTO public.student_bans (
            student_id, ban_type, ban_reason, ban_duration_days, ban_expires_at,
            violation_count, max_violations, device_fingerprint, ip_address,
            metadata
        ) VALUES (
            p_student_id, 'wrong_lecture_code',
            'Entered wrong lecture code 3 times. Permanent ban until admin contacts engineer.',
            NULL, NULL,  -- Permanent
            v_wrong_attempts, 3, p_device_fingerprint, p_ip_address,
            jsonb_build_object('lecture_id', p_lecture_id, 'attempts', v_wrong_attempts)
        );
        
        RETURN QUERY SELECT 
            false::BOOLEAN, 
            true::BOOLEAN, 
            'You entered the wrong code 3 times. You are permanently banned. Contact the admin to reach the engineer.'::TEXT,
            0::INTEGER,
            true::BOOLEAN;
        RETURN;
    END IF;
    
    RETURN QUERY SELECT 
        false::BOOLEAN, 
        false::BOOLEAN, 
        format('Wrong code. Attempt %s/3. After 3 wrong attempts, you will be permanently banned.', v_wrong_attempts)::TEXT,
        (3 - v_wrong_attempts)::INTEGER,
        false::BOOLEAN;
END;
$function$

---FN---

-- ACL restore (approximation — original had PUBLIC+authenticated EXECUTE):
GRANT EXECUTE ON FUNCTION public.validate_lecture_code_with_attempts TO anon, authenticated, service_role;

-- ROLLBACK END