-- Migration 47: Fix secret_room_codes RLS permission error on auth.users
-- Root cause: The "Students can view own codes" policy subqueried auth.users,
-- which fails for client-side authenticated users who lack SELECT on auth schema.
-- Fix: replace with auth.email() (built-in Supabase function, reads from JWT).

-- 1. Fix Student SELECT policy — replace auth.users subquery with auth.email()
DROP POLICY IF EXISTS "Students can view own codes" ON public.secret_room_codes;
CREATE POLICY "Students can view own codes" ON public.secret_room_codes
    FOR SELECT TO authenticated
    USING (student_email = auth.email());

-- 2. Recreate admin policy (no change, just cleanup for consistency)
DROP POLICY IF EXISTS "Teachers can manage secret room codes" ON public.secret_room_codes;
CREATE POLICY "Teachers can manage secret room codes" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid() AND role IN ('super_admin', 'admin', 'doctor'))
    );

-- 3. RPC for admin delete (bypasses any remaining RLS edge cases via SECURITY DEFINER)
DROP FUNCTION IF EXISTS public.delete_secret_room_code(UUID);
CREATE OR REPLACE FUNCTION public.delete_secret_room_code(p_code_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_role TEXT;
BEGIN
    -- Verify caller is admin
    SELECT role INTO v_admin_role FROM public.admins WHERE user_id = auth.uid();
    IF v_admin_role IS NULL OR v_admin_role NOT IN ('super_admin', 'admin', 'doctor') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Not authorized');
    END IF;

    DELETE FROM public.secret_room_codes WHERE id = p_code_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Code not found');
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_secret_room_code(UUID) TO authenticated;
