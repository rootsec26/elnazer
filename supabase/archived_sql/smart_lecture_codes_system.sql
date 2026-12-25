-- ============================================================
-- 🔐 SMART LECTURE CODES SYSTEM
-- Anti-Sharing Penalty System with 21-Day Ban
-- ============================================================

-- ============================================================
-- PART 1: Database Schema
-- ============================================================

-- 1.1 Add banned_until to profiles table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'banned_until'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN banned_until TIMESTAMPTZ;
    END IF;
END $$;

-- 1.2 Add ban_reason to profiles table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'ban_reason'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN ban_reason TEXT;
    END IF;
END $$;

-- 1.3 Create lecture_codes table
CREATE TABLE IF NOT EXISTS public.lecture_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    unique_code TEXT NOT NULL UNIQUE,
    is_used BOOLEAN DEFAULT false,
    used_at TIMESTAMPTZ,
    ip_address TEXT,
    device_fingerprint TEXT,
    violation_detected BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    created_by UUID,
    UNIQUE(lecture_id, student_id)
);

-- 1.4 Create lecture_violations table (for tracking)
CREATE TABLE IF NOT EXISTS public.lecture_violations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID NOT NULL,
    offender_student_id UUID NOT NULL REFERENCES auth.users(id),
    victim_student_id UUID NOT NULL REFERENCES auth.users(id),
    attempted_code TEXT NOT NULL,
    ip_address TEXT,
    device_fingerprint TEXT,
    ban_applied BOOLEAN DEFAULT true,
    ban_duration_days INTEGER DEFAULT 21,
    banned_until TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 1.5 Create lecture_access_logs table
CREATE TABLE IF NOT EXISTS public.lecture_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lecture_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES auth.users(id),
    access_type TEXT NOT NULL CHECK (access_type IN ('code', 'direct', 'violation')),
    code_used TEXT,
    ip_address TEXT,
    device_fingerprint TEXT,
    user_agent TEXT,
    accessed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PART 2: RLS Policies
-- ============================================================

-- Enable RLS on all new tables
ALTER TABLE public.lecture_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecture_codes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lecture_violations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecture_violations FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lecture_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lecture_access_logs FORCE ROW LEVEL SECURITY;

-- Policies for lecture_codes
DROP POLICY IF EXISTS "admin_manage_lecture_codes" ON public.lecture_codes;
CREATE POLICY "admin_manage_lecture_codes" ON public.lecture_codes
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "student_view_own_code" ON public.lecture_codes;
CREATE POLICY "student_view_own_code" ON public.lecture_codes
    FOR SELECT TO authenticated 
    USING (student_id = auth.uid());

-- Policies for lecture_violations (admin only)
DROP POLICY IF EXISTS "admin_view_violations" ON public.lecture_violations;
CREATE POLICY "admin_view_violations" ON public.lecture_violations
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

-- Policies for lecture_access_logs
DROP POLICY IF EXISTS "admin_view_access_logs" ON public.lecture_access_logs;
CREATE POLICY "admin_view_access_logs" ON public.lecture_access_logs
    FOR ALL TO authenticated 
    USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "student_view_own_access" ON public.lecture_access_logs;
CREATE POLICY "student_view_own_access" ON public.lecture_access_logs
    FOR SELECT TO authenticated 
    USING (student_id = auth.uid());

-- ============================================================
-- PART 3: Helper Functions
-- ============================================================

-- 3.1 Generate random 8-character code
CREATE OR REPLACE FUNCTION public.generate_unique_code()
RETURNS TEXT AS $$
DECLARE
    v_code TEXT;
    v_exists BOOLEAN;
BEGIN
    LOOP
        -- Generate 8-character code (uppercase letters + numbers)
        v_code := upper(substring(md5(random()::text), 1, 8));
        
        -- Check if code exists
        SELECT EXISTS (
            SELECT 1 FROM public.lecture_codes WHERE unique_code = v_code
        ) INTO v_exists;
        
        EXIT WHEN NOT v_exists;
    END LOOP;
    
    RETURN v_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.2 Check if student is banned
