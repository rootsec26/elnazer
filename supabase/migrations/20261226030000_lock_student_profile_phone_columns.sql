-- ============================================================
-- Lock verification phone columns on public.student_profiles
--
-- student_phone / parent_phone are verification credentials managed
-- only by the activation flow (submit_student_verification RPC) and
-- admins. Until now the table-level "Users can update own profile"
-- policy + GRANT UPDATE let any student rewrite both numbers via a
-- direct client UPDATE.
--
-- Postgres column privileges are additive, so the table-level UPDATE
-- must be revoked first and then re-granted per safe column. INSERT is
-- revoked entirely: nothing client-side inserts into this table (the
-- signup trigger is SECURITY DEFINER and unaffected), and the NOT NULL
-- phone columns would force a phone value anyway.
--
-- student_activation_profiles needs no change: it has no write
-- policies/grants for authenticated — all writes go through
-- SECURITY DEFINER RPCs. profiles.phone is already outside the
-- column-level UPDATE allowlist (migration 69a).
-- ============================================================

REVOKE INSERT, UPDATE ON public.student_profiles FROM authenticated;
REVOKE INSERT, UPDATE ON public.student_profiles FROM anon;

-- Students may still update non-sensitive profile fields on their own
-- row (RLS "Users can update own profile" still scopes auth.uid() = user_id).
GRANT UPDATE (first_name, last_name, academic_level, secondary_level)
  ON public.student_profiles TO authenticated;
