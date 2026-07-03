-- CDN Content Protection System
-- Signed URLs with IP binding for video protection
-- 30-second expiry, one-time use tokens

-- ============================================================================
-- 1. SIGNED URL TOKENS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS signed_url_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT UNIQUE NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'file', 'pdf', 'image')),
    content_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address INET NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN DEFAULT false,
    used_at TIMESTAMPTZ,
    quality TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for fast lookups
CREATE INDEX idx_signed_url_tokens_token ON signed_url_tokens(token);
CREATE INDEX idx_signed_url_tokens_user ON signed_url_tokens(user_id, created_at DESC);
CREATE INDEX idx_signed_url_tokens_expires ON signed_url_tokens(expires_at) WHERE used = false;
CREATE INDEX idx_signed_url_tokens_ip ON signed_url_tokens(ip_address);

-- Auto-cleanup expired tokens
CREATE OR REPLACE FUNCTION cleanup_expired_tokens()
RETURNS void AS $$
BEGIN
    DELETE FROM signed_url_tokens
    WHERE expires_at < now() - INTERVAL '1 hour'
    AND used = true;
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup every hour (run via pg_cron or external scheduler)
-- SELECT cron.schedule('cleanup-tokens', '0 * * * *', 'SELECT cleanup_expired_tokens()');

-- ============================================================================
-- 2. VIDEO ACCESS LOGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS video_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    ip_address INET NOT NULL,
    token TEXT REFERENCES signed_url_tokens(token) ON DELETE SET NULL,
    quality TEXT,
    watch_duration_seconds INTEGER,
    completed_watch BOOLEAN DEFAULT false,
    accessed_at TIMESTAMPTZ DEFAULT now(),
    user_agent TEXT,
    country TEXT,
    city TEXT
);

-- Indexes for analytics
CREATE INDEX idx_video_access_logs_user ON video_access_logs(user_id, accessed_at DESC);
CREATE INDEX idx_video_access_logs_content ON video_access_logs(content_id, content_type);
CREATE INDEX idx_video_access_logs_ip ON video_access_logs(ip_address);
CREATE INDEX idx_video_access_logs_date ON video_access_logs(accessed_at);

-- ============================================================================
-- 3. RATE LIMITING FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION increment_rate_limit(
    p_key TEXT,
    p_max INTEGER DEFAULT 60
)
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER;
BEGIN
    -- Try to increment
    UPDATE rate_limits
    SET count = count + 1,
        updated_at = now()
    WHERE key = p_key
    AND expires_at > now()
    RETURNING count INTO v_count;
    
    -- If not found, insert new
    IF v_count IS NULL THEN
        INSERT INTO rate_limits (key, count, expires_at)
        VALUES (p_key, 1, now() + INTERVAL '1 minute')
        ON CONFLICT (key) DO UPDATE
        SET count = rate_limits.count + 1
        RETURNING count INTO v_count;
    END IF;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql;

-- Rate limits table
CREATE TABLE IF NOT EXISTS rate_limits (
    id SERIAL PRIMARY KEY,
    key TEXT UNIQUE NOT NULL,
    count INTEGER DEFAULT 1,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_rate_limits_key ON rate_limits(key);
CREATE INDEX idx_rate_limits_expires ON rate_limits(expires_at);

-- Cleanup expired rate limits
CREATE OR REPLACE FUNCTION cleanup_expired_rate_limits()
RETURNS void AS $$
BEGIN
    DELETE FROM rate_limits WHERE expires_at < now();
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 4. IP MISMATCH DETECTION
-- ============================================================================

CREATE TABLE IF NOT EXISTS signed_url_ip_mismatches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT REFERENCES signed_url_tokens(token) ON DELETE SET NULL,
    expected_ip INET NOT NULL,
    actual_ip INET NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    detected_at TIMESTAMPTZ DEFAULT now(),
    severity TEXT DEFAULT 'warning', -- warning, critical
    resolved BOOLEAN DEFAULT false
);

CREATE INDEX idx_ip_mismatches_token ON signed_url_ip_mismatches(token);
CREATE INDEX idx_ip_mismatches_user ON signed_url_ip_mismatches(user_id);

-- Trigger: Auto-ban on repeated IP mismatches
CREATE OR REPLACE FUNCTION check_ip_mismatch_abuse()
RETURNS TRIGGER AS $$
DECLARE
    v_mismatch_count INTEGER;
