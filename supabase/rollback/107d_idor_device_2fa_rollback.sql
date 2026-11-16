-- ROLLBACK for 107d_idor_device_2fa — GENERATED from _db_snapshot (live SELECT dump).
-- VERIFY against live before running: defs/policies may have drifted since snapshot.
-- Run inside a transaction; review output. Generated: 2026-11-16T05:34:10.995Z

ALTER FUNCTION public.track_device_and_check_switch__internal RENAME TO track_device_and_check_switch; -- restore original name
-- then DROP the wrapper public.track_device_and_check_switch(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.track_logout_and_check_ban__internal RENAME TO track_logout_and_check_ban; -- restore original name
-- then DROP the wrapper public.track_logout_and_check_ban(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.enable_2fa__internal RENAME TO enable_2fa; -- restore original name
-- then DROP the wrapper public.enable_2fa(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.disable_2fa__internal RENAME TO disable_2fa; -- restore original name
-- then DROP the wrapper public.disable_2fa(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.generate_new_2fa_code__internal RENAME TO generate_new_2fa_code; -- restore original name
-- then DROP the wrapper public.generate_new_2fa_code(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.is_2fa_verification_needed__internal RENAME TO is_2fa_verification_needed; -- restore original name
-- then DROP the wrapper public.is_2fa_verification_needed(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.logout_device__internal RENAME TO logout_device; -- restore original name
-- then DROP the wrapper public.logout_device(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.register_device_fingerprint__internal RENAME TO register_device_fingerprint; -- restore original name
-- then DROP the wrapper public.register_device_fingerprint(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.revoke_device_trust__internal RENAME TO revoke_device_trust; -- restore original name
-- then DROP the wrapper public.revoke_device_trust(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.trust_device__internal RENAME TO trust_device; -- restore original name
-- then DROP the wrapper public.trust_device(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.verify_5digit_code__internal RENAME TO verify_5digit_code; -- restore original name
-- then DROP the wrapper public.verify_5digit_code(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.check_session_valid__internal RENAME TO check_session_valid; -- restore original name
-- then DROP the wrapper public.check_session_valid(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.enforce_critical_action_security__internal RENAME TO enforce_critical_action_security; -- restore original name
-- then DROP the wrapper public.enforce_critical_action_security(...) created by the migration, and re-GRANT per original ACL
ALTER FUNCTION public.enforce_single_device_login__internal RENAME TO enforce_single_device_login; -- restore original name
-- then DROP the wrapper public.enforce_single_device_login(...) created by the migration, and re-GRANT per original ACL

-- NOTE: Rename __internal back + DROP wrapper + restore grants (see migration header).

-- ROLLBACK END