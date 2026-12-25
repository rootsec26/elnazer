-- =====================================================================
-- Migration 98c (batch 3/3): VERIFICATION — SELECT only, run AFTER
-- 98a + 98b. Every row must show has_exec = false for anon.
-- Also sanity-checks that authenticated + service_role kept EXECUTE.
-- =====================================================================

WITH targets AS (
    SELECT p.oid, p.proname,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'add_admin_by_super_admin','remove_admin_by_super_admin',
        'create_admin_invitation','accept_admin_invitation',
        'request_admin_action_verification','confirm_admin_action',
        'verify_critical_action_confirmation','verify_reauth_required',
        'log_admin_action','log_super_admin_action',
        'generate_admin_totp_secret','verify_totp_code',
        'admin_ban_student','admin_unban_student','admin_lift_ban',
        'ban_student','unban_student','lift_ban','ban_student_for_sharing',
        'get_admin_role','has_admin_permission','get_admin_students_directory',
        'get_all_banned_students','get_all_students_for_selection',
        'send_bulk_notification','notify_all_active_students',
        'generate_access_codes_batch','generate_course_access_codes_batch',
        'generate_lecture_codes','generate_lecture_codes_by_custom_id',
        'generate_secret_room_codes_batch','get_course_access_codes',
        'get_lecture_codes_admin','get_lecture_codes_by_custom_id',
        'delete_secret_room_code','admin_publish_secret_room_quiz',
        'review_payment_request','admin_enroll_student','admin_unenroll_student',
        'admin_append_profile_certificate','get_platform_analytics',
        'create_teacher_alert','process_all_student_alerts'
      )
)
SELECT
    t.proname,
    t.args,
    has_function_privilege('anon', t.oid, 'EXECUTE')          AS anon_exec,      -- expect false
    has_function_privilege('authenticated', t.oid, 'EXECUTE') AS auth_exec,      -- expect true
    has_function_privilege('service_role', t.oid, 'EXECUTE')  AS service_exec    -- expect true
FROM targets t
ORDER BY t.proname;

-- If any anon_exec = true: that function was missed or re-granted —
-- re-run the REVOKE for it. If auth_exec/service_exec = false for a
-- function the app legitimately calls, re-GRANT it specifically.
