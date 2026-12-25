-- ============================================
-- ADMIN SECURITY MIGRATION 41
-- Critical Action Verification + Audit Trail + Idle Timeout
-- Run in Supabase SQL Editor
-- ============================================

-- ============================================
-- SECTION 1: AUDIT TRAIL TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.admin_audit_trail (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Admin info
    admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    admin_email TEXT,
    
    -- Action details
    action_type TEXT NOT NULL, -- 'ban_user', 'delete_quiz', 'modify_payment', etc.
    action_description TEXT NOT NULL, -- Human-readable description
    target_type TEXT NOT NULL, -- 'user', 'quiz', 'course', 'payment', etc.
    target_id UUID,
    target_identifier TEXT, -- e.g., quiz title, user email
    
    -- State change (before/after)
    previous_state JSONB, -- What it was before
    new_state JSONB, -- What it became
    changes_summary TEXT, -- Human-readable: "Status changed from 'active' to 'banned'"
    
    -- Context
    ip_address INET,
    user_agent TEXT,
    session_id TEXT,
    
    -- Confirmation
    confirmation_text TEXT, -- What admin typed to confirm (e.g., "CONFIRM DELETE")
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for audit trail
CREATE INDEX IF NOT EXISTS idx_admin_audit_trail_admin ON public.admin_audit_trail(admin_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_trail_action ON public.admin_audit_trail(action_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_trail_target ON public.admin_audit_trail(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_trail_created ON public.admin_audit_trail(created_at DESC);

-- ============================================
-- SECTION 2: AUDIT LOGGING FUNCTIONS
-- ============================================

-- Function to log admin action
CREATE OR REPLACE FUNCTION public.log_admin_action(
    p_admin_id UUID,
    p_admin_email TEXT,
    p_action_type TEXT,
    p_action_description TEXT,
    p_target_type TEXT,
    p_target_id UUID DEFAULT NULL,
    p_target_identifier TEXT DEFAULT NULL,
    p_previous_state JSONB DEFAULT NULL,
    p_new_state JSONB DEFAULT NULL,
    p_changes_summary TEXT DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_session_id TEXT DEFAULT NULL,
    p_confirmation_text TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_log_id UUID;
BEGIN
    INSERT INTO public.admin_audit_trail (
        admin_id, admin_email, action_type, action_description,
        target_type, target_id, target_identifier,
        previous_state, new_state, changes_summary,
        ip_address, user_agent, session_id, confirmation_text
    ) VALUES (
        p_admin_id, p_admin_email, p_action_type, p_action_description,
        p_target_type, p_target_id, p_target_identifier,
        p_previous_state, p_new_state, p_changes_summary,
        p_ip_address, p_user_agent, p_session_id, p_confirmation_text
    )
    RETURNING id INTO v_log_id;
    
    -- Also insert into security_events for cross-reference
    INSERT INTO public.security_events (
        event_type, user_id, ip_address, details, created_at
    ) VALUES (
        'admin_action_' || p_action_type,
        p_admin_id,
        p_ip_address,
        jsonb_build_object(
            'audit_log_id', v_log_id,
            'action_type', p_action_type,
            'target_type', p_target_type,
            'target_id', p_target_id,
            'confirmation_text', p_confirmation_text
        ),
        NOW()
    );
    
    RETURN v_log_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to get audit trail for a specific target
CREATE OR REPLACE FUNCTION public.get_target_audit_trail(
    p_target_type TEXT,
    p_target_id UUID,
    p_limit INT DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    admin_email TEXT,
    action_type TEXT,
    action_description TEXT,
    changes_summary TEXT,
    confirmation_text TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        t.id, t.admin_email, t.action_type, t.action_description,
        t.changes_summary, t.confirmation_text, t.ip_address, t.created_at
    FROM public.admin_audit_trail t
    WHERE t.target_type = p_target_type AND t.target_id = p_target_id
    ORDER BY t.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to get recent admin actions
CREATE OR REPLACE FUNCTION public.get_recent_admin_actions(
    p_admin_id UUID DEFAULT NULL,
    p_limit INT DEFAULT 100
)
RETURNS TABLE (
    id UUID,
    admin_email TEXT,
    action_type TEXT,
    action_description TEXT,
    target_type TEXT,
    target_identifier TEXT,
    changes_summary TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        t.id, t.admin_email, t.action_type, t.action_description,
        t.target_type, t.target_identifier, t.changes_summary,
        t.ip_address, t.created_at
    FROM public.admin_audit_trail t
    WHERE (p_admin_id IS NULL OR t.admin_id = p_admin_id)
    ORDER BY t.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 3: CRITICAL ACTION DEFINITIONS
-- ============================================

-- Table to define critical actions and their confirmation requirements
CREATE TABLE IF NOT EXISTS public.critical_action_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action_type TEXT NOT NULL UNIQUE,
    action_label TEXT NOT NULL, -- e.g., "Delete User"
    confirmation_template TEXT NOT NULL, -- e.g., "CONFIRM DELETE USER"
    description TEXT,
    risk_level TEXT DEFAULT 'high' CHECK (risk_level IN ('medium', 'high', 'critical')),
    is_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed critical action definitions
INSERT INTO public.critical_action_definitions (action_type, action_label, confirmation_template, description, risk_level) VALUES
    ('ban_user', 'Ban User', 'CONFIRM BAN USER', 'Permanently ban a user from the platform', 'critical'),
    ('unban_user', 'Unban User', 'CONFIRM UNBAN USER', 'Restore access for a banned user', 'high'),
    ('delete_quiz', 'Delete Quiz', 'CONFIRM DELETE QUIZ', 'Permanently delete a quiz and all its data', 'critical'),
    ('delete_course', 'Delete Course', 'CONFIRM DELETE COURSE', 'Permanently delete a course and all content', 'critical'),
    ('delete_user', 'Delete User', 'CONFIRM DELETE USER', 'Permanently delete a user account', 'critical'),
    ('modify_payment', 'Modify Payment', 'CONFIRM MODIFY PAYMENT', 'Change payment status or amount', 'critical'),
    ('publish_results', 'Publish Results', 'CONFIRM PUBLISH RESULTS', 'Make quiz results visible to students', 'high'),
    ('change_visibility', 'Change Quiz Visibility', 'CONFIRM CHANGE VISIBILITY', 'Modify quiz visibility settings', 'high'),
    ('delete_content', 'Delete Content', 'CONFIRM DELETE CONTENT', 'Remove educational content', 'high'),
    ('modify_settings', 'Modify Platform Settings', 'CONFIRM MODIFY SETTINGS', 'Change platform configuration', 'critical')
ON CONFLICT (action_type) DO NOTHING;

-- ============================================
-- SECTION 4: SESSION MONITORING (IDLE TIMEOUT)
-- ============================================

-- Admin sessions table
CREATE TABLE IF NOT EXISTS public.admin_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    last_active_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin ON public.admin_sessions(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_token ON public.admin_sessions(session_token);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_active ON public.admin_sessions(is_active, expires_at);

-- Function to create admin session
CREATE OR REPLACE FUNCTION public.create_admin_session(
    p_admin_id UUID,
    p_session_token TEXT,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_timeout_minutes INT DEFAULT 15
)
RETURNS UUID AS $$
DECLARE
    v_session_id UUID;
BEGIN
    -- Deactivate old sessions for this admin
    UPDATE public.admin_sessions
    SET is_active = false
    WHERE admin_id = p_admin_id AND is_active = true;
    
    -- Create new session
    INSERT INTO public.admin_sessions (
        admin_id, session_token, ip_address, user_agent,
        last_active_at, expires_at
    ) VALUES (
        p_admin_id, p_session_token, p_ip_address, p_user_agent,
        NOW(), NOW() + (p_timeout_minutes || ' minutes')::INTERVAL
    )
    RETURNING id INTO v_session_id;
    
    RETURN v_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to update session activity (heartbeat)
CREATE OR REPLACE FUNCTION public.update_admin_session_activity(
    p_session_token TEXT,
    p_timeout_minutes INT DEFAULT 15
)
RETURNS JSONB AS $$
DECLARE
    v_session RECORD;
BEGIN
    SELECT * INTO v_session
    FROM public.admin_sessions
    WHERE session_token = p_session_token AND is_active = true;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', false,
            'reason', 'session_not_found'
        );
    END IF;
    
    -- Check if session expired
    IF v_session.expires_at < NOW() THEN
        UPDATE public.admin_sessions
        SET is_active = false
        WHERE id = v_session.id;
        
        RETURN jsonb_build_object(
            'valid', false,
            'reason', 'session_expired'
        );
    END IF;
    
    -- Update last active and extend expiry
    UPDATE public.admin_sessions
    SET last_active_at = NOW(),
        expires_at = NOW() + (p_timeout_minutes || ' minutes')::INTERVAL
    WHERE id = v_session.id;
    
    RETURN jsonb_build_object(
        'valid', true,
        'session_id', v_session.id,
        'expires_at', NOW() + (p_timeout_minutes || ' minutes')::INTERVAL
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to check and enforce idle timeout
CREATE OR REPLACE FUNCTION public.check_admin_session_timeout(
    p_session_token TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_session RECORD;
    v_idle_seconds BIGINT;
    v_timeout_seconds BIGINT := 900; -- 15 minutes
BEGIN
    SELECT * INTO v_session
    FROM public.admin_sessions
    WHERE session_token = p_session_token AND is_active = true;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'expired', true,
            'reason', 'session_not_found'
        );
    END IF;
    
    -- Calculate idle time
    v_idle_seconds := EXTRACT(EPOCH FROM (NOW() - v_session.last_active_at))::BIGINT;
    
    IF v_idle_seconds > v_timeout_seconds THEN
        -- Session timed out
        UPDATE public.admin_sessions
        SET is_active = false
        WHERE id = v_session.id;
        
        -- Log the timeout
        INSERT INTO public.security_events (
            event_type, user_id, ip_address, details, created_at
        ) VALUES (
            'admin_session_timeout',
            v_session.admin_id,
            v_session.ip_address,
            jsonb_build_object(
                'session_id', v_session.id,
                'idle_seconds', v_idle_seconds,
                'timeout_seconds', v_timeout_seconds
            ),
            NOW()
        );
        
        RETURN jsonb_build_object(
            'expired', true,
            'reason', 'idle_timeout',
            'idle_seconds', v_idle_seconds,
            'message', 'Session expired due to inactivity. Please re-authenticate.'
        );
    END IF;
    
    RETURN jsonb_build_object(
        'expired', false,
        'idle_seconds', v_idle_seconds,
        'remaining_seconds', v_timeout_seconds - v_idle_seconds
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to invalidate admin session
CREATE OR REPLACE FUNCTION public.invalidate_admin_session(
    p_session_token TEXT
)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE public.admin_sessions
    SET is_active = false
    WHERE session_token = p_session_token;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 5: CRITICAL ACTION VERIFICATION
-- ============================================

-- Function to verify critical action confirmation
CREATE OR REPLACE FUNCTION public.verify_critical_action_confirmation(
    p_action_type TEXT,
    p_confirmation_text TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_definition RECORD;
BEGIN
    SELECT * INTO v_definition
    FROM public.critical_action_definitions
    WHERE action_type = p_action_type AND is_enabled = true;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', false,
            'reason', 'action_not_defined',
            'message', 'Unknown critical action type'
        );
    END IF;
    
    -- Check if confirmation text matches (case-insensitive, trimmed)
    IF UPPER(TRIM(p_confirmation_text)) != UPPER(v_definition.confirmation_template) THEN
        RETURN jsonb_build_object(
            'valid', false,
            'reason', 'confirmation_mismatch',
            'expected', v_definition.confirmation_template,
            'message', 'Confirmation text does not match. Please type: ' || v_definition.confirmation_template
        );
    END IF;
    
    RETURN jsonb_build_object(
        'valid', true,
        'action_type', v_definition.action_type,
        'action_label', v_definition.action_label,
        'risk_level', v_definition.risk_level
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 6: RLS POLICIES
-- ============================================

-- Admin Audit Trail
ALTER TABLE public.admin_audit_trail ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_trail FORCE ROW LEVEL SECURITY;

CREATE POLICY "Admin audit trail: Admin read all" ON public.admin_audit_trail
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Admin audit trail: System insert" ON public.admin_audit_trail
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Admin audit trail: Super admin manage" ON public.admin_audit_trail
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Critical Action Definitions
ALTER TABLE public.critical_action_definitions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Critical actions: Admin read" ON public.critical_action_definitions
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Critical actions: Super admin manage" ON public.critical_action_definitions
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Admin Sessions
ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions FORCE ROW LEVEL SECURITY;

CREATE POLICY "Admin sessions: Admin read own" ON public.admin_sessions
    FOR SELECT USING (auth.uid() = admin_id);

CREATE POLICY "Admin sessions: System manage" ON public.admin_sessions
    FOR ALL USING (true);

-- ============================================
-- SECTION 7: CLEANUP FUNCTION
-- ============================================

-- Function to cleanup expired sessions
CREATE OR REPLACE FUNCTION public.cleanup_expired_admin_sessions()
RETURNS INT AS $$
DECLARE
    v_deleted INT;
BEGIN
    DELETE FROM public.admin_sessions
    WHERE expires_at < NOW() - INTERVAL '1 hour'
    OR is_active = false;
    
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

INSERT INTO public.system_logs (level, message, metadata, created_at)
VALUES (
    'info',
    'Admin security migration 41 completed',
    jsonb_build_object(
        'description', 'Critical Action Verification + Audit Trail + Idle Timeout',
        'features', ARRAY[
            'Admin audit trail with full state tracking',
            'Critical action confirmation definitions',
            'Admin session monitoring with 15-minute idle timeout',
            'Session cleanup and security event logging'
        ]
    ),
    NOW()
);