CREATE OR REPLACE FUNCTION public.is_student_banned(p_student_id UUID)
RETURNS TABLE(is_banned BOOLEAN, ban_reason TEXT, banned_until TIMESTAMPTZ, days_remaining INTEGER) AS $$
DECLARE
    v_banned_until TIMESTAMPTZ;
    v_ban_reason TEXT;
BEGIN
    SELECT p.banned_until, p.ban_reason 
    INTO v_banned_until, v_ban_reason
    FROM public.profiles p
    WHERE p.id = p_student_id;
    
    IF v_banned_until IS NOT NULL AND v_banned_until > NOW() THEN
        RETURN QUERY SELECT 
            true,
            COALESCE(v_ban_reason, 'Account suspended'),
            v_banned_until,
            EXTRACT(DAY FROM v_banned_until - NOW())::INTEGER;
    ELSE
        RETURN QUERY SELECT false, NULL::TEXT, NULL::TIMESTAMPTZ, 0;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.3 Ban student for code sharing
CREATE OR REPLACE FUNCTION public.ban_student_for_sharing(
    p_student_id UUID,
    p_lecture_id UUID,
    p_attempted_code TEXT,
    p_victim_student_id UUID,
    p_ip_address TEXT DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_banned_until TIMESTAMPTZ;
BEGIN
    -- Calculate ban end date (21 days from now)
    v_banned_until := NOW() + INTERVAL '21 days';
    
    -- Update profile with ban
    UPDATE public.profiles
    SET banned_until = v_banned_until,
        ban_reason = 'Code sharing violation detected. Account suspended for 21 days.',
        updated_at = NOW()
    WHERE id = p_student_id;
    
    -- Record violation
    INSERT INTO public.lecture_violations (
        lecture_id, offender_student_id, victim_student_id, 
        attempted_code, ip_address, device_fingerprint, banned_until
    ) VALUES (
        p_lecture_id, p_student_id, p_victim_student_id,
        p_attempted_code, p_ip_address, p_device_fingerprint, v_banned_until
    );
    
    -- Log the violation attempt
    INSERT INTO public.lecture_access_logs (
        lecture_id, student_id, access_type, code_used, 
        ip_address, device_fingerprint
    ) VALUES (
        p_lecture_id, p_student_id, 'violation', p_attempted_code,
        p_ip_address, p_device_fingerprint
    );
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.4 Generate lecture codes for all students
CREATE OR REPLACE FUNCTION public.generate_lecture_codes(
    p_lecture_id UUID,
    p_created_by UUID
)
RETURNS TABLE(student_id UUID, student_name TEXT, unique_code TEXT) AS $$
BEGIN
    RETURN QUERY
    WITH students AS (
        SELECT 
            au.id AS sid,
            COALESCE(p.full_name, p.username, au.email) AS sname
        FROM auth.users au
        JOIN public.profiles p ON au.id = p.id
        WHERE p.user_type = 'student' OR p.user_type IS NULL
    ),
    inserted_codes AS (
        INSERT INTO public.lecture_codes (lecture_id, student_id, unique_code, created_by)
        SELECT 
            p_lecture_id,
            s.sid,
            public.generate_unique_code(),
            p_created_by
        FROM students s
        WHERE NOT EXISTS (
            SELECT 1 FROM public.lecture_codes lc 
            WHERE lc.lecture_id = p_lecture_id AND lc.student_id = s.sid
        )
        RETURNING lecture_codes.student_id, lecture_codes.unique_code
    )
    SELECT 
        s.sid,
        s.sname,
        ic.unique_code
    FROM students s
    JOIN inserted_codes ic ON s.sid = ic.student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.5 Validate lecture code
CREATE OR REPLACE FUNCTION public.validate_lecture_code(
    p_lecture_id UUID,
    p_student_id UUID,
    p_code TEXT,
    p_ip_address TEXT DEFAULT NULL,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS TABLE(
    status TEXT,
    message TEXT,
    is_banned BOOLEAN,
    ban_days_remaining INTEGER
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.6 Check lecture access for student
CREATE OR REPLACE FUNCTION public.check_lecture_access(p_lecture_id UUID, p_student_id UUID)
RETURNS TABLE(has_access BOOLEAN, requires_code BOOLEAN, code_used TEXT) AS $$
DECLARE
    v_code_record RECORD;
    v_ban_check RECORD;
BEGIN
    -- Check if student is banned
    SELECT * INTO v_ban_check FROM public.is_student_banned(p_student_id);
    
    IF v_ban_check.is_banned THEN
        RETURN QUERY SELECT false, false, NULL::TEXT;
        RETURN;
    END IF;
    
    -- Check if student has a code for this lecture
    SELECT * INTO v_code_record
    FROM public.lecture_codes
    WHERE lecture_id = p_lecture_id AND student_id = p_student_id;
    
    IF v_code_record IS NULL THEN
        -- No code generated yet - needs code
        RETURN QUERY SELECT false, true, NULL::TEXT;
    ELSIF v_code_record.is_used THEN
        -- Code already used - has access
        RETURN QUERY SELECT true, false, v_code_record.unique_code;
    ELSE
        -- Code exists but not used - needs to enter code
        RETURN QUERY SELECT false, true, NULL::TEXT;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.7 Get all lecture codes for admin
CREATE OR REPLACE FUNCTION public.get_lecture_codes_admin(p_lecture_id UUID)
RETURNS TABLE(
    student_id UUID,
    student_name TEXT,
    student_email TEXT,
    unique_code TEXT,
    is_used BOOLEAN,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        lc.student_id,
        COALESCE(p.full_name, p.username, 'Unknown')::TEXT,
        au.email::TEXT,
        lc.unique_code,
        lc.is_used,
        lc.used_at,
        lc.created_at
    FROM public.lecture_codes lc
    JOIN public.profiles p ON lc.student_id = p.id
    JOIN auth.users au ON lc.student_id = au.id
    WHERE lc.lecture_id = p_lecture_id
    ORDER BY lc.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3.8 Get violation statistics
CREATE OR REPLACE FUNCTION public.get_violation_statistics()
RETURNS TABLE(
    total_violations BIGINT,
    active_bans BIGINT,
    violations_today BIGINT,
    violations_this_week BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        (SELECT COUNT(*) FROM public.lecture_violations),
        (SELECT COUNT(*) FROM public.profiles WHERE banned_until > NOW()),
        (SELECT COUNT(*) FROM public.lecture_violations WHERE created_at > NOW() - INTERVAL '1 day'),
        (SELECT COUNT(*) FROM public.lecture_violations WHERE created_at > NOW() - INTERVAL '7 days');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- PART 4: Indexes for Performance
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_lecture_codes_lecture_id ON public.lecture_codes(lecture_id);
CREATE INDEX IF NOT EXISTS idx_lecture_codes_student_id ON public.lecture_codes(student_id);
CREATE INDEX IF NOT EXISTS idx_lecture_codes_unique_code ON public.lecture_codes(unique_code);
CREATE INDEX IF NOT EXISTS idx_lecture_codes_lecture_student ON public.lecture_codes(lecture_id, student_id);

CREATE INDEX IF NOT EXISTS idx_lecture_violations_offender ON public.lecture_violations(offender_student_id);
CREATE INDEX IF NOT EXISTS idx_lecture_violations_lecture ON public.lecture_violations(lecture_id);
CREATE INDEX IF NOT EXISTS idx_lecture_violations_created ON public.lecture_violations(created_at);

CREATE INDEX IF NOT EXISTS idx_lecture_access_logs_student ON public.lecture_access_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_lecture_access_logs_lecture ON public.lecture_access_logs(lecture_id);

CREATE INDEX IF NOT EXISTS idx_profiles_banned_until ON public.profiles(banned_until) WHERE banned_until IS NOT NULL;

-- ============================================================
-- PART 5: Verify Installation
-- ============================================================

SELECT '✅ SMART LECTURE CODES SYSTEM INSTALLED SUCCESSFULLY!' as status;

SELECT 
    'lecture_codes' as table_name,
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'lecture_codes') as exists
UNION ALL
SELECT 
    'lecture_violations',
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'lecture_violations')
UNION ALL
SELECT 
    'lecture_access_logs',
    EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'lecture_access_logs')
UNION ALL
SELECT 
    'banned_until column',
    EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'banned_until');

