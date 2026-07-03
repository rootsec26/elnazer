-- ==========================================
-- Content Protection System - Device & Session Management
-- ==========================================

-- 1. Table to track active user sessions
CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    device_fingerprint TEXT NOT NULL,
    device_info JSONB DEFAULT '{}',
    ip_address INET,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    logout_reason TEXT,
    UNIQUE(user_id, device_fingerprint)
);

-- 2. Index for faster queries
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON public.user_sessions(user_id, is_active) WHERE is_active = TRUE;

-- 3. Enable RLS
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
CREATE POLICY "Users can view own sessions"
    ON public.user_sessions FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Users can insert own sessions"
    ON public.user_sessions FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own sessions"
    ON public.user_sessions FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid());

-- 5. Function to check and enforce single device policy
CREATE OR REPLACE FUNCTION public.enforce_single_device_login(
    p_user_id UUID,
    p_session_id TEXT,
    p_device_fingerprint TEXT,
    p_device_info JSONB DEFAULT '{}'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing_session RECORD;
    v_result JSONB;
    v_is_admin BOOLEAN;
    v_count INTEGER;
BEGIN
    -- Check if user is an admin - admins AND super_admins are excluded from device restrictions
    SELECT EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = p_user_id 
        AND (role IN ('admin', 'super_admin') OR user_type IN ('admin', 'super_admin'))
        UNION
        SELECT 1 FROM public.admins 
        WHERE user_id = p_user_id
    ) INTO v_is_admin;
    
    -- If admin, just record session without kicking other devices
    IF v_is_admin THEN
        INSERT INTO public.user_sessions (
            user_id, session_id, device_fingerprint, device_info, is_active, created_at
        ) VALUES (
            p_user_id, p_session_id, p_device_fingerprint, p_device_info, TRUE, NOW()
        )
        ON CONFLICT (user_id, device_fingerprint) DO UPDATE SET
            session_id = p_session_id,
            is_active = TRUE,
            device_info = p_device_info,
            last_active_at = NOW(),
            logout_reason = NULL;
            
        RETURN jsonb_build_object(
            'success', true,
            'session_id', p_session_id,
            'is_admin', true,
            'message', 'Admin session created - device restrictions not applied'
        );
    END IF;

    -- Deactivate all existing active sessions for this user (non-admin only)
    FOR v_existing_session IN 
        SELECT id, session_id, device_fingerprint 
        FROM public.user_sessions 
        WHERE user_id = p_user_id 
        AND is_active = TRUE
        AND device_fingerprint != p_device_fingerprint
    LOOP
        -- Mark as logged out
        UPDATE public.user_sessions 
        SET is_active = FALSE, 
            logout_reason = 'Another device login detected',
            last_active_at = NOW()
        WHERE id = v_existing_session.id;
    END LOOP;

    -- Insert or update current session
    INSERT INTO public.user_sessions (
        user_id, session_id, device_fingerprint, device_info, is_active, created_at
    ) VALUES (
        p_user_id, p_session_id, p_device_fingerprint, p_device_info, TRUE, NOW()
    )
    ON CONFLICT (user_id, device_fingerprint) DO UPDATE SET
        session_id = p_session_id,
        is_active = TRUE,
        device_info = p_device_info,
        last_active_at = NOW(),
        logout_reason = NULL;

    -- Check if there was a previous session on different device
    SELECT COUNT(*) INTO v_count
    FROM public.user_sessions 
    WHERE user_id = p_user_id 
    AND is_active = TRUE
    AND created_at < NOW() - INTERVAL '1 second';

    RETURN jsonb_build_object(
        'success', true,
        'session_id', p_session_id,
        'previous_sessions_terminated', v_count > 0,
        'message', CASE WHEN v_count > 0 THEN 'Previous device logged out' ELSE 'New session created' END
    );
END;
$$;

-- 6. Function to check session validity
CREATE OR REPLACE FUNCTION public.check_session_valid(
    p_user_id UUID,
    p_session_id TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_is_admin BOOLEAN;
BEGIN
    -- Check if user is an admin - admins AND super_admins are always valid
    SELECT EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = p_user_id 
        AND (role IN ('admin', 'super_admin') OR user_type IN ('admin', 'super_admin'))
        UNION
        SELECT 1 FROM public.admins 
        WHERE user_id = p_user_id
    ) INTO v_is_admin;
    
    -- Admins are always valid, bypass session check
    IF v_is_admin THEN
        RETURN TRUE;
    END IF;
    
    -- Non-admins must have active session
    RETURN EXISTS (
        SELECT 1 FROM public.user_sessions 
        WHERE user_id = p_user_id 
        AND session_id = p_session_id 
        AND is_active = TRUE
    );
END;
$$;

-- 7. Function to logout device
CREATE OR REPLACE FUNCTION public.logout_device(
    p_user_id UUID,
    p_session_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE public.user_sessions 
    SET is_active = FALSE, 
        logout_reason = 'User logout',
        last_active_at = NOW()
    WHERE user_id = p_user_id 
    AND session_id = p_session_id;

    RETURN jsonb_build_object('success', true, 'message', 'Logged out successfully');
END;
$$;

-- 8. Grant permissions
GRANT ALL ON public.user_sessions TO authenticated;
GRANT EXECUTE ON FUNCTION public.enforce_single_device_login TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_session_valid TO authenticated;
GRANT EXECUTE ON FUNCTION public.logout_device TO authenticated;

-- ==========================================
-- COMPLETION
-- ==========================================
SELECT 'Content Protection tables and functions created!' as status;