BEGIN
    -- Count mismatches in last 24 hours
    SELECT COUNT(*) INTO v_mismatch_count
    FROM signed_url_ip_mismatches
    WHERE user_id = NEW.user_id
    AND detected_at > now() - INTERVAL '24 hours';
    
    -- If 5+ mismatches, flag for review
    IF v_mismatch_count >= 5 THEN
        INSERT INTO security_alerts (type, severity, message, details)
        VALUES (
            'IP_MISMATCH_ABUSE',
            'HIGH',
            'User ' || NEW.user_id || ' has ' || v_mismatch_count || ' IP mismatches in 24h',
            jsonb_build_object(
                'user_id', NEW.user_id,
                'mismatch_count', v_mismatch_count,
                'latest_mismatch', NEW.id
            )
        );
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ip_mismatch_abuse_trigger
AFTER INSERT ON signed_url_ip_mismatches
FOR EACH ROW
EXECUTE FUNCTION check_ip_mismatch_abuse();

-- ============================================================================
-- 5. VIDEO WATERMARKING METADATA
-- ============================================================================

CREATE TABLE IF NOT EXISTS video_watermarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id TEXT NOT NULL,
    watermark_text TEXT NOT NULL,
    watermark_position TEXT DEFAULT 'bottom-right',
    watermark_opacity DECIMAL(3,2) DEFAULT 0.5,
    font_size INTEGER DEFAULT 24,
    text_color TEXT DEFAULT 'white',
    background_color TEXT DEFAULT 'rgba(0,0,0,0.5)',
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, video_id)
);

CREATE INDEX idx_video_watermarks_user ON video_watermarks(user_id);
CREATE INDEX idx_video_watermarks_video ON video_watermarks(video_id);

-- Function to get personalized watermark
CREATE OR REPLACE FUNCTION get_user_watermark(
    p_user_id UUID,
    p_video_id TEXT
)
RETURNS TEXT AS $$
DECLARE
    v_watermark TEXT;
    v_user_name TEXT;
    v_user_phone TEXT;
    v_user_id_short TEXT;
BEGIN
    -- Get user info
    SELECT 
        COALESCE(full_name, email),
        COALESCE(student_phone, phone),
        LEFT(id::text, 8)
    INTO v_user_name, v_user_phone, v_user_id_short
    FROM profiles
    WHERE id = p_user_id;
    
    -- Default watermark format
    v_watermark := v_user_name || ' | ' || v_user_phone || ' | ' || v_user_id_short;
    
    RETURN v_watermark;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 6. BANDWIDTH MONITORING
-- ============================================================================

CREATE TABLE IF NOT EXISTS bandwidth_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    bytes_transferred BIGINT NOT NULL,
    quality TEXT,
    cached BOOLEAN DEFAULT false,
    edge_location TEXT,
    recorded_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_bandwidth_usage_user ON bandwidth_usage(user_id, recorded_at DESC);
CREATE INDEX idx_bandwidth_usage_content ON bandwidth_usage(content_id, content_type);
CREATE INDEX idx_bandwidth_usage_date ON bandwidth_usage(recorded_at);

-- Daily bandwidth rollup
CREATE MATERIALIZED VIEW IF NOT EXISTS daily_bandwidth_stats AS
SELECT 
    DATE(recorded_at) as date,
    content_type,
    quality,
    COUNT(*) as request_count,
    SUM(bytes_transferred) as total_bytes,
    AVG(bytes_transferred) as avg_bytes_per_request
FROM bandwidth_usage
GROUP BY DATE(recorded_at), content_type, quality;

CREATE UNIQUE INDEX idx_daily_bandwidth_stats ON daily_bandwidth_stats(date, content_type, quality);

-- ============================================================================
-- 7. CONTENT DELIVERY POLICIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS content_delivery_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    require_signed_url BOOLEAN DEFAULT true,
    require_watermark BOOLEAN DEFAULT true,
    allowed_qualities TEXT[] DEFAULT ARRAY['360p', '480p', '720p', '1080p'],
    geo_restriction TEXT[], -- List of allowed countries
    max_concurrent_streams INTEGER DEFAULT 3,
    download_allowed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(content_type, content_id)
);

CREATE INDEX idx_delivery_policies_content ON content_delivery_policies(content_type, content_id);

-- Function to check delivery policy
CREATE OR REPLACE FUNCTION check_delivery_policy(
    p_content_type TEXT,
    p_content_id TEXT,
    p_user_country TEXT DEFAULT NULL
)
RETURNS TABLE (
    require_signed_url BOOLEAN,
    require_watermark BOOLEAN,
    download_allowed BOOLEAN,
    allowed BOOLEAN,
    reason TEXT
) AS $$
DECLARE
    v_policy content_delivery_policies%ROWTYPE;
