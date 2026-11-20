-- Migration 108: server-side secret room access check
--
-- Purpose: the /secret-room and /secret-room/enter pages need a server-side
-- way to know whether the current user already passed the code+password gate.
-- validate_secret_room_access() marks the claimed code with
-- used_by_student_id = auth.uid(), but students cannot SELECT
-- secret_room_codes directly (admin-only RLS), so this SECURITY DEFINER
-- function exposes a boolean check only.
--
-- Safe to run multiple times (CREATE OR REPLACE).

CREATE OR REPLACE FUNCTION public.check_secret_room_access()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.secret_room_codes
        WHERE used_by_student_id = auth.uid()
          AND is_used = true
    );
END;
$$;

REVOKE ALL ON FUNCTION public.check_secret_room_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_secret_room_access() TO authenticated;

-- Rollback:
--   DROP FUNCTION IF EXISTS public.check_secret_room_access();
--   (client falls back to the sessionStorage unlock flag)
