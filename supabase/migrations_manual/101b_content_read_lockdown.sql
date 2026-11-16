-- =====================================================================
-- Migration 101b: Content READ lockdown
--
-- ⚠️ DEPLOY ORDER: publish the new frontend FIRST (it uses
--    get_course_content_outline for non-enrolled previews), THEN apply.
--
-- Problem: after 101a removed the ALL-true policies, remaining SELECT
-- policies already gate on has_course_access() for course_files /
-- course_videos / course_summaries. content_items had select_all=true —
-- replaced here with the same access check. Rows with course_id IS NULL
-- stay readable by any authenticated user (unit-level/global content,
-- same as the pre-existing has_access policies allow).
--
-- New RPC get_course_content_outline(course_id): returns title/order/
-- duration/lock state WITHOUT file_url/public_id for users without
-- access — for course-detail previews. Full rows still require
-- has_course_access via the SELECT policies above.
-- =====================================================================

-- content_items: replace world-readable SELECT
DROP POLICY IF EXISTS "content_items_select_all" ON public.content_items;
DROP POLICY IF EXISTS "content_items_select_access" ON public.content_items;
CREATE POLICY "content_items_select_access" ON public.content_items
    FOR SELECT TO authenticated
    USING (
        public.is_admin(auth.uid())
        OR (course_id IS NOT NULL AND public.is_course_instructor(course_id))
        OR (course_id IS NULL AND auth.uid() IS NOT NULL)
        OR (course_id IS NOT NULL AND public.has_course_access(course_id))
    );

-- Ensure course_files / course_videos / course_summaries keep ONLY the
-- access-gated SELECT (defensive: drop any leftover permissive SELECT).
DROP POLICY IF EXISTS "files_select_auth" ON public.course_files;
DROP POLICY IF EXISTS "videos_select_auth" ON public.course_videos;

-- Outline RPC: metadata only, no URLs, for non-enrolled previews.
CREATE OR REPLACE FUNCTION public.get_course_content_outline(p_course_id uuid)
RETURNS TABLE (
    content_type TEXT,
    content_id   UUID,
    title        TEXT,
    order_index  INTEGER,
    duration_seconds INTEGER,
    is_locked    BOOLEAN
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_has_access BOOLEAN;
BEGIN
    v_has_access := public.has_course_access(p_course_id)
                    OR public.is_admin(auth.uid());

    RETURN QUERY
    SELECT 'video'::TEXT, cv.id, cv.title, cv.order_index,
           cv.duration_seconds, NOT v_has_access
    FROM public.course_videos cv
    WHERE cv.course_id = p_course_id
    UNION ALL
    SELECT 'file'::TEXT, cf.id, cf.title, cf.order_index,
           NULL::INTEGER, NOT v_has_access
    FROM public.course_files cf
    WHERE cf.course_id = p_course_id
    ORDER BY order_index NULLS LAST, content_type;
END;
$$;

REVOKE ALL ON FUNCTION public.get_course_content_outline(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_course_content_outline(uuid) TO authenticated, service_role;

-- =====================================================================
-- Frontend files needing update to use the outline RPC for previews
-- (titles/order/lock WITHOUT urls):
--   src/pages/CourseDetailPage.tsx  (~content list / preview sections)
--   src/pages/UnitContentPage.tsx   (~unit content listing)
--   src/pages/LevelPage.tsx         (~level content teasers)
-- Full-content pages keep using direct table reads — RLS gates them.
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP FUNCTION IF EXISTS public.get_course_content_outline(uuid);
-- DROP POLICY IF EXISTS "content_items_select_access" ON public.content_items;
-- CREATE POLICY "content_items_select_all" ON public.content_items FOR SELECT TO public USING (true);
