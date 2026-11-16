-- ROLLBACK for 107c_metadata_role_policies — regenerated 2026-11-16 from live catalog (defs: _db_snapshot/function_defs_raw.txt; policies/proacl: live SELECT).
-- Run inside a transaction.

DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes;
DROP POLICY IF EXISTS "news_delete_admin_only" ON public.news;
DROP POLICY IF EXISTS "unit_vocabulary_admin_write" ON public.unit_vocabulary;
CREATE POLICY "Admins can manage secret room codes" ON public.secret_room_codes
    FOR ALL
    TO authenticated
    USING (((EXISTS ( SELECT 1
   FROM admins
  WHERE (admins.user_id = auth.uid()))) OR (EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((COALESCE((users.raw_user_meta_data ->> 'admin_role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_user_meta_data ->> 'role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_app_meta_data ->> 'admin_role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text])) OR (COALESCE((users.raw_app_meta_data ->> 'role'::text), ''::text) = ANY (ARRAY['admin'::text, 'super_admin'::text, 'doctor'::text, 'viewer'::text]))))))));
CREATE POLICY "Allow all actions for admins" ON public.secret_room_codes
    FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);
CREATE POLICY "news_delete_admin_and_super_only" ON public.news
    FOR DELETE
    TO authenticated
    USING ((EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND (((users.raw_app_meta_data ->> 'role'::text) = ANY (ARRAY['admin'::text, 'super-admin'::text, 'super_admin'::text])) OR ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['admin'::text, 'super-admin'::text, 'super_admin'::text])))))));
CREATE POLICY "Teachers can manage vocabulary" ON public.unit_vocabulary
    FOR ALL
    TO public
    USING ((EXISTS ( SELECT 1
   FROM auth.users
  WHERE ((users.id = auth.uid()) AND ((users.raw_user_meta_data ->> 'role'::text) = ANY (ARRAY['teacher'::text, 'admin'::text]))))));

-- ROLLBACK END
