-- Security and CDN Tables - Quick Setup
-- Run this in Supabase SQL Editor

-- ============================================================================
-- SECURITY TABLES
-- ============================================================================

-- Security Bans Table
CREATE TABLE IF NOT EXISTS security_bans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET,
    hwid TEXT,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    threat_score DECIMAL(3,2),
    banned_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ,
    evidence JSONB,
    auto_ban BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Security Threats Log
CREATE TABLE IF NOT EXISTS security_threats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    threat_type TEXT NOT NULL,
    pattern_matched TEXT,
    request_path TEXT,
    user_agent TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- Security Events
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id TEXT,
    ip_address INET,
    user_id UUID,
    action TEXT,
    reason TEXT,
    risk_score DECIMAL(3,2),
    path TEXT,
    method TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- Security Alerts
CREATE TABLE IF NOT EXISTS security_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL,
    severity TEXT NOT NULL,
    message TEXT,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    acknowledged BOOLEAN DEFAULT false
);

-- ============================================================================
-- CDN PROTECTION TABLES
-- ============================================================================

-- Signed URL Tokens
CREATE TABLE IF NOT EXISTS signed_url_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT UNIQUE NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'file', 'pdf', 'image')),
    content_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN DEFAULT false,
    used_at TIMESTAMPTZ,
    quality TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Video Access Logs
CREATE TABLE IF NOT EXISTS video_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    ip_address INET,
    token TEXT,
    quality TEXT,
    watch_duration_seconds INTEGER,
    completed_watch BOOLEAN DEFAULT false,
    accessed_at TIMESTAMPTZ DEFAULT now(),
    user_agent TEXT
);

-- IP Mismatch Detection
CREATE TABLE IF NOT EXISTS signed_url_ip_mismatches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT,
    expected_ip INET NOT NULL,
    actual_ip INET NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    detected_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- UPLOAD & BANDWIDTH TABLES
-- ============================================================================

-- Upload Logs
CREATE TABLE IF NOT EXISTS upload_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    upload_id TEXT NOT NULL,
    bucket TEXT NOT NULL,
    path TEXT NOT NULL,
    file_size BIGINT,
    content_type TEXT,
    user_id UUID REFERENCES auth.users(id),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Bandwidth Usage
CREATE TABLE IF NOT EXISTS bandwidth_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    bytes_transferred BIGINT NOT NULL,
    quality TEXT,
    recorded_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Security indexes
CREATE INDEX IF NOT EXISTS idx_security_bans_ip ON security_bans(ip_address);
CREATE INDEX IF NOT EXISTS idx_security_bans_expires ON security_bans(expires_at);
CREATE INDEX IF NOT EXISTS idx_security_threats_ip ON security_threats(ip_address);
CREATE INDEX IF NOT EXISTS idx_security_threats_type ON security_threats(threat_type);

-- CDN indexes
CREATE INDEX IF NOT EXISTS idx_signed_url_tokens_token ON signed_url_tokens(token);
CREATE INDEX IF NOT EXISTS idx_video_access_logs_user ON video_access_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_video_access_logs_content ON video_access_logs(content_id);

-- Upload indexes
CREATE INDEX IF NOT EXISTS idx_upload_logs_user ON upload_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_bandwidth_user ON bandwidth_usage(user_id);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE security_bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_threats ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE signed_url_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE signed_url_ip_mismatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE upload_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bandwidth_usage ENABLE ROW LEVEL SECURITY;

-- Admin policies
CREATE POLICY admin_security_bans ON security_bans FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_security_threats ON security_threats FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_security_alerts ON security_alerts FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

-- User policies
CREATE POLICY user_own_video_logs ON video_access_logs FOR SELECT 
    USING (user_id = auth.uid());

CREATE POLICY user_own_uploads ON upload_logs FOR SELECT 
    USING (user_id = auth.uid());

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT ALL ON security_bans TO authenticated;
GRANT ALL ON security_threats TO authenticated;
GRANT ALL ON security_events TO authenticated;
GRANT ALL ON security_alerts TO authenticated;
GRANT ALL ON signed_url_tokens TO authenticated;
GRANT ALL ON video_access_logs TO authenticated;
GRANT ALL ON upload_logs TO authenticated;
GRANT ALL ON bandwidth_usage TO authenticated;

-- ============================================================================
-- DONE!
-- ============================================================================
