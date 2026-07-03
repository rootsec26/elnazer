-- ============================================================
-- ADMIN PERMISSIONS - STEP BY STEP
-- Run these commands ONE BY ONE in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- STEP 1: Check if you are already an admin
-- ============================================================
-- Replace 'YOUR_USER_ID' with your actual user ID from auth.users
-- To find your user ID: SELECT * FROM auth.users WHERE email = 'your@email.com';

-- SELECT * FROM public.admins WHERE user_id = 'YOUR_USER_ID_HERE';

-- ============================================================
-- STEP 2: Add yourself as Super Admin (if not already)
-- ============================================================
-- Replace 'YOUR_USER_ID_HERE' with your actual UUID

-- INSERT INTO public.admins (user_id, role) 
-- VALUES ('YOUR_USER_ID_HERE', 'super_admin')
-- ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';

-- ============================================================
-- STEP 3: Create helper functions
-- ============================================================

-- Function 1: Check if user is any type of admin
CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
    );
END;
$$;

-- Function 2: Check if user is super_admin specifically
CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins 
        WHERE user_id = user_uuid 
        AND role = 'super_admin'
    );
END;
$$;

-- ============================================================
-- STEP 4: Fix RLS on admins table
-- ============================================================

-- Enable RLS
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins FORCE ROW LEVEL SECURITY;

-- Drop old policies
DROP POLICY IF EXISTS "Admins are viewable by authenticated users" ON public.admins;
DROP POLICY IF EXISTS "Only super admins can manage admins" ON public.admins;
DROP POLICY IF EXISTS "admins_select" ON public.admins;
DROP POLICY IF EXISTS "admins_insert" ON public.admins;
DROP POLICY IF EXISTS "admins_update" ON public.admins;
DROP POLICY IF EXISTS "admins_delete" ON public.admins;

-- Create simple policy: Anyone can read, only admins can modify
CREATE POLICY "admins_select" ON public.admins
    FOR SELECT 
    TO authenticated 
    USING (true);

CREATE POLICY "admins_insert" ON public.admins
    FOR INSERT 
    TO authenticated 
    WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "admins_update" ON public.admins
    FOR UPDATE 
    TO authenticated 
    USING (public.is_admin(auth.uid()));

CREATE POLICY "admins_delete" ON public.admins
    FOR DELETE 
    TO authenticated 
    USING (public.is_admin(auth.uid()));

-- ============================================================
-- STEP 5: Grant permissions
-- ============================================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO authenticated;

-- ============================================================
-- STEP 6: Verification
-- ============================================================

-- Check all admins
SELECT user_id, role, created_at 
FROM public.admins;

-- Check if functions work (replace with your user ID)
-- SELECT public.is_admin('YOUR_USER_ID_HERE');
-- SELECT public.is_super_admin('YOUR_USER_ID_HERE');

-- ============================================================
-- STEP 7: Add buttons permissions (for summaries, quizzes, etc.)
-- ============================================================

-- Make sure summaries table allows admins to insert
ALTER TABLE IF EXISTS public.summaries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "summaries_insert" ON public.summaries;
DROP POLICY IF EXISTS "summaries_admin_all" ON public.summaries;

CREATE POLICY "summaries_admin_all" ON public.summaries
    FOR ALL 
    TO authenticated 
    USING (
        public.is_admin(auth.uid()) 
        OR user_id = auth.uid()
        OR status = 'approved'
    )
    WITH CHECK (
        public.is_admin(auth.uid()) 
        OR user_id = auth.uid()
    );

-- Make sure quizzes table allows admins
ALTER TABLE IF EXISTS public.quizzes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "quizzes_admin_all" ON public.quizzes;

CREATE POLICY "quizzes_admin_all" ON public.quizzes
    FOR ALL 
    TO authenticated 
    USING (
        public.is_admin(auth.uid()) 
        OR status = 'approved'
    )
    WITH CHECK (public.is_admin(auth.uid()));

-- Make sure courses table allows admins
ALTER TABLE IF EXISTS public.courses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "courses_admin_all" ON public.courses;

CREATE POLICY "courses_admin_all" ON public.courses
    FOR ALL 
    TO authenticated 
    USING (true)
    WITH CHECK (public.is_admin(auth.uid()));

-- ============================================================
-- STEP 8: Final verification
-- ============================================================

SELECT 'Setup Complete!' as message;
SELECT tablename, relrowsecurity as rls_enabled 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('admins', 'summaries', 'quizzes', 'courses');
