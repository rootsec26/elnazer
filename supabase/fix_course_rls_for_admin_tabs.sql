-- ============================================================
-- FIX: Ensure course_videos, course_files, and content_items RLS allows admin SELECT
-- Run this in Supabase SQL Editor if Manage Videos/Files tabs show empty
-- ============================================================

-- ============================================================
-- 1. course_videos: Drop ALL existing SELECT policies and create admin-only
-- ============================================================

-- Drop all known SELECT policy variants
DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
DROP POLICY IF EXISTS "Course videos viewable with course or unit" ON public.course_videos;
DROP POLICY IF EXISTS "Course videos viewable by academic level" ON public.course_videos;
DROP POLICY IF EXISTS "Allow authenticated read course_videos" ON public.course_videos;
DROP POLICY IF EXISTS "Allow admins to view all course_videos" ON public.course_videos;

-- Admin-only SELECT policy: only super_admin and admin roles can view ALL videos
CREATE POLICY "Allow admins to view all course_videos" ON public.course_videos
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================
-- 2. course_files: Drop ALL existing SELECT policies and create admin-only
-- ============================================================

-- Drop all known SELECT policy variants
DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
DROP POLICY IF EXISTS "Course files viewable with course or unit" ON public.course_files;
DROP POLICY IF EXISTS "Course files viewable by academic level" ON public.course_files;
DROP POLICY IF EXISTS "Allow authenticated read course_files" ON public.course_files;
DROP POLICY IF EXISTS "Allow admins to view all course_files" ON public.course_files;

-- Admin-only SELECT policy: only super_admin and admin roles can view ALL files
CREATE POLICY "Allow admins to view all course_files" ON public.course_files
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================
-- 3. content_items: Drop ALL existing SELECT policies and create admin-only
-- ============================================================

-- Drop all known SELECT policy variants
DROP POLICY IF EXISTS "Content items viewable with course" ON public.content_items;
DROP POLICY IF EXISTS "Content items viewable by unit" ON public.content_items;
DROP POLICY IF EXISTS "Allow authenticated read content_items" ON public.content_items;
DROP POLICY IF EXISTS "Allow admins to view all content_items" ON public.content_items;

-- Admin-only SELECT policy: only super_admin and admin roles can view ALL content items
CREATE POLICY "Allow admins to view all content_items" ON public.content_items
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================
-- 4. Verification
-- ============================================================

SELECT
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename IN ('course_videos', 'course_files', 'content_items')
AND cmd = 'SELECT'
ORDER BY tablename, policyname;

SELECT 'RLS policies fixed! Only admins can view all videos/files/content.' AS status;
