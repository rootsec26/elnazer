-- =====================================================================
-- Migration 101a-2: instructor write access on unit_* content tables
--
-- 101a left unit_videos/unit_files/unit_vocabulary admin-only because
-- they have no owner column. This adds instructor access via the unit
-- owner chain WITHOUT subqueries inside policies (recursion-safe):
--
--   is_unit_instructor(unit_id): units.uuid_id = auth.uid()'s unit —
--   VERIFIED: units.id is INTEGER while unit_*.unit_id is UUID, so the
--   join key is units.uuid_id (the uuid column), NOT units.id.
--   units.user_id is the creator/owner column (verified exists).
--
-- Policies added alongside the existing admin-only ones (OR logic).
-- Teachers still CANNOT write other teachers' units.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.is_unit_instructor(p_unit_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.units u
        WHERE u.uuid_id = p_unit_id
          AND u.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_unit_instructor(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_unit_instructor(uuid) TO authenticated, service_role;

-- unit_videos / unit_files / unit_vocabulary: instructor-of-unit writes
DROP POLICY IF EXISTS "unit_videos_instructor_write" ON public.unit_videos;
CREATE POLICY "unit_videos_instructor_write" ON public.unit_videos
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id));

DROP POLICY IF EXISTS "unit_files_instructor_write" ON public.unit_files;
CREATE POLICY "unit_files_instructor_write" ON public.unit_files
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id));

DROP POLICY IF EXISTS "unit_vocabulary_instructor_write" ON public.unit_vocabulary;
CREATE POLICY "unit_vocabulary_instructor_write" ON public.unit_vocabulary
    FOR ALL TO authenticated
    USING (public.is_unit_instructor(unit_id))
    WITH CHECK (public.is_unit_instructor(unit_id));

-- unit_announcements already allows created_by = auth.uid() (101a).

-- =====================================================================
-- Manual verification:
--   -- unit owner INSERT/UPDATE/DELETE on own unit's videos/files → OK
--   -- other teacher → denied; admin → OK (admin policy still there)
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP POLICY IF EXISTS "unit_videos_instructor_write" ON public.unit_videos;
-- DROP POLICY IF EXISTS "unit_files_instructor_write" ON public.unit_files;
-- DROP POLICY IF EXISTS "unit_vocabulary_instructor_write" ON public.unit_vocabulary;
-- DROP FUNCTION IF EXISTS public.is_unit_instructor(uuid);
