-- ============================================================
-- SUPER ADMIN SETUP - Run this in Supabase SQL Editor
-- ============================================================

-- 1. Create super_admin_settings table for platform configuration
CREATE TABLE IF NOT EXISTS public.super_admin_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    setting_key TEXT NOT NULL UNIQUE,
    setting_value TEXT,
    setting_type TEXT NOT NULL DEFAULT 'string' CHECK (setting_type IN ('string', 'number', 'boolean', 'json')),
    description TEXT,
    is_public BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 2. Create super_admin_audit_log for tracking super admin actions
CREATE TABLE IF NOT EXISTS public.super_admin_audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    old_data JSONB,
    new_data JSONB,
    ip_address TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create platform_stats table for aggregated statistics
CREATE TABLE IF NOT EXISTS public.platform_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stat_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_users INTEGER DEFAULT 0,
    active_users INTEGER DEFAULT 0,
    new_users INTEGER DEFAULT 0,
    total_summaries INTEGER DEFAULT 0,
    total_quizzes INTEGER DEFAULT 0,
    total_courses INTEGER DEFAULT 0,
    quiz_attempts INTEGER DEFAULT 0,
    file_downloads INTEGER DEFAULT 0,
    video_views INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(stat_date)
);

-- 4. Create backup_configs table for backup settings
CREATE TABLE IF NOT EXISTS public.backup_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    backup_name TEXT NOT NULL,
    backup_type TEXT NOT NULL DEFAULT 'automatic' CHECK (backup_type IN ('automatic', 'manual')),
    tables_to_backup TEXT[] NOT NULL DEFAULT ARRAY['profiles', 'summaries', 'quizzes', 'courses'],
    frequency TEXT NOT NULL DEFAULT 'daily' CHECK (frequency IN ('hourly', 'daily', 'weekly', 'monthly')),
    retention_days INTEGER DEFAULT 30,
    last_backup_at TIMESTAMPTZ,
    next_backup_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Create system_maintenance table for maintenance windows
CREATE TABLE IF NOT EXISTS public.system_maintenance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_super_admin_settings_key ON public.super_admin_settings(setting_key);
CREATE INDEX IF NOT EXISTS idx_super_admin_audit_admin_id ON public.super_admin_audit_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_super_admin_audit_created_at ON public.super_admin_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_super_admin_audit_entity ON public.super_admin_audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_platform_stats_date ON public.platform_stats(stat_date);
CREATE INDEX IF NOT EXISTS idx_backup_configs_active ON public.backup_configs(is_active);
CREATE INDEX IF NOT EXISTS idx_system_maintenance_active ON public.system_maintenance(is_active);
CREATE INDEX IF NOT EXISTS idx_system_maintenance_time ON public.system_maintenance(start_time, end_time);

-- ============================================================
-- RLS POLICIES - Only super admins can access these tables
-- ============================================================

-- Enable RLS
ALTER TABLE public.super_admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.super_admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_maintenance ENABLE ROW LEVEL SECURITY;

-- Function to check if user is super admin
CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND role = 'super_admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- super_admin_settings policies
CREATE POLICY "Only super admins can manage settings" ON public.super_admin_settings
    FOR ALL USING (public.is_super_admin(auth.uid()));

-- super_admin_audit_log policies
CREATE POLICY "Only super admins can view audit log" ON public.super_admin_audit_log
    FOR SELECT USING (public.is_super_admin(auth.uid()));
    
CREATE POLICY "Only super admins can insert audit log" ON public.super_admin_audit_log
    FOR INSERT WITH CHECK (public.is_super_admin(auth.uid()));

-- platform_stats policies
CREATE POLICY "Only super admins can manage platform stats" ON public.platform_stats
    FOR ALL USING (public.is_super_admin(auth.uid()));

-- backup_configs policies
CREATE POLICY "Only super admins can manage backup configs" ON public.backup_configs
    FOR ALL USING (public.is_super_admin(auth.uid()));

-- system_maintenance policies
CREATE POLICY "Everyone can view active maintenance" ON public.system_maintenance
    FOR SELECT USING (is_active = true OR public.is_super_admin(auth.uid()));
    
CREATE POLICY "Only super admins can manage maintenance" ON public.system_maintenance
    FOR ALL USING (public.is_super_admin(auth.uid()));

-- ============================================================
-- DEFAULT SETTINGS - Insert default super admin settings
-- ============================================================
INSERT INTO public.super_admin_settings (setting_key, setting_value, setting_type, description, is_public) VALUES
('platform_name', 'Al-Nazir', 'string', 'Platform display name', true),
('platform_logo_url', '', 'string', 'URL to platform logo', true),
('maintenance_mode', 'false', 'boolean', 'Enable maintenance mode', false),
('allow_user_registration', 'true', 'boolean', 'Allow new user registrations', true),
('max_file_upload_size_mb', '50', 'number', 'Maximum file upload size in MB', true),
('allowed_file_types', '["pdf", "doc", "docx", "ppt", "pptx", "mp4", "mp3"]', 'json', 'Allowed file types for upload', true),
('default_language', 'en', 'string', 'Default platform language', true),
('items_per_page', '20', 'number', 'Default items per page for listings', false),
('session_timeout_minutes', '60', 'number', 'User session timeout in minutes', false),
('enable_ai_assistant', 'true', 'boolean', 'Enable AI assistant feature', true),
('ai_model', 'gemini-2.0-flash', 'string', 'Default AI model to use', false),
('max_ai_requests_per_day', '100', 'number', 'Max AI requests per user per day', false),
('enable_quiz_feature', 'true', 'boolean', 'Enable quiz feature', true),
('enable_course_feature', 'true', 'boolean', 'Enable course feature', true),
('enable_chat_feature', 'true', 'boolean', 'Enable chat feature', true),
('contact_email', 'admin@al-nazir.com', 'string', 'Contact email for support', true),
('social_media_links', '{"facebook": "", "twitter": "", "instagram": "", "youtube": ""}', 'json', 'Social media links', true),
('footer_text', 'Ai Student', 'string', 'Footer developer title', true),
('analytics_enabled', 'true', 'boolean', 'Enable analytics tracking', false),
('backup_enabled', 'true', 'boolean', 'Enable automatic backups', false)
ON CONFLICT (setting_key) DO NOTHING;

