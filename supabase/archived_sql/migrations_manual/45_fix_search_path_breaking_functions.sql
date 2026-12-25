-- ============================================
-- SECURITY FIX MIGRATION 45 (CORRECTED)
-- Safely revert search_path on functions
-- Uses pg_proc to check exact signatures before altering
-- ============================================

-- Helper function to safely alter search_path for any function
CREATE OR REPLACE FUNCTION public.safe_reset_search_path(
    p_schema TEXT,
    p_func_name TEXT,
    p_args TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_full_args TEXT;
BEGIN
    -- If args not provided, find all overloads
    IF p_args IS NULL THEN
        -- Reset ALL overloads of this function
        FOR v_full_args IN
            SELECT pg_catalog.pg_get_function_arguments(p.oid)
            FROM pg_catalog.pg_proc p
            JOIN pg_catalog.pg_namespace n ON p.pronamespace = n.oid
            WHERE n.nspname = p_schema
              AND p.proname = p_func_name
        LOOP
            BEGIN
                EXECUTE format(
                    'ALTER FUNCTION %I.%I(%s) RESET search_path',
                    p_schema, p_func_name, v_full_args
                );
            EXCEPTION WHEN OTHERS THEN
                RAISE NOTICE 'Could not reset search_path for %s(%s): %', p_func_name, v_full_args, SQLERRM;
            END;
        END LOOP;
        RETURN TRUE;
    ELSE
        -- Reset specific overload
        BEGIN
            EXECUTE format(
                'ALTER FUNCTION %I.%I(%s) RESET search_path',
                p_schema, p_func_name, p_args
            );
            RETURN TRUE;
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Could not reset search_path for %s(%s): %', p_func_name, p_args, SQLERRM;
            RETURN FALSE;
        END;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Reset search_path on ALL SECURITY DEFINER functions
-- that were patched in migration 43
-- ============================================

-- Auth functions
SELECT public.safe_reset_search_path('public', 'handle_new_user');
SELECT public.safe_reset_search_path('public', 'check_student_ban_status');
SELECT public.safe_reset_search_path('public', 'get_user_initial_data');
SELECT public.safe_reset_search_path('public', 'update_password_history');
SELECT public.safe_reset_search_path('public', 'check_password_reuse');
SELECT public.safe_reset_search_path('public', 'set_updated_at');

-- Admin functions
SELECT public.safe_reset_search_path('public', 'admin_ban_student');
SELECT public.safe_reset_search_path('public', 'admin_unban_student');
SELECT public.safe_reset_search_path('public', 'is_super_admin');
SELECT public.safe_reset_search_path('public', 'is_admin');
SELECT public.safe_reset_search_path('public', 'has_admin_permission');
SELECT public.safe_reset_search_path('public', 'can_manage_table');

-- Gamification functions
SELECT public.safe_reset_search_path('public', 'add_student_xp');
SELECT public.safe_reset_search_path('public', 'get_student_xp_stats');
SELECT public.safe_reset_search_path('public', 'get_student_achievements');
SELECT public.safe_reset_search_path('public', 'get_leaderboard');
SELECT public.safe_reset_search_path('public', 'get_xp_history');
SELECT public.safe_reset_search_path('public', 'get_streak_calendar');
SELECT public.safe_reset_search_path('public', 'get_monthly_leaderboard_v2');
SELECT public.safe_reset_search_path('public', 'get_student_rank_in_month');
SELECT public.safe_reset_search_path('public', 'get_monthly_stats');

-- Video/Glossary functions
SELECT public.safe_reset_search_path('public', 'get_video_notes');
SELECT public.safe_reset_search_path('public', 'create_video_note');
SELECT public.safe_reset_search_path('public', 'update_video_note');
SELECT public.safe_reset_search_path('public', 'delete_video_note');
SELECT public.safe_reset_search_path('public', 'get_video_notes_stats');
SELECT public.safe_reset_search_path('public', 'get_glossary_terms');
SELECT public.safe_reset_search_path('public', 'search_glossary_terms');
SELECT public.safe_reset_search_path('public', 'record_glossary_interaction');
SELECT public.safe_reset_search_path('public', 'get_glossary_stats');

-- Quiz performance functions
SELECT public.safe_reset_search_path('public', 'get_quiz_performance');
SELECT public.safe_reset_search_path('public', 'get_student_quiz_history');
SELECT public.safe_reset_search_path('public', 'get_subject_performance');
SELECT public.safe_reset_search_path('public', 'get_weak_areas');
SELECT public.safe_reset_search_path('public', 'get_improvement_trend');
SELECT public.safe_reset_search_path('public', 'get_quiz_analytics');

-- Content progress functions
SELECT public.safe_reset_search_path('public', 'update_content_progress');
SELECT public.safe_reset_search_path('public', 'check_content_access');

-- Access code functions
SELECT public.safe_reset_search_path('public', 'generate_access_code');
SELECT public.safe_reset_search_path('public', 'redeem_access_code');
SELECT public.safe_reset_search_path('public', 'validate_access_code');
SELECT public.safe_reset_search_path('public', 'deactivate_access_code');
SELECT public.safe_reset_search_path('public', 'get_course_access_codes');
SELECT public.safe_reset_search_path('public', 'get_access_code_stats');
SELECT public.safe_reset_search_path('public', 'cleanup_expired_access_codes');
SELECT public.safe_reset_search_path('public', 'redeem_course_access_code');

-- Lecture code functions
SELECT public.safe_reset_search_path('public', 'generate_lecture_codes_by_custom_id');
SELECT public.safe_reset_search_path('public', 'generate_lecture_codes');
SELECT public.safe_reset_search_path('public', 'get_lecture_codes_by_custom_id');
SELECT public.safe_reset_search_path('public', 'get_lecture_codes_admin');
SELECT public.safe_reset_search_path('public', 'record_lecture_code_attempt');

-- Secret room functions
SELECT public.safe_reset_search_path('public', 'generate_secret_room_code');
SELECT public.safe_reset_search_path('public', 'verify_secret_room_code');
SELECT public.safe_reset_search_path('public', 'get_student_secret_codes');
SELECT public.safe_reset_search_path('public', 'deactivate_secret_room_code');
SELECT public.safe_reset_search_path('public', 'get_secret_room_analytics');
SELECT public.safe_reset_search_path('public', 'cleanup_expired_secret_codes');
SELECT public.safe_reset_search_path('public', 'update_secret_room_code');
SELECT public.safe_reset_search_path('public', 'toggle_secret_room_code_active');

-- Security functions
SELECT public.safe_reset_search_path('public', 'detect_device_switch');
SELECT public.safe_reset_search_path('public', 'get_device_info');
SELECT public.safe_reset_search_path('public', 'flag_suspicious_activity');
SELECT public.safe_reset_search_path('public', 'get_security_alerts');
SELECT public.safe_reset_search_path('public', 'check_session_validity');
SELECT public.safe_reset_search_path('public', 'log_security_event');
SELECT public.safe_reset_search_path('public', 'cleanup_old_security_data');

-- 2FA functions (may not exist in all databases)
SELECT public.safe_reset_search_path('public', 'enable_2fa');
SELECT public.safe_reset_search_path('public', 'verify_2fa');
SELECT public.safe_reset_search_path('public', 'disable_2fa');
SELECT public.safe_reset_search_path('public', 'get_2fa_status');
SELECT public.safe_reset_search_path('public', 'verify_backup_code');
SELECT public.safe_reset_search_path('public', 'generate_backup_codes');
SELECT public.safe_reset_search_path('public', 'get_2fa_settings');
SELECT public.safe_reset_search_path('public', 'is_2fa_enabled');
SELECT public.safe_reset_search_path('public', 'verify_2fa_for_enable');
SELECT public.safe_reset_search_path('public', 'record_login_attempt');
SELECT public.safe_reset_search_path('public', 'check_login_rate_limit');
SELECT public.safe_reset_search_path('public', 'get_login_history');
SELECT public.safe_reset_search_path('public', 'add_verified_device');
SELECT public.safe_reset_search_path('public', 'get_verified_devices');
SELECT public.safe_reset_search_path('public', 'remove_verified_device');
SELECT public.safe_reset_search_path('public', 'verify_device');

-- Student analytics functions
SELECT public.safe_reset_search_path('public', 'track_student_activity');
SELECT public.safe_reset_search_path('public', 'get_student_analytics');
SELECT public.safe_reset_search_path('public', 'get_student_activity_summary');
SELECT public.safe_reset_search_path('public', 'get_student_heatmap');
SELECT public.safe_reset_search_path('public', 'get_student_streak');
SELECT public.safe_reset_search_path('public', 'get_student_ranking');
SELECT public.safe_reset_search_path('public', 'update_daily_analytics');
SELECT public.safe_reset_search_path('public', 'cleanup_old_analytics');

-- Video recommendations
SELECT public.safe_reset_search_path('public', 'get_personalized_recommendations');
SELECT public.safe_reset_search_path('public', 'get_trending_videos');
SELECT public.safe_reset_search_path('public', 'get_collaborative_recommendations');
SELECT public.safe_reset_search_path('public', 'get_boosted_videos');
SELECT public.safe_reset_search_path('public', 'record_video_interaction');
SELECT public.safe_reset_search_path('public', 'cleanup_old_interactions');
SELECT public.safe_reset_search_path('public', 'update_video_boost_scores');

-- CDN/Protection functions
SELECT public.safe_reset_search_path('public', 'generate_signed_url');
SELECT public.safe_reset_search_path('public', 'log_cdn_access');
SELECT public.safe_reset_search_path('public', 'get_cdn_analytics');
SELECT public.safe_reset_search_path('public', 'get_student_viewing_status');
SELECT public.safe_reset_search_path('public', 'check_device_limit');

-- Admin management functions
SELECT public.safe_reset_search_path('public', 'accept_admin_invitation');
SELECT public.safe_reset_search_path('public', 'create_admin_invitation');

-- Misc functions
SELECT public.safe_reset_search_path('public', 'sync_profile_ban_status');
SELECT public.safe_reset_search_path('public', 'cleanup_old_password_history');
SELECT public.safe_reset_search_path('public', 'cleanup_expired_admin_sessions');
SELECT public.safe_reset_search_path('public', 'purge_old_audit_logs');
SELECT public.safe_reset_search_path('public', 'cleanup_old_rate_limits');

-- ============================================
-- Drop the helper function
-- ============================================
DROP FUNCTION public.safe_reset_search_path;

-- ============================================
-- LOG
-- ============================================
DO $$ BEGIN
    INSERT INTO public.system_logs (level, message, metadata, created_at)
    VALUES (
        'warning',
        'Migration 45 (corrected) applied - safely reverted search_path on all functions',
        jsonb_build_object(
            'description', 'Reset search_path on all SECURITY DEFINER functions using pg_proc signature lookup',
            'reason', 'Functions with search_path = pg_catalog, public cannot access public schema tables via PostgREST'
        ),
        NOW()
    );
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