BEGIN
    SELECT * INTO v_policy
    FROM content_delivery_policies
    WHERE content_type = p_content_type
    AND content_id = p_content_id;
    
    IF NOT FOUND THEN
        -- Default policy
        RETURN QUERY SELECT true, true, false, true, 'Using default policy'::TEXT;
        RETURN;
    END IF;
    
    -- Check geo restriction
    IF v_policy.geo_restriction IS NOT NULL AND p_user_country IS NOT NULL THEN
        IF NOT p_user_country = ANY(v_policy.geo_restriction) THEN
            RETURN QUERY SELECT 
                v_policy.require_signed_url,
                v_policy.require_watermark,
                v_policy.download_allowed,
                false,
                'Content not available in your region'::TEXT;
            RETURN;
        END IF;
    END IF;
    
    RETURN QUERY SELECT 
        v_policy.require_signed_url,
        v_policy.require_watermark,
        v_policy.download_allowed,
        true,
        'Policy passed'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 8. RLS POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE signed_url_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_watermarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE bandwidth_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_delivery_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE signed_url_ip_mismatches ENABLE ROW LEVEL SECURITY;

-- Users can only see their own tokens
CREATE POLICY user_own_tokens ON signed_url_tokens
FOR SELECT USING (user_id = auth.uid());

-- Users can only see their own access logs
CREATE POLICY user_own_access_logs ON video_access_logs
FOR SELECT USING (user_id = auth.uid());

-- Users can manage their own watermarks
CREATE POLICY user_own_watermarks ON video_watermarks
FOR ALL USING (user_id = auth.uid());

-- Admins can see everything
CREATE POLICY admin_all_tokens ON signed_url_tokens
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_all_access_logs ON video_access_logs
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_all_watermarks ON video_watermarks
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_all_policies ON content_delivery_policies
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

-- IP mismatches visible to admins only
CREATE POLICY admin_ip_mismatches ON signed_url_ip_mismatches
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

-- Bandwidth usage visible to admins and own user
CREATE POLICY user_bandwidth ON bandwidth_usage
FOR SELECT USING (user_id = auth.uid());

CREATE POLICY admin_bandwidth ON bandwidth_usage
FOR ALL USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

-- ============================================================================
-- 9. FUNCTIONS FOR EDGE FUNCTIONS
-- ============================================================================

-- Function to generate unique token
CREATE OR REPLACE FUNCTION generate_signed_token()
RETURNS TEXT AS $$
BEGIN
    RETURN encode(gen_random_bytes(16), 'hex');
END;
$$ LANGUAGE plpgsql;

-- Function to validate and consume token
CREATE OR REPLACE FUNCTION validate_and_consume_token(
    p_token TEXT,
    p_ip INET
)
RETURNS TABLE (
    valid BOOLEAN,
    user_id UUID,
    content_type TEXT,
    content_id TEXT,
    reason TEXT
) AS $$
DECLARE
    v_token signed_url_tokens%ROWTYPE;
BEGIN
    SELECT * INTO v_token
    FROM signed_url_tokens
    WHERE token = p_token;
    
    IF NOT FOUND THEN
        RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, 'Token not found'::TEXT;
        RETURN;
    END IF;
    
    IF v_token.used THEN
        RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, 'Token already used'::TEXT;
        RETURN;
    END IF;
    
    IF v_token.expires_at < now() THEN
        RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, 'Token expired'::TEXT;
        RETURN;
    END IF;
    
    IF v_token.ip_address != p_ip THEN
        -- Log IP mismatch
        INSERT INTO signed_url_ip_mismatches (token, expected_ip, actual_ip, user_id)
        VALUES (p_token, v_token.ip_address, p_ip, v_token.user_id);
        
        RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, 'IP mismatch - potential unauthorized sharing'::TEXT;
        RETURN;
    END IF;
    
    -- Mark as used
    UPDATE signed_url_tokens
    SET used = true, used_at = now()
    WHERE token = p_token;
    
    RETURN QUERY SELECT true, v_token.user_id, v_token.content_type, v_token.content_id, 'Valid'::TEXT;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 10. VIEWS FOR MONITORING
-- ============================================================================

-- Active tokens view
CREATE OR REPLACE VIEW active_signed_urls AS
SELECT 
    token,
    content_type,
    content_id,
    user_id,
    ip_address,
    expires_at,
    expires_at - now() as time_remaining
FROM signed_url_tokens
WHERE used = false
AND expires_at > now();

-- Suspicious activity view
CREATE OR REPLACE VIEW suspicious_video_activity AS
SELECT 
    user_id,
    COUNT(DISTINCT ip_address) as unique_ips,
    COUNT(*) as total_accesses,
    MAX(accessed_at) as last_access
FROM video_access_logs
WHERE accessed_at > now() - INTERVAL '24 hours'
GROUP BY user_id
HAVING COUNT(DISTINCT ip_address) > 5
ORDER BY unique_ips DESC;

-- Top bandwidth consumers
CREATE OR REPLACE VIEW top_bandwidth_consumers AS
SELECT 
    user_id,
    SUM(bytes_transferred) as total_bytes,
    COUNT(*) as request_count
FROM bandwidth_usage
WHERE recorded_at > now() - INTERVAL '30 days'
GROUP BY user_id
ORDER BY total_bytes DESC
LIMIT 100;
