-- =====================================================================
-- Migration 98: REVOKE EXECUTE from anon/PUBLIC on admin/internal RPCs
--
-- Candidate list verified against the live catalog (audit Q6) and the
-- codebase. Every function below requires auth.uid() (fails closed for
-- anonymous callers) and/or re-checks the caller's admin role internally.
-- None are invoked before login by the frontend or edge functions.
--
-- Mechanism: Postgres grants EXECUTE to PUBLIC by default. We revoke
-- from PUBLIC + anon, then re-grant EXECUTE to authenticated +
-- service_role so:
--   * logged-in users keep working (frontend calls via user JWT),
--   * edge functions using the service key keep working (service_role),
--   * anonymous callers can no longer invoke them at all.
--
-- Signatures below are copied verbatim from pg_get_function_identity_
-- arguments on the live database — do not edit by hand.
--
-- Intentionally NOT included (still executable by anon where needed):
--   validate_secret_room_access, verify_access_code,
--   student_has_secret_room_access, check_rate_limit_database,
--   check_content_access, is_user_banned, is_student_banned,
--   is_ai_user_banned, get_monthly_leaderboard, get_unread_notification_count,
--   create_notification, search_glossary_terms, get_notes_at_timestamp,
--   verify_secret_room_code (migration 93), submit_quiz_attempt,
--   redeem_course_access_code, verify_access_code, sync_profile_ban_status,
--   track_device_and_check_switch, track_logout_and_check_ban,
--   verify_device_fingerprint, verify_5digit_code, is_2fa_verification_needed,
--   verify_password_and_enable_2fa, enable_2fa, disable_2fa,
--   submit_secret_room_quiz, admin_student_* (migration 91 set),
--   issue_certificate / secret_room_quiz RPCs (migrations 70/71).
-- =====================================================================

-- ---- Admin management / invitations ----
REVOKE EXECUTE ON FUNCTION public.add_admin_by_super_admin(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_admin_by_super_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_admin_invitation(text, text, jsonb, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.accept_admin_invitation(text, uuid) FROM PUBLIC, anon;

-- ---- Admin action verification / audit ----
REVOKE EXECUTE ON FUNCTION public.request_admin_action_verification(uuid, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_critical_action_confirmation(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_reauth_required(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_admin_action(uuid, text, text, text, text, uuid, text, jsonb, jsonb, text, inet, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_super_admin_action(text, text, uuid, jsonb, jsonb) FROM PUBLIC, anon;

-- ---- 2FA / TOTP (admin) ----
REVOKE EXECUTE ON FUNCTION public.generate_admin_totp_secret(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_totp_code(uuid, text) FROM PUBLIC, anon;

-- ---- Ban management ----
REVOKE EXECUTE ON FUNCTION public.admin_ban_student(uuid, text, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_unban_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ban_student(uuid, text, integer, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.unban_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.lift_ban(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_all_banned_students() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_students_directory() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_all_students_for_selection() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) FROM PUBLIC, anon;

-- ---- Notifications (admin/bulk) ----
REVOKE EXECUTE ON FUNCTION public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.notify_all_active_students(text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon;

-- ---- Access / lecture / secret-room code generation (admin) ----
REVOKE EXECUTE ON FUNCTION public.generate_access_codes_batch(text, text, text, text, text[], integer, integer, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.generate_course_access_codes_batch(uuid, integer, timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.generate_lecture_codes(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.generate_lecture_codes_by_custom_id(text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.generate_secret_room_codes_batch(text[], integer, integer, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_course_access_codes(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_lecture_codes_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_lecture_codes_by_custom_id(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.delete_secret_room_code(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_publish_secret_room_quiz(text, text, jsonb, text, integer, text) FROM PUBLIC, anon;

-- ---- Payments / enrollments (admin) ----
REVOKE EXECUTE ON FUNCTION public.review_payment_request(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_enroll_student(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_unenroll_student(uuid, uuid) FROM PUBLIC, anon;

-- ---- Certificates / analytics (admin) ----
REVOKE EXECUTE ON FUNCTION public.admin_append_profile_certificate(uuid, uuid, text, integer, numeric, timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_platform_analytics() FROM PUBLIC, anon;

-- ---- Teacher alerts (internal/admin flows) ----
REVOKE EXECUTE ON FUNCTION public.create_teacher_alert(uuid, uuid, text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.process_all_student_alerts(uuid) FROM PUBLIC, anon;

-- Re-grant to roles that legitimately call them.
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO PUBLIC;
-- (restores the Postgres default: EXECUTE for PUBLIC)
