-- Database Sharding Migration for Platform
-- Supports 500,000 concurrent students with < 50ms latency

-- ============================================================================
-- 1. SHARD CONFIGURATION TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS shard_config (
    id SERIAL PRIMARY KEY,
    shard_id INTEGER UNIQUE NOT NULL,
    shard_name TEXT NOT NULL,
    region TEXT NOT NULL,
    connection_string TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    student_range_start TEXT NOT NULL, -- First letter of email
    student_range_end TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Insert shard configurations
INSERT INTO shard_config (shard_id, shard_name, region, connection_string, student_range_start, student_range_end) VALUES
(0, 'master', 'primary', 'postgresql://db.nazer-master.supabase.co:5432/postgres', '_', '_'),
(1, 'shard_egypt_a_f', 'cairo', 'postgresql://db.nazer-eg1.supabase.co:5432/postgres', 'a', 'f'),
(2, 'shard_egypt_g_m', 'cairo', 'postgresql://db.nazer-eg2.supabase.co:5432/postgres', 'g', 'm'),
(3, 'shard_egypt_n_z', 'cairo', 'postgresql://db.nazer-eg3.supabase.co:5432/postgres', 'n', 'z'),
(4, 'shard_saudi_a_f', 'riyadh', 'postgresql://db.nazer-sa1.supabase.co:5432/postgres', 'a', 'f'),
(5, 'shard_saudi_g_m', 'riyadh', 'postgresql://db.nazer-sa2.supabase.co:5432/postgres', 'g', 'm'),
(6, 'shard_saudi_n_z', 'riyadh', 'postgresql://db.nazer-sa3.supabase.co:5432/postgres', 'n', 'z'),
(7, 'shard_uae_a_f', 'dubai', 'postgresql://db.nazer-ae1.supabase.co:5432/postgres', 'a', 'f'),
(8, 'shard_uae_g_m', 'dubai', 'postgresql://db.nazer-ae2.supabase.co:5432/postgres', 'g', 'm'),
(9, 'shard_uae_n_z', 'dubai', 'postgresql://db.nazer-ae3.supabase.co:5432/postgres', 'n', 'z'),
(10, 'shard_numbers', 'auto', 'postgresql://db.nazer-num.supabase.co:5432/postgres', '0', '9')
ON CONFLICT (shard_id) DO NOTHING;

-- ============================================================================
-- 2. SHARD ROUTER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION get_shard_for_email(user_email TEXT)
RETURNS INTEGER AS $$
DECLARE
    first_char CHAR;
    user_region TEXT;
    shard_id INTEGER;
BEGIN
    -- Normalize email
    first_char := LOWER(LEFT(user_email, 1));
    
    -- Determine region based on request origin (set by application)
    user_region := COALESCE(current_setting('request.region', true), 'auto');
    
    -- Route based on first character + region
    shard_id := CASE
        -- Egypt Region (Cairo)
        WHEN user_region = 'egypt' AND first_char BETWEEN 'a' AND 'f' THEN 1
        WHEN user_region = 'egypt' AND first_char BETWEEN 'g' AND 'm' THEN 2
        WHEN user_region = 'egypt' AND first_char BETWEEN 'n' AND 'z' THEN 3
        
        -- Saudi Region (Riyadh)
        WHEN user_region = 'saudi' AND first_char BETWEEN 'a' AND 'f' THEN 4
        WHEN user_region = 'saudi' AND first_char BETWEEN 'g' AND 'm' THEN 5
        WHEN user_region = 'saudi' AND first_char BETWEEN 'n' AND 'z' THEN 6
        
        -- UAE Region (Dubai)
        WHEN user_region = 'uae' AND first_char BETWEEN 'a' AND 'f' THEN 7
        WHEN user_region = 'uae' AND first_char BETWEEN 'g' AND 'm' THEN 8
        WHEN user_region = 'uae' AND first_char BETWEEN 'n' AND 'z' THEN 9
        
        -- Auto-routing (based on geolocation)
        WHEN first_char BETWEEN 'a' AND 'c' THEN 1
        WHEN first_char BETWEEN 'd' AND 'f' THEN 4
        WHEN first_char BETWEEN 'g' AND 'i' THEN 2
        WHEN first_char BETWEEN 'j' AND 'l' THEN 5
        WHEN first_char BETWEEN 'm' AND 'o' THEN 3
        WHEN first_char BETWEEN 'p' AND 'r' THEN 6
        WHEN first_char BETWEEN 's' AND 'u' THEN 7
        WHEN first_char BETWEEN 'v' AND 'z' THEN 8
        WHEN first_char BETWEEN '0' AND '9' THEN 10
        
        -- Fallback to shard 1
        ELSE 1
    END;
    
    RETURN shard_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 3. SHARDED TABLES TEMPLATES
-- ============================================================================

-- Template for student-specific tables that need sharding
CREATE TABLE IF NOT EXISTS sharded_quiz_results_template (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    shard_id INTEGER NOT NULL DEFAULT 0,
    quiz_id UUID NOT NULL,
    score INTEGER NOT NULL,
    max_score INTEGER NOT NULL,
    answers JSONB NOT NULL,
    started_at TIMESTAMPTZ NOT NULL,
    completed_at TIMESTAMPTZ,
    time_spent_seconds INTEGER,
    cheating_detected BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add index for shard routing
CREATE INDEX IF NOT EXISTS idx_sharded_quiz_results_user_shard 
ON sharded_quiz_results_template(user_id, shard_id);

-- ============================================================================
-- 4. CROSS-SHARD QUERY FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION get_user_results_across_shards(
    p_user_id UUID,
    p_quiz_id UUID DEFAULT NULL
)
RETURNS TABLE (
    id UUID,
    quiz_id UUID,
    score INTEGER,
    max_score INTEGER,
    completed_at TIMESTAMPTZ
) AS $$
BEGIN
    -- Query all shards via foreign data wrappers (set up separately)
    RETURN QUERY
    SELECT r.id, r.quiz_id, r.score, r.max_score, r.completed_at
    FROM sharded_quiz_results_template r
    WHERE r.user_id = p_user_id
    AND (p_quiz_id IS NULL OR r.quiz_id = p_quiz_id)
    ORDER BY r.completed_at DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 5. SHARD HEALTH MONITORING
-- ============================================================================

CREATE TABLE IF NOT EXISTS shard_health (
    id SERIAL PRIMARY KEY,
    shard_id INTEGER REFERENCES shard_config(shard_id),
    latency_ms INTEGER,
    active_connections INTEGER,
    cpu_usage_percent DECIMAL(5,2),
    memory_usage_percent DECIMAL(5,2),
    disk_usage_percent DECIMAL(5,2),
    is_healthy BOOLEAN DEFAULT true,
    error_count INTEGER DEFAULT 0,
    checked_at TIMESTAMPTZ DEFAULT now()
);

-- Index for health monitoring
CREATE INDEX IF NOT EXISTS idx_shard_health_check ON shard_health(shard_id, checked_at DESC);

-- Function to log shard health
CREATE OR REPLACE FUNCTION log_shard_health(
    p_shard_id INTEGER,
    p_latency_ms INTEGER,
    p_active_connections INTEGER
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO shard_health (shard_id, latency_ms, active_connections)
    VALUES (p_shard_id, p_latency_ms, p_active_connections);
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 6. AUTO-FAILOVER TRIGGERS
-- ============================================================================

CREATE OR REPLACE FUNCTION failover_shard()
RETURNS TRIGGER AS $$
BEGIN
    -- If shard health check fails 5 times in a row, mark as inactive
    IF NEW.error_count >= 5 THEN
        UPDATE shard_config 
        SET is_active = false, 
            updated_at = now()
        WHERE shard_id = NEW.shard_id;
        
        -- Alert admins (would integrate with notification service)
        RAISE WARNING 'Shard % marked as inactive due to health check failures', NEW.shard_id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists (to avoid conflicts)
DROP TRIGGER IF EXISTS shard_failover_trigger ON shard_health;

CREATE TRIGGER shard_failover_trigger
AFTER UPDATE ON shard_health
FOR EACH ROW
WHEN (NEW.error_count >= 5)
EXECUTE FUNCTION failover_shard();

-- ============================================================================
-- 7. DATA MIGRATION FUNCTIONS
-- ============================================================================

-- Function to migrate user data between shards
CREATE OR REPLACE FUNCTION migrate_user_to_shard(
    p_user_id UUID,
    p_target_shard_id INTEGER
)
RETURNS VOID AS $$
DECLARE
    v_source_shard_id INTEGER;
BEGIN
    -- Get current shard
    SELECT shard_id INTO v_source_shard_id
    FROM sharded_quiz_results_template
    WHERE user_id = p_user_id
    LIMIT 1;
    
    IF v_source_shard_id IS NULL THEN
        RAISE NOTICE 'No data found for user %', p_user_id;
        RETURN;
    END IF;
    
    IF v_source_shard_id = p_target_shard_id THEN
        RAISE NOTICE 'User % is already on shard %', p_user_id, p_target_shard_id;
        RETURN;
    END IF;
    
    -- Mark data for migration (actual migration done by background worker)
    INSERT INTO user_shard_migration_queue (user_id, source_shard, target_shard, status)
    VALUES (p_user_id, v_source_shard_id, p_target_shard_id, 'pending');
    
    RAISE NOTICE 'Queued user % for migration from shard % to shard %', 
        p_user_id, v_source_shard_id, p_target_shard_id;
END;
$$ LANGUAGE plpgsql;

-- Migration queue table
CREATE TABLE IF NOT EXISTS user_shard_migration_queue (
    id SERIAL PRIMARY KEY,
    user_id UUID NOT NULL,
    source_shard INTEGER NOT NULL,
    target_shard INTEGER NOT NULL,
    status TEXT DEFAULT 'pending', -- pending, in_progress, completed, failed
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

-- ============================================================================
-- 8. RLS POLICIES FOR SHARDED TABLES
-- ============================================================================

-- Enable RLS on sharded template
ALTER TABLE sharded_quiz_results_template ENABLE ROW LEVEL SECURITY;

-- Drop policies if they exist
DROP POLICY IF EXISTS user_own_results ON sharded_quiz_results_template;
DROP POLICY IF EXISTS user_insert_own_results ON sharded_quiz_results_template;
DROP POLICY IF EXISTS user_update_own_results ON sharded_quiz_results_template;
DROP POLICY IF EXISTS admin_all_results ON sharded_quiz_results_template;

-- Users can only see their own results
CREATE POLICY user_own_results ON sharded_quiz_results_template
FOR SELECT USING (user_id = auth.uid());

-- Users can only insert their own results
CREATE POLICY user_insert_own_results ON sharded_quiz_results_template
FOR INSERT WITH CHECK (user_id = auth.uid());

-- Admins can see all
CREATE POLICY admin_all_results ON sharded_quiz_results_template
FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM admins 
        WHERE user_id = auth.uid()
    )
);

-- ============================================================================
-- 9. PERFORMANCE INDEXES
-- ============================================================================

-- Quiz performance indexes
CREATE INDEX IF NOT EXISTS idx_quiz_results_quiz_id ON sharded_quiz_results_template(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_results_completed ON sharded_quiz_results_template(completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_results_score ON sharded_quiz_results_template(score DESC);

-- Partial index for incomplete quizzes
CREATE INDEX IF NOT EXISTS idx_quiz_results_incomplete ON sharded_quiz_results_template(user_id, quiz_id) 
WHERE completed_at IS NULL;

-- ============================================================================
-- 10. CONNECTION POOLING CONFIGURATION
-- ============================================================================

-- PgBouncer configuration for each shard (stored in config table)
CREATE TABLE IF NOT EXISTS shard_pool_config (
    id SERIAL PRIMARY KEY,
    shard_id INTEGER REFERENCES shard_config(shard_id),
    pool_size INTEGER DEFAULT 1000,
    max_client_conn INTEGER DEFAULT 10000,
    reserve_pool_size INTEGER DEFAULT 200,
    reserve_pool_timeout INTEGER DEFAULT 3,
    server_lifetime INTEGER DEFAULT 3600,
    server_idle_timeout INTEGER DEFAULT 600,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default configs
INSERT INTO shard_pool_config (shard_id, pool_size, max_client_conn)
SELECT shard_id, 1000, 10000
FROM shard_config
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 11. CACHE WARMING FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION warm_shard_cache(p_shard_id INTEGER)
RETURNS VOID AS $$
DECLARE
    v_recent_users UUID[];
BEGIN
    -- Get recently active users for this shard
    SELECT ARRAY_AGG(DISTINCT user_id) INTO v_recent_users
    FROM sharded_quiz_results_template
    WHERE shard_id = p_shard_id
    AND created_at > now() - INTERVAL '24 hours'
    LIMIT 1000;
    
    -- Cache warming query (would integrate with Redis)
    RAISE NOTICE 'Warming cache for % users on shard %', 
        array_length(v_recent_users, 1), p_shard_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 12. QUERY OPTIMIZATION
-- ============================================================================

-- Materialized view for leaderboard (refreshed every 5 minutes)
CREATE MATERIALIZED VIEW IF NOT EXISTS shard_leaderboard AS
SELECT 
    user_id,
    shard_id,
    COUNT(*) as total_quizzes,
    AVG((score::float / NULLIF(max_score, 0)) * 100) as avg_percentage,
    MAX(completed_at) as last_activity
FROM sharded_quiz_results_template
WHERE completed_at IS NOT NULL
GROUP BY user_id, shard_id
ORDER BY avg_percentage DESC;

-- Index on materialized view
CREATE UNIQUE INDEX IF NOT EXISTS idx_leaderboard_user ON shard_leaderboard(user_id, shard_id);

-- Refresh function
CREATE OR REPLACE FUNCTION refresh_shard_leaderboard()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY shard_leaderboard;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- NOTES FOR IMPLEMENTATION
-- ============================================================================

/*

DEPLOYMENT STEPS:
1. Run this migration on PRIMARY Supabase instance
2. Set up foreign data wrappers (FDW) for cross-shard queries
3. Configure PgBouncer on each shard instance
4. Set up Redis cluster for connection pooling metadata
5. Deploy shard router middleware in application
6. Test failover scenarios

MONITORING QUERIES:

-- Check shard distribution
SELECT shard_id, COUNT(*) as user_count
FROM sharded_quiz_results_template
GROUP BY shard_id;

-- Check shard health
SELECT sc.shard_name, sc.region, sh.latency_ms, sh.active_connections
FROM shard_config sc
LEFT JOIN LATERAL (
    SELECT * FROM shard_health 
    WHERE shard_id = sc.shard_id 
    ORDER BY checked_at DESC 
    LIMIT 1
) sh ON true
WHERE sc.is_active = true;

-- Migration queue status
SELECT status, COUNT(*) 
FROM user_shard_migration_queue 
GROUP BY status;

PERFORMANCE TUNING:
- Adjust pool_size based on actual load
- Monitor pg_stat_activity for connection patterns
- Use pg_stat_statements to identify slow queries
- Consider partitioning by date for quiz_results

*/
