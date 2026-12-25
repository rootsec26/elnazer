-- ============================================
-- UPDATE RLS POLICIES FOR course_videos TABLE
-- Run this in Supabase SQL Editor to support both
-- course-linked videos AND unit-linked videos (course_id = null)
-- ============================================

-- Drop existing policies for course_videos
DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
DROP POLICY IF EXISTS "Only admins can manage course videos" ON public.course_videos;

-- Updated SELECT policy: allows viewing videos that are either:
-- 1. Linked to a published course (existing logic)
-- 2. Linked directly to a unit (course_id IS NULL) with matching secondary_level/unit_name
-- 3. User is admin/super_admin
CREATE POLICY "Course videos viewable with course or unit" ON public.course_videos
    FOR SELECT USING (
        -- Admin/super_admin can see all
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
        OR
        -- Course-linked videos: check course permissions
        (
            course_id IS NOT NULL
            AND EXISTS (
                SELECT 1 FROM public.courses c 
                WHERE c.id = course_videos.course_id 
                AND (c.is_published = true OR c.instructor_id = auth.uid())
            )
        )
        OR
        -- Unit-linked videos (course_id IS NULL): allow viewing if user has access to the unit
        -- For now, allow all authenticated users to view unit-linked videos
        -- You can restrict this further based on your access control logic
        (
            course_id IS NULL
            AND auth.role() = 'authenticated'
        )
    );

-- INSERT policy: Only admins can create videos (both course and unit linked)
CREATE POLICY "Only admins can create course videos" ON public.course_videos
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- UPDATE policy: Only admins can update videos
CREATE POLICY "Only admins can update course videos" ON public.course_videos
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- DELETE policy: Only admins can delete videos
CREATE POLICY "Only admins can delete course videos" ON public.course_videos
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- OPTIONAL: Add index for unit-linked video queries
-- ============================================
CREATE INDEX IF NOT EXISTS idx_course_videos_unit ON public.course_videos(secondary_level, unit_name) WHERE course_id IS NULL;