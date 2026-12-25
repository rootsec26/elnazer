-- ==========================================
-- Advanced Security System - Content Protection & Session Control
-- ==========================================
-- Migration 16: Comprehensive security enhancements including:
-- 1. Enhanced watermark tracking
-- 2. Suspicious login detection system
-- 3. Security alerts for admin dashboard
-- 4. Advanced session monitoring
-- ==========================================

-- ==========================================
-- 1. Enhanced Watermark Tracking Table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.watermark_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL,
    course_id TEXT,
    session_start TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    session_end TIMESTAMP WITH TIME ZONE,
    watermark_text TEXT NOT NULL,
    watermark_config JSONB DEFAULT '{
        "opacity": 0.3,
        "animation_duration": 8,
        "font_size": 14,
        "rotation": -15
    }',
    ip_address INET,
    device_fingerprint TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_watermark_sessions_user_id ON public.watermark_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_watermark_sessions_video_id ON public.watermark_sessions(video_id);
CREATE INDEX IF NOT EXISTS idx_watermark_sessions_active ON public.watermark_sessions(is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_watermark_sessions_start ON public.watermark_sessions(session_start);

-- Enable RLS
ALTER TABLE public.watermark_sessions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own watermark sessions"
    ON public.watermark_sessions FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can insert own watermark sessions"
    ON public.watermark_sessions FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own watermark sessions"
    ON public.watermark_sessions FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- ==========================================
-- 2. Suspicious Login Detection Table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.login_attempts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    email TEXT,
    ip_address INET,
    device_fingerprint TEXT,
    device_info JSONB DEFAULT '{}',
    user_agent TEXT,
    country TEXT,
    city TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    attempt_type TEXT NOT NULL CHECK (attempt_type IN ('success', 'failed', 'suspicious', 'blocked')),
    failure_reason TEXT,
    risk_score INTEGER DEFAULT 0 CHECK (risk_score >= 0 AND risk_score <= 100),
    is_new_device BOOLEAN DEFAULT FALSE,
    is_new_location BOOLEAN DEFAULT FALSE,
    is_brute_force_attempt BOOLEAN DEFAULT FALSE,
    is_unusual_time BOOLEAN DEFAULT FALSE,
    time_since_last_login INTEGER, -- in minutes
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for login attempts
CREATE INDEX IF NOT EXISTS idx_login_attempts_user_id ON public.login_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_login_attempts_email ON public.login_attempts(email);
CREATE INDEX IF NOT EXISTS idx_login_attempts_ip ON public.login_attempts(ip_address);
CREATE INDEX IF NOT EXISTS idx_login_attempts_created ON public.login_attempts(created_at);
CREATE INDEX IF NOT EXISTS idx_login_attempts_type ON public.login_attempts(attempt_type);
CREATE INDEX IF NOT EXISTS idx_login_attempts_risk ON public.login_attempts(risk_score) WHERE risk_score > 50;

-- Enable RLS
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own login attempts"
    ON public.login_attempts FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admins can view all login attempts"
    ON public.login_attempts FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

-- ==========================================
-- 3. Security Alerts Table for Admin Dashboard
-- ==========================================
CREATE TABLE IF NOT EXISTS public.security_alerts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    alert_type TEXT NOT NULL CHECK (alert_type IN (
        'suspicious_login',
        'multiple_failed_attempts',
        'new_device_login',
        'unusual_location',
        'brute_force_attack',
        'account_takeover_attempt',
        'concurrent_session_detected',
        'watermark_tampering',
        'devtools_detected',
        'screen_recording_detected'
    )),
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_email TEXT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    details JSONB DEFAULT '{}',
    ip_address INET,
    device_info JSONB DEFAULT '{}',
    is_resolved BOOLEAN DEFAULT FALSE,
    resolved_by UUID REFERENCES auth.users(id),
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for security alerts
CREATE INDEX IF NOT EXISTS idx_security_alerts_user_id ON public.security_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_security_alerts_type ON public.security_alerts(alert_type);
CREATE INDEX IF NOT EXISTS idx_security_alerts_severity ON public.security_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_security_alerts_resolved ON public.security_alerts(is_resolved);
CREATE INDEX IF NOT EXISTS idx_security_alerts_created ON public.security_alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_alerts_unresolved ON public.security_alerts(is_resolved, created_at DESC) WHERE is_resolved = FALSE;

-- Enable RLS
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Only admins can view security alerts"
    ON public.security_alerts FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Only admins can insert security alerts"
    ON public.security_alerts FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Only admins can update security alerts"
    ON public.security_alerts FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid()
        )
    );

