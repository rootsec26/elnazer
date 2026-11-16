-- ROLLBACK for 107c-2_access_codes_lockdown — restores the 16 original
-- policies verbatim from the live pg_policies dump (2026-11-16) and drops
-- the three new admin_all policies. Run inside a transaction.

DROP POLICY IF EXISTS "secret_room_codes_admin_all" ON public.secret_room_codes;
DROP POLICY IF EXISTS "lecture_codes_admin_all" ON public.lecture_codes;
DROP POLICY IF EXISTS "course_access_codes_admin_all" ON public.course_access_codes;

CREATE POLICY "Allow public select for secret codes" ON public.secret_room_codes
    FOR SELECT TO authenticated USING (true);
CREATE POLICY "Students can view own codes" ON public.secret_room_codes
    FOR SELECT TO authenticated USING (student_email = auth.email());
CREATE POLICY "Teachers can manage secret room codes" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (EXISTS ( SELECT 1 FROM admins WHERE ((admins.user_id = auth.uid()) AND (admins.role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'doctor'::text])))));
CREATE POLICY "secret_room_codes_admin_manage" ON public.secret_room_codes
    FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "student_view_own_code" ON public.lecture_codes
    FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Lecture codes: Admin delete" ON public.lecture_codes
    FOR DELETE TO public USING (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Lecture codes: Admin insert" ON public.lecture_codes
    FOR INSERT TO public WITH CHECK (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Lecture codes: Admin read" ON public.lecture_codes
    FOR SELECT TO public USING (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Lecture codes: Admin update" ON public.lecture_codes
    FOR UPDATE TO public USING (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "admin_manage_lecture_codes" ON public.lecture_codes
    FOR ALL TO authenticated
    USING (EXISTS ( SELECT 1 FROM admins WHERE ((admins.user_id = auth.uid()) AND (admins.role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'doctor'::text])))));

CREATE POLICY "Admins full access on course_access_codes" ON public.course_access_codes
    FOR ALL TO authenticated
    USING (EXISTS ( SELECT 1 FROM admins WHERE ((admins.user_id = auth.uid()) AND (admins.role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'doctor'::text])))))
    WITH CHECK (EXISTS ( SELECT 1 FROM admins WHERE ((admins.user_id = auth.uid()) AND (admins.role = ANY (ARRAY['super_admin'::text, 'admin'::text, 'doctor'::text])))));
CREATE POLICY "Course access codes: Admin insert" ON public.course_access_codes
    FOR INSERT TO public WITH CHECK (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Course access codes: Admin read" ON public.course_access_codes
    FOR SELECT TO public USING (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Course access codes: Admin update" ON public.course_access_codes
    FOR UPDATE TO public USING (EXISTS ( SELECT 1 FROM admins a WHERE (a.user_id = auth.uid())));
CREATE POLICY "Students can read unused codes" ON public.course_access_codes
    FOR SELECT TO authenticated USING (is_used = false);
CREATE POLICY "Students can redeem unused codes" ON public.course_access_codes
    FOR UPDATE TO authenticated USING (is_used = false) WITH CHECK (is_used = true);

-- ROLLBACK END
