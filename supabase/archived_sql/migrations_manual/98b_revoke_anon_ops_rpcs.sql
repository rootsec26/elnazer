-- =====================================================================
-- Migration 98b (batch 2/3): REVOKE anon EXECUTE — bulk notifications,
-- access/lecture/secret-room code generation, payments/enrollments,
-- certificates, analytics, teacher alerts.
--
-- Same verification as 98a: not referenced in any policy/view, not
-- called pre-login, all re-check auth.uid()/role internally.
-- Signatures verbatim from pg_get_function_identity_arguments.
-- =====================================================================

-- Bulk / all-student notifications
REVOKE EXECUTE ON FUNCTION public.send_bulk_notification(uuid[], text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.notify_all_active_students(text, text, text, text, text, uuid, text, text) FROM PUBLIC, anon;

-- Access / lecture / secret-room code generation (admin)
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

-- Payments / enrollments (admin)
REVOKE EXECUTE ON FUNCTION public.review_payment_request(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_enroll_student(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_unenroll_student(uuid, uuid) FROM PUBLIC, anon;

-- Certificates / analytics (admin)
REVOKE EXECUTE ON FUNCTION public.admin_append_profile_certificate(uuid, uuid, text, integer, numeric, timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_platform_analytics() FROM PUBLIC, anon;

-- Teacher alerts (internal/admin flows)
REVOKE EXECUTE ON FUNCTION public.create_teacher_alert(uuid, uuid, text, text, text, text, jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.process_all_student_alerts(uuid) FROM PUBLIC, anon;

-- Re-grant to the roles that legitimately call them.
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO PUBLIC;
