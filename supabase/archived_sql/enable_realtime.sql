-- Phase 5: Enable Realtime for Required Tables

-- ============================================================================
-- 1. ENABLE REPLICATION FOR SECURITY_ALERTS TABLE
-- ============================================================================

-- Add security_alerts to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE security_alerts;

-- ============================================================================
-- 2. ENABLE REPLICATION FOR UNITS TABLE
-- ============================================================================

-- Add units to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE units;

-- ============================================================================
-- 3. ENABLE REPLICATION FOR USER_ROLES TABLE
-- ============================================================================

-- Add user_roles to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE user_roles;

-- ============================================================================
-- 4. ENABLE REPLICATION FOR OTHER CRITICAL TABLES
-- ============================================================================

-- Add other tables that need realtime updates
ALTER PUBLICATION supabase_realtime ADD TABLE course_videos;
ALTER PUBLICATION supabase_realtime ADD TABLE course_files;
ALTER PUBLICATION supabase_realtime ADD TABLE quizzes;
ALTER PUBLICATION supabase_realtime ADD TABLE news;

-- ============================================================================
-- 5. VERIFICATION
-- ============================================================================

-- Check publication tables
SELECT 
  pubname,
  schemaname,
  tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
ORDER BY tablename;

-- ============================================================================
-- 6. ENABLE REPLICA IDENTITY FOR BETTER REALTIME PERFORMANCE
-- ============================================================================

-- Enable full row-level replication for critical tables
ALTER TABLE security_alerts REPLICA IDENTITY FULL;
ALTER TABLE units REPLICA IDENTITY FULL;
ALTER TABLE user_roles REPLICA IDENTITY FULL;

-- ============================================================================
-- 7. FINAL VERIFICATION
-- ============================================================================

SELECT '✅ Realtime enabled successfully for all required tables!' as status;