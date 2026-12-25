-- =====================================================================
-- Migration 98a (batch 1/3): REVOKE anon EXECUTE — admin management,
-- invitations, action verification, 2FA, ban management, admin reads.
--
-- Verified safe:
--   * No function in this batch is referenced inside any RLS policy or
--     view (checked pg_policies + pg_get_viewdef on live catalog).
--   * None are called before login by frontend or edge functions.
--   * All re-check auth.uid()/role internally — anon calls fail closed.
--
-- Signatures copied verbatim from pg_get_function_identity_arguments.
-- =====================================================================

-- Admin management / invitations
REVOKE EXECUTE ON FUNCTION public.add_admin_by_super_admin(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_admin_by_super_admin(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_admin_invitation(text, text, jsonb, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.accept_admin_invitation(text, uuid) FROM PUBLIC, anon;

-- Admin action verification / audit
REVOKE EXECUTE ON FUNCTION public.request_admin_action_verification(uuid, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_critical_action_confirmation(text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_reauth_required(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_admin_action(uuid, text, text, text, text, uuid, text, jsonb, jsonb, text, inet, text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.log_super_admin_action(text, text, uuid, jsonb, jsonb) FROM PUBLIC, anon;

-- 2FA / TOTP (admin)
REVOKE EXECUTE ON FUNCTION public.generate_admin_totp_secret(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_totp_code(uuid, text) FROM PUBLIC, anon;

-- Ban management
REVOKE EXECUTE ON FUNCTION public.admin_ban_student(uuid, text, text, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_unban_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ban_student(uuid, text, integer, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.unban_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.lift_ban(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.ban_student_for_sharing(uuid, uuid, text, uuid, text, text) FROM PUBLIC, anon;

-- Admin directory / role reads
REVOKE EXECUTE ON FUNCTION public.get_admin_role(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_admin_permission(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_admin_students_directory() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_all_banned_students() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_all_students_for_selection() FROM PUBLIC, anon;

-- Re-grant to the roles that legitimately call them.
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO PUBLIC;
