-- ============================================
-- 64: EXTEND RESTRICTIVE BAN POLICIES (SELECT)
-- Migration 62 covered content tables (SELECT) and student-written
-- tables (INSERT/UPDATE). This migration adds RESTRICTIVE SELECT
-- policies on every remaining student-facing table that the Home
-- page does NOT need, so a banned student cannot read platform
-- content/data even if they bypass the client-side allowlist guard.
--
-- Same predicate as migration 62:
--   NOT is_user_banned(auth.uid()) OR is_admin(auth.uid())
--
-- DELIBERATELY NOT restricted (Home / ban flow / auth need them):
--   profiles, admins, subjects, summaries(+view), quizzes,
--   unit_videos, secret_room_content, secret_tips, global_banner,
--   notifications(+prefs/batches/tokens), appeals, student_bans,
--   user_sessions, device_*/user_devices/account_logout_tracking,
--   login_attempts, password_reset_tokens, user_roles, user_2fa_*,
--   analytics, system_logs, audit_logs, *_audit*, security_*,
--   rate_limit*, api_rate_limits, backup_configs, shard_*,
--   signed_url_*, upload_logs, watermark_sessions, video_watermarks,
--   video_access_logs, bandwidth_usage, platform_stats,
--   system_settings, system_maintenance, super_admin_*,
--   critical_action_definitions, admin_*, teacher_*,
--   guardians, quiz_display_settings, notification_*.
-- ============================================

DO $$
DECLARE
    v_predicate TEXT := '(NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()))';
    v_table TEXT;
BEGIN
    FOREACH v_table IN ARRAY ARRAY[
        -- news & communication
        'news',
        'chats',
        'chat_participants',
        'chat_messages',
        'messages',
        -- AI / assistant content
        'ai_summaries',
        'assistant_messages',
        -- learning progress & results
        'enrollments',
        'quiz_attempts',
        'quiz_attempt_details',
        'quiz_performance_history',
        'student_quiz_history',
        'reviews',
        'payment_requests',
        'video_progress',
        'video_notes',
        'video_note_links',
        'video_note_reactions',
        'video_note_tags',
        'content_progress',
        'content_items',
        'grades',
        'lecture_codes',
        'lecture_progress',
        'lecture_access_logs',
        'lecture_code_attempts',
        'lecture_violations',
        'vocabulary',
        -- gamification / leaderboard
        'leaderboard_entries',
        'leaderboard_cache',
        'student_achievements',
        'achievements',
        'badges',
        'student_badges',
        'gamification_activity',
        'student_mistakes',
        'student_weak_points',
        'student_strengths',
        'student_recommendations',
        'student_analytics',
        -- access codes
        'access_codes',
        'course_access_codes',
        'access_code_verifications',
        -- secret-room extras (secret_room_content & secret_tips stay open for Home)
        'secret_quizzes',
        'secret_flashcards',
        'secret_documents',
        'secret_videos',
        'secret_room_entries',
        -- glossary (glossary panel is hidden for banned users)
        'glossary_terms',
        'glossary_examples',
        'glossary_relations',
        'student_glossary_history',
        'student_details'
    ]
    LOOP
        IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = v_table) THEN
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_table);

            EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'ban_restrict_select_' || v_table, v_table);
            EXECUTE format(
                'CREATE POLICY %I ON public.%I AS RESTRICTIVE FOR SELECT TO authenticated USING %s',
                'ban_restrict_select_' || v_table, v_table, v_predicate
            );
        END IF;
    END LOOP;
END $$;

-- ============================================
-- VERIFICATION
-- ============================================
SELECT policyname, tablename, permissive
FROM pg_policies
WHERE schemaname = 'public'
  AND policyname LIKE 'ban\_restrict\_%'
ORDER BY tablename, policyname;
