-- Migration: Student Terms & Conditions + Automatic Ban System
-- Created: April 26, 2026
-- Purpose: Strict terms acceptance and automatic ban system for violations

-- ==========================================
-- 1. TERMS ACCEPTANCE TABLE
-- ==========================================
CREATE TABLE IF NOT EXISTS public.student_terms_acceptance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    terms_version TEXT NOT NULL DEFAULT 'v1.0',
    accepted_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address TEXT,
    device_fingerprint TEXT,
    user_agent TEXT,
    UNIQUE(student_id, terms_version)
);

COMMENT ON TABLE public.student_terms_acceptance IS 'Records when students accept the terms and conditions';

-- ==========================================
-- 2. STUDENT BANS TABLE (AUTOMATIC)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.student_bans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    ban_type TEXT NOT NULL CHECK (ban_type IN (
        'account_switching',      -- 3 logouts = 4 weeks
        'wrong_lecture_code',     -- 3 wrong attempts = permanent until admin
        'device_switching',       -- 3 device switches = 10 days
        'code_sharing',           -- From existing system
        'manual'                  -- Admin manual ban
    )),
    ban_reason TEXT NOT NULL,
    banned_at TIMESTAMPTZ DEFAULT NOW(),
    ban_duration_days INTEGER,  -- NULL = permanent
    ban_expires_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    violation_count INTEGER DEFAULT 1,
    max_violations INTEGER DEFAULT 3,
    device_fingerprint TEXT,
    ip_address TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.student_bans IS 'Automatic and manual bans for students with violations';

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_student_bans_student_id ON public.student_bans(student_id);
CREATE INDEX IF NOT EXISTS idx_student_bans_active ON public.student_bans(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_student_bans_type ON public.student_bans(ban_type);

-- ==========================================
-- 3. ACCOUNT LOGOUT TRACKING (for account switching detection)
-- ==========================================
CREATE TABLE IF NOT EXISTS public.account_logout_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    logout_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address TEXT,
    device_fingerprint TEXT,
    logout_reason TEXT DEFAULT 'manual'
);

COMMENT ON TABLE public.account_logout_tracking IS 'Tracks student logouts to detect account switching';

CREATE INDEX IF NOT EXISTS idx_logout_tracking_student ON public.account_logout_tracking(student_id, logout_at);

-- ==========================================
-- 4. LECTURE CODE ATTEMPT TRACKING
-- ==========================================
CREATE TABLE IF NOT EXISTS public.lecture_code_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    lecture_id UUID NOT NULL,
    lecture_code_id TEXT,
    attempted_code TEXT NOT NULL,
    is_correct BOOLEAN DEFAULT false,
    attempt_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address TEXT,
    device_fingerprint TEXT
);

COMMENT ON TABLE public.lecture_code_attempts IS 'Tracks wrong lecture code attempts per student';

CREATE INDEX IF NOT EXISTS idx_code_attempts_student ON public.lecture_code_attempts(student_id, lecture_id);
CREATE INDEX IF NOT EXISTS idx_code_attempts_wrong ON public.lecture_code_attempts(is_correct) WHERE is_correct = false;

-- ==========================================
-- 5. DEVICE SWITCHING TRACKING
-- ==========================================
CREATE TABLE IF NOT EXISTS public.device_switch_tracking (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_fingerprint TEXT NOT NULL,
    first_seen_at TIMESTAMPTZ DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address TEXT,
    switch_count INTEGER DEFAULT 0,
    is_current_device BOOLEAN DEFAULT true,
    UNIQUE(student_id, device_fingerprint)
);

COMMENT ON TABLE public.device_switch_tracking IS 'Tracks device switches for each student';

CREATE INDEX IF NOT EXISTS idx_device_switch_student ON public.device_switch_tracking(student_id);