-- ==========================================
-- 4. User Device History Table
-- ==========================================
CREATE TABLE IF NOT EXISTS public.user_devices (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_fingerprint TEXT NOT NULL,
    device_name TEXT,
    device_type TEXT, -- mobile, desktop, tablet
    browser TEXT,
    os TEXT,
    os_version TEXT,
    screen_resolution TEXT,
    timezone TEXT,
    first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_seen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_trusted BOOLEAN DEFAULT FALSE,
    is_blocked BOOLEAN DEFAULT FALSE,
    block_reason TEXT,
    login_count INTEGER DEFAULT 1,
    UNIQUE(user_id, device_fingerprint)
);

-- Indexes for user devices
CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON public.user_devices(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_fingerprint ON public.user_devices(device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_user_devices_trusted ON public.user_devices(is_trusted);

-- Enable RLS
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own devices"
    ON public.user_devices FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can update own devices"
    ON public.user_devices FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- ==========================================
-- 5. Functions for Suspicious Login Detection
-- ==========================================

-- Function to analyze login attempt and detect suspicious activity
CREATE OR REPLACE FUNCTION public.analyze_login_attempt(
    p_user_id UUID,
    p_email TEXT,
    p_ip_address INET,
    p_device_fingerprint TEXT,
    p_device_info JSONB DEFAULT '{}',
    p_user_agent TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

-- ==========================================
-- 6. Function to Record Login Attempt
-- ==========================================
CREATE OR REPLACE FUNCTION public.record_login_attempt(
    p_user_id UUID,
    p_email TEXT,
    p_ip_address INET,
    p_device_fingerprint TEXT,
    p_device_info JSONB DEFAULT '{}',
    p_user_agent TEXT DEFAULT '',
    p_attempt_type TEXT DEFAULT 'success',
    p_failure_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_analysis JSONB;
BEGIN
    -- Insert login attempt
    INSERT INTO public.login_attempts (
        user_id, email, ip_address, device_fingerprint,
        device_info, user_agent, attempt_type, failure_reason
    ) VALUES (
        p_user_id, p_email, p_ip_address, p_device_fingerprint,
        p_device_info, p_user_agent, p_attempt_type, p_failure_reason
    );
    
    -- Analyze if it's a successful login
    IF p_attempt_type = 'success' AND p_user_id IS NOT NULL THEN
        v_analysis := public.analyze_login_attempt(
            p_user_id, p_email, p_ip_address, 
            p_device_fingerprint, p_device_info, p_user_agent
        );
        RETURN v_analysis;
    END IF;
    
    RETURN jsonb_build_object('success', true);
END;
$$;

-- ==========================================
-- 7. Function to Record Watermark Session
-- ==========================================
CREATE OR REPLACE FUNCTION public.record_watermark_session(
    p_user_id UUID,
    p_video_id TEXT,
    p_course_id TEXT DEFAULT NULL,
    p_watermark_text TEXT DEFAULT NULL,
    p_watermark_config JSONB DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_session_id UUID;
BEGIN
    -- Get user phone if watermark text not provided
    IF p_watermark_text IS NULL THEN
        SELECT COALESCE(
            raw_user_meta_data->>'student_phone',
            raw_user_meta_data->>'phone',
            raw_user_meta_data->>'parent_phone',
            email
        ) INTO p_watermark_text
        FROM auth.users
        WHERE id = p_user_id;
    END IF;
    
    INSERT INTO public.watermark_sessions (
        user_id, video_id, course_id, watermark_text,
        watermark_config, ip_address, device_fingerprint
    ) VALUES (
        p_user_id, p_video_id, p_course_id, p_watermark_text,
        COALESCE(p_watermark_config, '{
            "opacity": 0.3,
            "animation_duration": 8,
            "font_size": 14,
            "rotation": -15
        }'::jsonb),
        p_ip_address, p_device_fingerprint
    )
    RETURNING id INTO v_session_id;
    
    RETURN v_session_id;
END;
$$;

-- ==========================================
-- 8. Function to End Watermark Session
-- ==========================================
CREATE OR REPLACE FUNCTION public.end_watermark_session(
    p_session_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.watermark_sessions
    SET session_end = NOW(), is_active = FALSE
    WHERE id = p_session_id;
    
    RETURN TRUE;
END;
$$;

-- ==========================================
-- 9. Function to Get Security Alerts for Admin
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_security_alerts(
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0,
    p_severity TEXT DEFAULT NULL,
    p_resolved BOOLEAN DEFAULT NULL,
    p_alert_type TEXT DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    alert_type TEXT,
    severity TEXT,
    user_id UUID,
    user_email TEXT,
    title TEXT,
    description TEXT,
    details JSONB,
    ip_address INET,
    device_info JSONB,
    is_resolved BOOLEAN,
    resolved_by UUID,
    resolved_at TIMESTAMP WITH TIME ZONE,
    resolution_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    user_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

-- ==========================================
-- 10. Function to Resolve Security Alert
-- ==========================================
CREATE OR REPLACE FUNCTION public.resolve_security_alert(
    p_alert_id UUID,
    p_resolution_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.security_alerts
    SET is_resolved = TRUE,
        resolved_by = auth.uid(),
        resolved_at = NOW(),
        resolution_notes = p_resolution_notes,
        updated_at = NOW()
    WHERE id = p_alert_id;
    
    RETURN TRUE;
END;
$$;

-- ==========================================
-- 11. Function to Get Security Statistics
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_security_stats(
    p_days INTEGER DEFAULT 7
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSONB;
    v_unresolved_critical INTEGER;
    v_unresolved_high INTEGER;
    v_total_alerts INTEGER;
    v_suspicious_logins INTEGER;
    v_brute_force_attempts INTEGER;
    v_new_devices INTEGER;
BEGIN
    -- Count unresolved alerts by severity
    SELECT COUNT(*) INTO v_unresolved_critical
    FROM public.security_alerts
    WHERE is_resolved = FALSE AND severity = 'critical'
    AND created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    SELECT COUNT(*) INTO v_unresolved_high
    FROM public.security_alerts
    WHERE is_resolved = FALSE AND severity = 'high'
    AND created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    SELECT COUNT(*) INTO v_total_alerts
    FROM public.security_alerts
    WHERE created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    SELECT COUNT(*) INTO v_suspicious_logins
    FROM public.security_alerts
    WHERE alert_type IN ('suspicious_login', 'unusual_location', 'new_device_login')
    AND created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    SELECT COUNT(*) INTO v_brute_force_attempts
    FROM public.security_alerts
    WHERE alert_type = 'brute_force_attack'
    AND created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    SELECT COUNT(*) INTO v_new_devices
    FROM public.security_alerts
    WHERE alert_type = 'new_device_login'
    AND created_at > NOW() - (p_days || ' days')::INTERVAL;
    
    v_result := jsonb_build_object(
        'unresolved_critical', v_unresolved_critical,
        'unresolved_high', v_unresolved_high,
        'total_alerts', v_total_alerts,
        'suspicious_logins', v_suspicious_logins,
        'brute_force_attempts', v_brute_force_attempts,
        'new_devices', v_new_devices,
        'period_days', p_days
    );
    
    RETURN v_result;
END;
$$;

-- ==========================================
-- 12. Trigger to Update Timestamps
-- ==========================================
CREATE OR REPLACE FUNCTION public.update_security_alerts_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER security_alerts_updated_at
    BEFORE UPDATE ON public.security_alerts
    FOR EACH ROW
    EXECUTE FUNCTION public.update_security_alerts_timestamp();

-- ==========================================
-- 13. Grant Permissions
-- ==========================================
GRANT ALL ON public.watermark_sessions TO authenticated;
GRANT ALL ON public.login_attempts TO authenticated;
GRANT ALL ON public.security_alerts TO authenticated;
GRANT ALL ON public.user_devices TO authenticated;

GRANT EXECUTE ON FUNCTION public.analyze_login_attempt TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_login_attempt TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_watermark_session TO authenticated;
GRANT EXECUTE ON FUNCTION public.end_watermark_session TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_security_alerts TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_security_alert TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_security_stats TO authenticated;

-- ==========================================
-- COMPLETION
-- ==========================================
SELECT 'Advanced Security System tables and functions created successfully!' as status;