-- ============================================================
-- STORED PROCEDURES FOR SUPER ADMIN
-- ============================================================

-- Procedure to get platform summary
CREATE OR REPLACE FUNCTION public.get_platform_summary()
RETURNS TABLE (
    total_users BIGINT,
    total_admins BIGINT,
    total_super_admins BIGINT,
    total_summaries BIGINT,
    total_quizzes BIGINT,
    total_courses BIGINT,
    pending_summaries BIGINT,
    pending_appeals BIGINT,
    today_new_users BIGINT,
    today_active_users BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        (SELECT COUNT(*) FROM public.profiles) as total_users,
        (SELECT COUNT(*) FROM public.admins) as total_admins,
        (SELECT COUNT(*) FROM public.admins WHERE role = 'super_admin') as total_super_admins,
        (SELECT COUNT(*) FROM public.summaries) as total_summaries,
        (SELECT COUNT(*) FROM public.quizzes) as total_quizzes,
        (SELECT COUNT(*) FROM public.courses) as total_courses,
        (SELECT COUNT(*) FROM public.summaries WHERE status = 'pending') as pending_summaries,
        (SELECT COUNT(*) FROM public.appeals WHERE status = 'pending') as pending_appeals,
        (SELECT COUNT(*) FROM public.profiles WHERE DATE(created_at) = CURRENT_DATE) as today_new_users,
        (SELECT COUNT(DISTINCT user_id) FROM public.analytics WHERE DATE(created_at) = CURRENT_DATE AND action_type = 'view') as today_active_users;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Procedure to log super admin action
CREATE OR REPLACE FUNCTION public.log_super_admin_action(
    p_action TEXT,
    p_entity_type TEXT,
    p_entity_id UUID,
    p_old_data JSONB DEFAULT NULL,
    p_new_data JSONB DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    IF NOT public.is_super_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Only super admins can log actions';
    END IF;
    
    INSERT INTO public.super_admin_audit_log (
        admin_id,
        action,
        entity_type,
        entity_id,
        old_data,
        new_data
    ) VALUES (
        auth.uid(),
        p_action,
        p_entity_type,
        p_entity_id,
        p_old_data,
        p_new_data
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Procedure to update platform stats
CREATE OR REPLACE FUNCTION public.update_platform_stats()
RETURNS VOID AS $$
BEGIN
    IF NOT public.is_super_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Only super admins can update stats';
    END IF;
    
    INSERT INTO public.platform_stats (
        stat_date,
        total_users,
        active_users,
        new_users,
        total_summaries,
        total_quizzes,
        total_courses,
        quiz_attempts
    )
    SELECT
        CURRENT_DATE,
        (SELECT COUNT(*) FROM public.profiles),
        (SELECT COUNT(DISTINCT user_id) FROM public.analytics WHERE created_at >= NOW() - INTERVAL '30 days'),
        (SELECT COUNT(*) FROM public.profiles WHERE created_at >= NOW() - INTERVAL '1 day'),
        (SELECT COUNT(*) FROM public.summaries),
        (SELECT COUNT(*) FROM public.quizzes),
        (SELECT COUNT(*) FROM public.courses),
        (SELECT COUNT(*) FROM public.quiz_attempts WHERE created_at >= NOW() - INTERVAL '1 day')
    ON CONFLICT (stat_date) 
    DO UPDATE SET
        total_users = EXCLUDED.total_users,
        active_users = EXCLUDED.active_users,
        new_users = EXCLUDED.new_users,
        total_summaries = EXCLUDED.total_summaries,
        total_quizzes = EXCLUDED.total_quizzes,
        total_courses = EXCLUDED.total_courses,
        quiz_attempts = EXCLUDED.quiz_attempts,
        created_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- GRANT PERMISSIONS
-- ============================================================
GRANT SELECT ON public.super_admin_settings TO authenticated;
GRANT ALL ON public.super_admin_settings TO service_role;
GRANT ALL ON public.super_admin_audit_log TO service_role;
GRANT ALL ON public.platform_stats TO service_role;
GRANT ALL ON public.backup_configs TO service_role;
GRANT ALL ON public.system_maintenance TO service_role;

-- Enable realtime for super_admin_settings
BEGIN;
  ALTER TABLE public.super_admin_settings REPLICA IDENTITY FULL;
  ALTER TABLE public.system_maintenance REPLICA IDENTITY FULL;
COMMIT;

-- Add tables to realtime publication
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE schemaname = 'public' 
        AND tablename = 'super_admin_settings'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.super_admin_settings;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE schemaname = 'public' 
        AND tablename = 'system_maintenance'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.system_maintenance;
    END IF;
END$$;

-- ============================================================
-- COMMENTS
-- ============================================================
COMMENT ON TABLE public.super_admin_settings IS 'Configuration settings for super admin';
COMMENT ON TABLE public.super_admin_audit_log IS 'Audit log for super admin actions';
COMMENT ON TABLE public.platform_stats IS 'Daily platform statistics';
COMMENT ON TABLE public.backup_configs IS 'Automatic backup configurations';
COMMENT ON TABLE public.system_maintenance IS 'Scheduled maintenance windows';