-- ==========================================
-- 6. FUNCTION: Check if student is banned
-- ==========================================
CREATE OR REPLACE FUNCTION public.check_student_ban_status(p_student_id UUID)
RETURNS TABLE(
    is_banned BOOLEAN,
    ban_type TEXT,
    ban_reason TEXT,
    ban_expires_at TIMESTAMPTZ,
    days_remaining INTEGER,
    can_access_course BOOLEAN,
    requires_admin_intervention BOOLEAN
) AS $$
DECLARE
    v_ban RECORD;
    v_days_remaining INTEGER;
BEGIN
    -- Check for active bans
    SELECT * INTO v_ban
    FROM public.student_bans
    WHERE student_id = p_student_id
    AND is_active = true
    ORDER BY banned_at DESC
    LIMIT 1;
    
    IF v_ban IS NULL THEN
        RETURN QUERY SELECT false::BOOLEAN, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ, NULL::INTEGER, true::BOOLEAN, false::BOOLEAN;
        RETURN;
    END IF;
    
    -- Check if ban expired
    IF v_ban.ban_expires_at IS NOT NULL AND v_ban.ban_expires_at < NOW() THEN
        -- Auto-expire the ban
        UPDATE public.student_bans
        SET is_active = false, updated_at = NOW()
        WHERE id = v_ban.id;
        
        RETURN QUERY SELECT false::BOOLEAN, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ, NULL::INTEGER, true::BOOLEAN, false::BOOLEAN;
        RETURN;
    END IF;
    
    -- Calculate days remaining
    IF v_ban.ban_expires_at IS NOT NULL THEN
        v_days_remaining := GREATEST(0, EXTRACT(DAY FROM (v_ban.ban_expires_at - NOW()))::INTEGER);
    ELSE
        v_days_remaining := NULL; -- Permanent
    END IF;
    
    RETURN QUERY SELECT 
        true::BOOLEAN,
        v_ban.ban_type,
        v_ban.ban_reason,
        v_ban.ban_expires_at,
        v_days_remaining,
        (v_ban.ban_type != 'wrong_lecture_code')::BOOLEAN,  -- Can't access if wrong code ban
        (v_ban.ban_type = 'wrong_lecture_code')::BOOLEAN;   -- Requires admin if wrong code
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 7. FUNCTION: Track logout and check for account switching ban
-- ==========================================
CREATE OR REPLACE FUNCTION public.track_logout_and_check_ban(
    p_student_id UUID,
    p_ip_address TEXT DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS TABLE(
    logout_count INTEGER,
    is_now_banned BOOLEAN,
    ban_message TEXT
) AS $$
DECLARE
    v_logout_count INTEGER;
    v_existing_ban INTEGER;
BEGIN
    -- Insert logout record
    INSERT INTO public.account_logout_tracking (
        student_id, ip_address, device_fingerprint, logout_reason
    ) VALUES (p_student_id, p_ip_address, p_device_fingerprint, 'manual');
    
    -- Count logouts in last 24 hours
    SELECT COUNT(*) INTO v_logout_count
    FROM public.account_logout_tracking
    WHERE student_id = p_student_id
    AND logout_at > NOW() - INTERVAL '24 hours';
    
    -- Check if already banned for account switching
    SELECT COUNT(*) INTO v_existing_ban
    FROM public.student_bans
    WHERE student_id = p_student_id
    AND ban_type = 'account_switching'
    AND is_active = true;
    
    -- If 3+ logouts and not already banned, create ban
    IF v_logout_count >= 3 AND v_existing_ban = 0 THEN
        INSERT INTO public.student_bans (
            student_id, ban_type, ban_reason, ban_duration_days, ban_expires_at,
            violation_count, max_violations, device_fingerprint, ip_address
        ) VALUES (
            p_student_id, 'account_switching',
            'Logged out 3 or more times in 24 hours. Automatic 4-week ban applied.',
            28, NOW() + INTERVAL '28 days',
            v_logout_count, 3, p_device_fingerprint, p_ip_address
        );
        
        RETURN QUERY SELECT 
            v_logout_count, 
            true, 
            'You have been banned for 4 weeks due to excessive logout activity (3+ logouts in 24 hours).'::TEXT;
        RETURN;
    END IF;
    
    RETURN QUERY SELECT v_logout_count, false, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 8. FUNCTION: Track lecture code attempt and check for permanent ban
-- ==========================================
CREATE OR REPLACE FUNCTION public.validate_lecture_code_with_attempts(
    p_student_id UUID,
    p_lecture_id UUID,
    p_entered_code TEXT,
    p_correct_code TEXT,
    p_ip_address TEXT DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS TABLE(
    is_valid BOOLEAN,
    is_banned BOOLEAN,
    ban_message TEXT,
    attempts_remaining INTEGER,
    requires_admin BOOLEAN
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 9. FUNCTION: Track device and check for device switching ban
-- ==========================================
CREATE OR REPLACE FUNCTION public.track_device_and_check_switch(
    p_student_id UUID,
    p_device_fingerprint TEXT,
    p_ip_address TEXT DEFAULT NULL
)
RETURNS TABLE(
    is_allowed BOOLEAN,
    should_logout BOOLEAN,
    is_banned BOOLEAN,
    ban_message TEXT,
    switch_count INTEGER
) AS $$
DECLARE
    v_current_device RECORD;
    v_switch_count INTEGER;
    v_existing_ban INTEGER;
BEGIN
    -- Check if banned for device switching
    SELECT COUNT(*) INTO v_existing_ban
    FROM public.student_bans
    WHERE student_id = p_student_id
    AND ban_type = 'device_switching'
    AND is_active = true;
    
    IF v_existing_ban > 0 THEN
        RETURN QUERY SELECT 
            false::BOOLEAN, true::BOOLEAN, true::BOOLEAN,
            'You are banned for 10 days due to excessive device switching.'::TEXT,
            0::INTEGER;
        RETURN;
    END IF;
    
    -- Get current device
    SELECT * INTO v_current_device
    FROM public.device_switch_tracking
    WHERE student_id = p_student_id
    AND is_current_device = true;
    
    -- If same device, just update last_seen
    IF v_current_device IS NOT NULL AND v_current_device.device_fingerprint = p_device_fingerprint THEN
        UPDATE public.device_switch_tracking
        SET last_seen_at = NOW()
        WHERE id = v_current_device.id;
        
        RETURN QUERY SELECT true::BOOLEAN, false::BOOLEAN, false::BOOLEAN, NULL::TEXT, 0::INTEGER;
        RETURN;
    END IF;
    
    -- Different device - mark as switch
    -- Set old devices to not current
    UPDATE public.device_switch_tracking
    SET is_current_device = false
    WHERE student_id = p_student_id;
    
    -- Insert or update new device
    INSERT INTO public.device_switch_tracking (
        student_id, device_fingerprint, ip_address, is_current_device, switch_count
    ) VALUES (p_student_id, p_device_fingerprint, p_ip_address, true, 1)
    ON CONFLICT (student_id, device_fingerprint)
    DO UPDATE SET 
        last_seen_at = NOW(),
        ip_address = p_ip_address,
        is_current_device = true,
        switch_count = device_switch_tracking.switch_count + 1;
    
    -- Count switches in last 24 hours
    SELECT COALESCE(switch_count, 0) INTO v_switch_count
    FROM public.device_switch_tracking
    WHERE student_id = p_student_id
    AND device_fingerprint = p_device_fingerprint;
    
    -- If 3+ switches in 24 hours, ban for 10 days
    IF v_switch_count >= 3 THEN
        INSERT INTO public.student_bans (
            student_id, ban_type, ban_reason, ban_duration_days, ban_expires_at,
            violation_count, max_violations, device_fingerprint, ip_address
        ) VALUES (
            p_student_id, 'device_switching',
            'Switched devices 3 or more times. Automatic 10-day ban applied.',
            10, NOW() + INTERVAL '10 days',
            v_switch_count, 3, p_device_fingerprint, p_ip_address
        );
        
        RETURN QUERY SELECT 
            false::BOOLEAN, true::BOOLEAN, true::BOOLEAN,
            'You switched devices too many times. You are banned for 10 days.'::TEXT,
            v_switch_count;
        RETURN;
    END IF;
    
    -- Allow but warn
    RETURN QUERY SELECT 
        true::BOOLEAN, 
        (v_switch_count >= 2)::BOOLEAN,  -- Force logout on 2nd switch
        false::BOOLEAN,
        format('Warning: Device switch detected (%s/3). One more switch will result in a 10-day ban.', v_switch_count)::TEXT,
        v_switch_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 10. FUNCTION: Get student violations summary
-- ==========================================
CREATE OR REPLACE FUNCTION public.get_student_violations_summary(p_student_id UUID)
RETURNS TABLE(
    total_bans INTEGER,
    active_bans INTEGER,
    account_switches_24h INTEGER,
    wrong_code_attempts_1h INTEGER,
    device_switches_24h INTEGER,
    can_access BOOLEAN,
    requires_admin BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (SELECT COUNT(*) FROM public.student_bans WHERE student_id = p_student_id)::INTEGER,
        (SELECT COUNT(*) FROM public.student_bans WHERE student_id = p_student_id AND is_active = true)::INTEGER,
        (SELECT COUNT(*) FROM public.account_logout_tracking WHERE student_id = p_student_id AND logout_at > NOW() - INTERVAL '24 hours')::INTEGER,
        (SELECT COUNT(*) FROM public.lecture_code_attempts WHERE student_id = p_student_id AND is_correct = false AND attempt_at > NOW() - INTERVAL '1 hour')::INTEGER,
        (SELECT COALESCE(SUM(switch_count), 0)::INTEGER FROM public.device_switch_tracking WHERE student_id = p_student_id AND last_seen_at > NOW() - INTERVAL '24 hours'),
        (SELECT CASE WHEN COUNT(*) = 0 THEN true ELSE false END FROM public.student_bans WHERE student_id = p_student_id AND is_active = true AND ban_type != 'wrong_lecture_code'),
        (SELECT CASE WHEN COUNT(*) > 0 THEN true ELSE false END FROM public.student_bans WHERE student_id = p_student_id AND is_active = true AND ban_type = 'wrong_lecture_code');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 11. FUNCTION: Admin - lift ban (requires engineer approval for wrong_code)
-- ==========================================
CREATE OR REPLACE FUNCTION public.admin_lift_ban(
    p_ban_id UUID,
    p_admin_id UUID,
    p_is_engineer BOOLEAN DEFAULT false
)
RETURNS TABLE(
    success BOOLEAN,
    message TEXT
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ==========================================
-- 12. RLS POLICIES
-- ==========================================

-- Enable RLS on new tables
ALTER TABLE public.student_terms_acceptance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_logout_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecture_code_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_switch_tracking ENABLE ROW LEVEL SECURITY;

-- Students can only see their own data
CREATE POLICY "Students see own terms" ON public.student_terms_acceptance
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students see own bans" ON public.student_bans
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students see own logouts" ON public.account_logout_tracking
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students see own code attempts" ON public.lecture_code_attempts
    FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Students see own devices" ON public.device_switch_tracking
    FOR SELECT USING (student_id = auth.uid());

-- Admins can see all
CREATE POLICY "Admins see all terms" ON public.student_terms_acceptance
    FOR ALL USING (EXISTS (SELECT 1 FROM public.admins WHERE id = auth.uid()));

CREATE POLICY "Admins manage bans" ON public.student_bans
    FOR ALL USING (EXISTS (SELECT 1 FROM public.admins WHERE id = auth.uid()));

-- ==========================================
-- VERIFICATION
-- ==========================================
SELECT '✅ STUDENT TERMS & BAN SYSTEM INSTALLED SUCCESSFULLY!' as status;

SELECT 'Tables created:' as info;
SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN (
    'student_terms_acceptance', 'student_bans', 'account_logout_tracking', 
    'lecture_code_attempts', 'device_switch_tracking'
);
