-- ============================================================
-- PROTECT ADMIN ACCOUNTS - Prevent deletion of admin/super_admin accounts
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Create function to check if user is protected admin
CREATE OR REPLACE FUNCTION public.is_protected_admin(admin_user_id UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = admin_user_id 
        AND role IN ('super_admin', 'admin')
    );
END;
$$;

-- 2. Create trigger function to prevent admin deletion
CREATE OR REPLACE FUNCTION public.prevent_admin_deletion()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Check if the admin being deleted is a super_admin or admin
    IF EXISTS (
        SELECT 1 FROM public.admins 
        WHERE id = OLD.id 
        AND role IN ('super_admin', 'admin')
    ) THEN
        -- Only allow deletion if the user doing it is a super_admin
        -- and it's not themselves
        IF NOT EXISTS (
            SELECT 1 FROM public.admins 
            WHERE user_id = auth.uid() 
            AND role = 'super_admin'
        ) OR OLD.user_id = auth.uid() THEN
            RAISE EXCEPTION 'Cannot delete admin or super_admin accounts. Only super admins can delete other admins, and you cannot delete yourself.';
        END IF;
    END IF;
    
    RETURN OLD;
END;
$$;

-- 3. Drop existing trigger if exists
DROP TRIGGER IF EXISTS prevent_admin_deletion_trigger ON public.admins;

-- 4. Create trigger to prevent admin deletion
CREATE TRIGGER prevent_admin_deletion_trigger
    BEFORE DELETE ON public.admins
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_admin_deletion();

-- 5. Add RLS policy to prevent deletion via API
DROP POLICY IF EXISTS "admins_delete_protected" ON public.admins;

CREATE POLICY "admins_delete_protected" ON public.admins
    FOR DELETE 
    TO authenticated 
    USING (
        -- Allow deletion only if:
        -- 1. The user is a super_admin
        -- 2. The admin being deleted is NOT a super_admin or admin (i.e., only viewer/doctor)
        -- 3. The admin is not deleting themselves
        public.is_super_admin(auth.uid()) 
        AND NOT public.is_protected_admin(user_id)
        AND user_id != auth.uid()
    );

-- 6. Update existing admins policies to ensure proper protection
DROP POLICY IF EXISTS "admins_select" ON public.admins;
DROP POLICY IF EXISTS "admins_insert" ON public.admins;
DROP POLICY IF EXISTS "admins_update" ON public.admins;

-- Super admins and admins can view all admins
CREATE POLICY "admins_select" ON public.admins
    FOR SELECT 
    TO authenticated 
    USING (
        public.is_admin(auth.uid()) 
        OR auth.uid() = user_id
    );

-- Only super admins can insert new admins
CREATE POLICY "admins_insert" ON public.admins
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_super_admin(auth.uid()));

-- Only super admins can update admin roles
CREATE POLICY "admins_update" ON public.admins
    FOR UPDATE 
    TO authenticated 
    USING (public.is_super_admin(auth.uid()))
    WITH CHECK (public.is_super_admin(auth.uid()));

-- 7. Ensure RLS is enabled and forced
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins FORCE ROW LEVEL SECURITY;

-- 8. Grant necessary permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO authenticated;

-- 9. Verify setup
SELECT 
    'Admin protection enabled' as status,
    (SELECT COUNT(*) FROM public.admins WHERE role = 'super_admin') as super_admin_count,
    (SELECT COUNT(*) FROM public.admins WHERE role = 'admin') as admin_count,
    (SELECT COUNT(*) FROM public.admins WHERE role = 'doctor') as doctor_count,
    (SELECT COUNT(*) FROM public.admins WHERE role = 'viewer') as viewer_count;

-- 10. Test the protection (this should work - checking if functions exist)
SELECT 
    public.is_protected_admin('6e026496-7792-4481-ad07-afc5527311fd') as is_current_user_protected,
    public.is_super_admin('6e026496-7792-4481-ad07-afc5527311fd') as is_current_user_super_admin;

-- ============================================================
-- NOTES:
-- - Super admins CANNOT delete themselves
-- - Super admins CAN delete viewer and doctor roles only
-- - Super admins CANNOT delete other super admins or regular admins
-- - Only the database owner can manually delete via SQL if needed
-- ============================================================
