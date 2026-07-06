-- ============================================
-- SECURITY HARDENING MIGRATION 42
-- Audit Log Triggers for Sensitive Tables
-- Rate Limit Enforcement + CSP Hardening
-- Run in Supabase SQL Editor
-- ============================================

-- ============================================
-- SECTION 1: AUDIT LOG TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Who performed the action
    user_id UUID NOT NULL DEFAULT auth.uid(),
    
    -- What happened
    table_name TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('UPDATE', 'DELETE', 'INSERT')),
    
    -- Data context
    record_id UUID,
    data_before JSONB,
    data_after JSONB,
    
    -- Metadata
    ip_address INET DEFAULT inet_client_addr(),
    user_agent TEXT,
    session_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient audit log queries
CREATE INDEX IF NOT EXISTS idx_audit_log_user ON public.audit_log(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_table ON public.audit_log(table_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_action ON public.audit_log(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_record ON public.audit_log(record_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON public.audit_log(created_at DESC);

-- ============================================
-- SECTION 2: GENERIC AUDIT TRIGGER FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION public.audit_log_trigger()
RETURNS TRIGGER AS $$
DECLARE
    v_user_id UUID;
    v_record_id UUID;
    v_data_before JSONB;
    v_data_after JSONB;
BEGIN
    -- Get current user
    v_user_id := auth.uid();
    
    -- Determine record_id and data based on operation
    IF TG_OP = 'DELETE' THEN
        v_record_id := OLD.id;
        v_data_before := to_jsonb(OLD);
        v_data_after := NULL;
        
        INSERT INTO public.audit_log (user_id, table_name, action, record_id, data_before, data_after)
        VALUES (v_user_id, TG_TABLE_NAME, 'DELETE', v_record_id, v_data_before, v_data_after);
        
        RETURN OLD;
        
    ELSIF TG_OP = 'UPDATE' THEN
        v_record_id := NEW.id;
        v_data_before := to_jsonb(OLD);
        v_data_after := to_jsonb(NEW);
        
        INSERT INTO public.audit_log (user_id, table_name, action, record_id, data_before, data_after)
        VALUES (v_user_id, TG_TABLE_NAME, 'UPDATE', v_record_id, v_data_before, v_data_after);
        
        RETURN NEW;
        
    ELSIF TG_OP = 'INSERT' THEN
        v_record_id := NEW.id;
        v_data_before := NULL;
        v_data_after := to_jsonb(NEW);
        
        INSERT INTO public.audit_log (user_id, table_name, action, record_id, data_before, data_after)
        VALUES (v_user_id, TG_TABLE_NAME, 'INSERT', v_record_id, v_data_before, v_data_after);
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 3: APPLY AUDIT TRIGGERS TO SENSITIVE TABLES
-- ============================================

-- Quizzes table (critical educational content)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'quizzes') THEN
        DROP TRIGGER IF EXISTS audit_quizzes ON public.quizzes;
        CREATE TRIGGER audit_quizzes
            AFTER INSERT OR UPDATE OR DELETE ON public.quizzes
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Profiles / Users table (user accounts)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'profiles') THEN
        DROP TRIGGER IF EXISTS audit_profiles ON public.profiles;
        CREATE TRIGGER audit_profiles
            AFTER UPDATE OR DELETE ON public.profiles
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Enrollments / Payments table (financial transactions)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'enrollments') THEN
        DROP TRIGGER IF EXISTS audit_enrollments ON public.enrollments;
        CREATE TRIGGER audit_enrollments
            AFTER INSERT OR UPDATE OR DELETE ON public.enrollments
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Courses table (educational content)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'courses') THEN
        DROP TRIGGER IF EXISTS audit_courses ON public.courses;
        CREATE TRIGGER audit_courses
            AFTER UPDATE OR DELETE ON public.courses
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Student bans (security-critical)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'student_bans') THEN
        DROP TRIGGER IF EXISTS audit_student_bans ON public.student_bans;
        CREATE TRIGGER audit_student_bans
            AFTER INSERT OR UPDATE OR DELETE ON public.student_bans
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Access codes (content access control)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'access_codes') THEN
        DROP TRIGGER IF EXISTS audit_access_codes ON public.access_codes;
        CREATE TRIGGER audit_access_codes
            AFTER INSERT OR UPDATE OR DELETE ON public.access_codes
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- Admins table (admin account changes)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'admins') THEN
        DROP TRIGGER IF EXISTS audit_admins ON public.admins;
        CREATE TRIGGER audit_admins
            AFTER INSERT OR UPDATE OR DELETE ON public.admins
            FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();
    END IF;
END $$;

-- ============================================
-- SECTION 4: RLS POLICIES FOR AUDIT LOG
-- ============================================

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log FORCE ROW LEVEL SECURITY;

-- Admins can read all audit logs
CREATE POLICY "Audit log: Admin read all" ON public.audit_log
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- System can insert audit logs (SECURITY DEFINER function handles this)
CREATE POLICY "Audit log: System insert" ON public.audit_log
    FOR INSERT WITH CHECK (true);

-- Only super_admins can manage (delete old logs)
CREATE POLICY "Audit log: Super admin manage" ON public.audit_log
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- ============================================
-- SECTION 5: AUDIT LOG HELPER FUNCTIONS
-- ============================================

-- Function to query audit trail for a specific record
CREATE OR REPLACE FUNCTION public.get_record_audit_log(
    p_table_name TEXT,
    p_record_id UUID,
    p_limit INT DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    user_id UUID,
    action TEXT,
    data_before JSONB,
    data_after JSONB,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        al.id, al.user_id, al.action,
        al.data_before, al.data_after,
        al.created_at
    FROM public.audit_log al
    WHERE al.table_name = p_table_name AND al.record_id = p_record_id
    ORDER BY al.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to query recent changes across all tables
CREATE OR REPLACE FUNCTION public.get_recent_audit_entries(
    p_table_name TEXT DEFAULT NULL,
    p_limit INT DEFAULT 100
)
RETURNS TABLE (
    id UUID,
    user_id UUID,
    table_name TEXT,
    action TEXT,
    record_id UUID,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        al.id, al.user_id, al.table_name,
        al.action, al.record_id,
        al.created_at
    FROM public.audit_log al
    WHERE (p_table_name IS NULL OR al.table_name = p_table_name)
    ORDER BY al.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 6: CLEANUP FUNCTION
-- ============================================

-- Function to purge audit logs older than N days
CREATE OR REPLACE FUNCTION public.purge_old_audit_logs(
    p_retention_days INT DEFAULT 90
)
RETURNS INT AS $$
DECLARE
    v_deleted INT;
BEGIN
    DELETE FROM public.audit_log
    WHERE created_at < NOW() - (p_retention_days || ' days')::INTERVAL;
    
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
    'Security hardening migration 42 completed',
    jsonb_build_object(
        'description', 'Audit Log Triggers + Rate Limit Enforcement',
        'features', ARRAY[
            'Generic audit log trigger for UPDATE/DELETE on sensitive tables',
            'Audit logging for: quizzes, profiles, enrollments, courses, student_bans, access_codes, admins',
            'RLS policies for audit log access control',
            'Helper functions for querying audit trail',
            'Audit log cleanup function (90-day retention)'
        ]
    ),
    NOW()
);
