-- ============================================
-- UPDATE RLS POLICIES FOR course_files TABLE
-- Run this in Supabase SQL Editor to support both
-- course-linked files AND unit-linked files (course_id = null)
-- ============================================

-- Drop existing policies for course_files
DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
DROP POLICY IF EXISTS "Only admins can manage course files" ON public.course_files;

-- Updated SELECT policy: allows viewing files that are either:
-- 1. Linked to a published course (existing logic)
-- 2. Linked directly to a unit (course_id IS NULL) with matching secondary_level/unit_name
-- 3. User is admin/super_admin
CREATE POLICY "Course files viewable with course or unit" ON public.course_files
    FOR SELECT USING (
        -- Admin/super_admin can see all
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
        OR
        -- Course-linked files: check course permissions
        (
            course_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.courses c 
                WHERE c.id = course_files.course_id 
                AND (c.is_published = true OR c.instructor_id = auth.uid())
            )
        )
        OR
        -- Unit-linked files (course_id IS NULL): allow viewing if user has access to the unit
        -- For now, allow all authenticated users to view unit-linked files
        -- You can restrict this further based on your access control logic
        (
            course_id IS NULL
            AND auth.role() = 'authenticated'
        )
    );

-- INSERT policy: Only admins can create files (both course and unit linked)
CREATE POLICY "Only admins can create course files" ON public.course_files
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- UPDATE policy: Only admins can update files
CREATE POLICY "Only admins can update course files" ON public.course_files
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- DELETE policy: Only admins can delete files
CREATE POLICY "Only admins can delete course files" ON public.course_files
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- OPTIONAL: Add index for unit-linked file queries
-- ============================================
CREATE INDEX IF NOT EXISTS idx_course_files_unit ON public.course_files(secondary_level, unit_name) WHERE course_id IS NULL;