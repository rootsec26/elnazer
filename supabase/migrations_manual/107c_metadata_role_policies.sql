-- =====================================================================
-- Migration 107c: remove remaining raw_user_meta_data role-trust policies
--
-- pg_policies sweep found policies still authorizing via
-- raw_user_meta_data->>'role' — CLIENT-WRITABLE via
-- supabase.auth.updateUser({data:{role:'teacher'|'admin'}}) → privesc:
--
--   secret_room_codes."Admins can manage secret room codes" (ALL)
--   news."news_delete_admin_and_super_only"               (DELETE)
--   unit_vocabulary."Teachers can manage vocabulary"      (ALL)
--     (unit_vocabulary has NO owner column → admin-only writes)
--
-- Replaced with is_admin() / created_by ownership. Admin Realtime and
-- admin panels keep working (is_admin reads admins table).
-- =====================================================================

-- secret_room_codes: admin manage via admins table only.
-- ALSO drop "Allow all actions for admins" — despite the name it is
-- FOR ALL ... USING(true) WITH CHECK(true): every authenticated user
-- gets full write access (verified live in dry-run: student INSERT ok).
DROP POLICY IF EXISTS "Admins can manage secret room codes" ON public.secret_room_codes;
DROP POLICY IF EXISTS "Allow all actions for admins" ON public.secret_room_codes;
DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes;
CREATE POLICY "secret_room_codes_admin_manage" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- news: delete restricted to admin (created_by kept for owner edits
-- only if an UPDATE policy exists — none found metadata-based for update)
DROP POLICY IF EXISTS "news_delete_admin_and_super_only" ON public.news;
DROP POLICY IF EXISTS "news_delete_admin_only" ON public.news;
CREATE POLICY "news_delete_admin_only" ON public.news
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()));

-- unit_vocabulary: no owner column → admin-only writes
DROP POLICY IF EXISTS "Teachers can manage vocabulary" ON public.unit_vocabulary;
DROP POLICY IF EXISTS "unit_vocabulary_admin_write" ON public.unit_vocabulary;
CREATE POLICY "unit_vocabulary_admin_write" ON public.unit_vocabulary
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- =====================================================================
-- Manual verification:
--   -- set user_metadata.role='admin' via auth.updateUser → still cannot
--   --   manage secret_room_codes / delete news / write unit_vocabulary
--   -- real admin → everything works
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- Recreate the three original policies with their previous
-- raw_user_meta_data expressions (see pg_policies dump / earlier audit).
