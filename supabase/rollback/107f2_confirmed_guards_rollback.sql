-- ROLLBACK for 107f2_confirmed_guards — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

-- restore get_security_alerts
CREATE OR REPLACE FUNCTION public.get_security_alerts(p_limit integer DEFAULT 50, p_offset integer DEFAULT 0, p_severity text DEFAULT NULL::text, p_resolved boolean DEFAULT NULL::boolean, p_alert_type text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, alert_type text, severity text, user_id uuid, user_email text, title text, description text, details jsonb, ip_address inet, device_info jsonb, is_resolved boolean, resolved_by uuid, resolved_at timestamp with time zone, resolution_notes text, created_at timestamp with time zone, user_name text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
    RETURN QUERY
    SELECT 
        sa.id,
        sa.alert_type,
        sa.severity,
        sa.user_id,
        sa.user_email,
        sa.title,
        sa.description,
        sa.details,
        sa.ip_address,
        sa.device_info,
        sa.is_resolved,
        sa.resolved_by,
        sa.resolved_at,
        sa.resolution_notes,
        sa.created_at,
        COALESCE(
            p.full_name,
            au.raw_user_meta_data->>'full_name',
            au.email
        ) as user_name
    FROM public.security_alerts sa
    LEFT JOIN public.profiles p ON p.id = sa.user_id
    LEFT JOIN auth.users au ON au.id = sa.user_id
    WHERE (p_severity IS NULL OR sa.severity = p_severity)
    AND (p_resolved IS NULL OR sa.is_resolved = p_resolved)
    AND (p_alert_type IS NULL OR sa.alert_type = p_alert_type)
    ORDER BY sa.created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$function$

---FN---

REVOKE ALL ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_security_alerts(integer, integer, text, boolean, text) TO PUBLIC, anon, authenticated, service_role;

-- restore analyze_login_attempt
CREATE OR REPLACE FUNCTION public.analyze_login_attempt(p_user_id uuid, p_email text, p_ip_address inet, p_device_fingerprint text, p_device_info jsonb DEFAULT '{}'::jsonb, p_user_agent text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    v_last_login TIMESTAMP WITH TIME ZONE;
    v_last_ip INET;
    v_last_device TEXT;
    v_known_device BOOLEAN;
    v_risk_score INTEGER := 0;
    v_is_suspicious BOOLEAN := FALSE;
    v_alert_type TEXT;
    v_alert_title TEXT;
    v_alert_description TEXT;
    v_time_diff INTEGER;
    v_failed_attempts INTEGER;
    v_hour INTEGER;
BEGIN
    -- Check if this is a known device
    SELECT EXISTS(
        SELECT 1 FROM public.user_devices 
        WHERE user_id = p_user_id 
        AND device_fingerprint = p_device_fingerprint
        AND is_blocked = FALSE
    ) INTO v_known_device;
    
    -- Get last login info
    SELECT created_at, ip_address, device_fingerprint
    INTO v_last_login, v_last_ip, v_last_device
    FROM public.login_attempts
    WHERE user_id = p_user_id 
    AND attempt_type = 'success'
    ORDER BY created_at DESC
    LIMIT 1;
    
    -- Calculate time difference in minutes
    IF v_last_login IS NOT NULL THEN
        v_time_diff := EXTRACT(EPOCH FROM (NOW() - v_last_login)) / 60;
    END IF;
    
    -- Risk scoring
    IF NOT v_known_device THEN
        v_risk_score := v_risk_score + 30;
        v_is_suspicious := TRUE;
    END IF;
    
    IF v_last_ip IS NOT NULL AND v_last_ip != p_ip_address THEN
        v_risk_score := v_risk_score + 25;
        v_is_suspicious := TRUE;
    END IF;
    
    IF v_last_device IS NOT NULL AND v_last_device != p_device_fingerprint THEN
        v_risk_score := v_risk_score + 20;
    END IF;
    
    -- Check for unusual time (between 11 PM and 5 AM)
    v_hour := EXTRACT(HOUR FROM NOW());
    IF v_hour >= 23 OR v_hour <= 5 THEN
        v_risk_score := v_risk_score + 15;
        v_is_suspicious := TRUE;
    END IF;
    
    -- Check for rapid failed attempts in last 15 minutes
    SELECT COUNT(*) INTO v_failed_attempts
    FROM public.login_attempts
    WHERE (user_id = p_user_id OR email = p_email)
    AND attempt_type = 'failed'
    AND created_at > NOW() - INTERVAL '15 minutes';
    
    IF v_failed_attempts >= 3 THEN
        v_risk_score := v_risk_score + 25;
        v_is_suspicious := TRUE;
    END IF;
    
    -- Determine alert type and message
    IF v_failed_attempts >= 5 THEN
        v_alert_type := 'brute_force_attack';
        v_alert_title := 'هجوم عنيف محتمل (Brute Force)';
        v_alert_description := format('تم رصد %s محاولات فاشلة خلال 15 دقيقة للحساب: %s', v_failed_attempts, p_email);
    ELSIF NOT v_known_device AND v_last_ip IS NOT NULL AND v_last_ip != p_ip_address THEN
        v_alert_type := 'unusual_location';
        v_alert_title := 'تسجيل دخول من موقع جغرافي غير معتاد';
        v_alert_description := format('تم تسجيل الدخول من عنوان IP جديد: %s - الحساب: %s', HOST(p_ip_address), p_email);
    ELSIF NOT v_known_device THEN
        v_alert_type := 'new_device_login';
        v_alert_title := 'تسجيل دخول من جهاز جديد';
        v_alert_description := format('تم تسجيل الدخول من جهاز غير معروف - الحساب: %s', p_email);
    ELSIF v_failed_attempts >= 3 THEN
        v_alert_type := 'multiple_failed_attempts';
        v_alert_title := 'محاولات تسجيل دخول فاشلة متعددة';
        v_alert_description := format('تم رصد %s محاولات فاشلة - الحساب: %s', v_failed_attempts, p_email);
    ELSE
        v_alert_type := 'suspicious_login';
        v_alert_title := 'نشاط تسجيل دخول مشبوه';
        v_alert_description := format('تم رصد نشاط غير معتاد عند تسجيل الدخول - الحساب: %s', p_email);
    END IF;
    
    -- Insert security alert for high risk
    IF v_risk_score >= 50 THEN
        INSERT INTO public.security_alerts (
            alert_type,
            severity,
            user_id,
            user_email,
            title,
            description,
            details,
            ip_address,
            device_info,
            risk_score
        ) VALUES (
            v_alert_type,
            CASE 
                WHEN v_risk_score >= 80 THEN 'critical'
                WHEN v_risk_score >= 60 THEN 'high'
                ELSE 'medium'
            END,
            p_user_id,
            p_email,
            v_alert_title,
            v_alert_description,
            jsonb_build_object(
                'risk_score', v_risk_score,
                'known_device', v_known_device,
                'time_since_last_login', v_time_diff,
                'failed_attempts', v_failed_attempts,
                'last_ip', v_last_ip,
                'new_ip', p_ip_address,
                'last_device', v_last_device,
                'new_device', p_device_fingerprint
            ),
            p_ip_address,
            p_device_info,
            v_risk_score
        );
    END IF;
    
    -- Update or insert device info
    INSERT INTO public.user_devices (
        user_id, device_fingerprint, device_type, browser, os,
        screen_resolution, timezone, last_seen_at, login_count
    ) VALUES (
        p_user_id, p_device_fingerprint,
        p_device_info->>'device_type', p_device_info->>'browser',
        p_device_info->>'os', p_device_info->>'screen_resolution',
        p_device_info->>'timezone', NOW(), 1
    )
    ON CONFLICT (user_id, device_fingerprint) DO UPDATE SET
        last_seen_at = NOW(),
        login_count = user_devices.login_count + 1,
        device_name = EXCLUDED.device_name;
    
    RETURN jsonb_build_object(
        'is_suspicious', v_is_suspicious,
        'risk_score', v_risk_score,
        'alert_type', v_alert_type,
        'known_device', v_known_device,
        'requires_verification', v_risk_score >= 50
    );
END;
$function$

---FN---

REVOKE ALL ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.analyze_login_attempt(uuid, text, inet, text, jsonb, text) TO PUBLIC, anon, authenticated, service_role;

-- ROLLBACK END
