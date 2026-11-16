-- DRY-RUN 107c_metadata_role_policies — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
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
-- gets full write access (verified live: student INSERT succeeded).
DROP POLICY IF EXISTS "Admins can manage secret room codes" ON public.secret_room_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "Allow all actions for admins" ON public.secret_room_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes$mig$;
  EXECUTE $mig$CREATE POLICY "secret_room_codes_admin_manage" ON public.secret_room_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()))$mig$;
  EXECUTE $mig$-- news: delete restricted to admin (created_by kept for owner edits
-- only if an UPDATE policy exists — none found metadata-based for update)
DROP POLICY IF EXISTS "news_delete_admin_and_super_only" ON public.news$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "news_delete_admin_only" ON public.news$mig$;
  EXECUTE $mig$CREATE POLICY "news_delete_admin_only" ON public.news
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()))$mig$;
  EXECUTE $mig$-- unit_vocabulary: no owner column → admin-only writes
DROP POLICY IF EXISTS "Teachers can manage vocabulary" ON public.unit_vocabulary$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "unit_vocabulary_admin_write" ON public.unit_vocabulary$mig$;
  EXECUTE $mig$CREATE POLICY "unit_vocabulary_admin_write" ON public.unit_vocabulary
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()))$mig$;
  

  EXECUTE 'RESET ROLE';
  -- seed a temp news row (postgres) so admin DELETE probe is meaningful
  INSERT INTO public.news(title,content,is_active) VALUES('dryrun-probe','dryrun-probe',true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN INSERT INTO public.secret_room_codes(code) VALUES('PROBE-STU'); v_report:=v_report||'S1 secret_room_codes insert NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S1 secret_room_codes denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN DELETE FROM public.news WHERE title='dryrun-probe'; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S2 news delete rows=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS (no rows deleted)' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S2 news delete denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN INSERT INTO public.unit_vocabulary(unit_id,word,meaning_arabic) SELECT unit_id,'probe','probe' FROM public.unit_vocabulary LIMIT 1; v_report:=v_report||'S3 vocab insert NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S3 vocab insert denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN UPDATE public.unit_vocabulary SET word='probe' WHERE id=(SELECT id FROM public.unit_vocabulary LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S4 vocab update rows=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS (no rows updated)' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S4 vocab update denied PASS ('||SQLERRM||')'||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN INSERT INTO public.secret_room_codes(code) VALUES('PROBE-ADM'); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A1 secret_room_codes insert rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A1 secret_room_codes -> '||SQLERRM||E'\n'; END;
  BEGIN DELETE FROM public.news WHERE title='dryrun-probe'; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A2 news delete rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A2 news delete -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.unit_vocabulary(unit_id,word,meaning_arabic) SELECT unit_id,'probe','probe' FROM public.unit_vocabulary LIMIT 1; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A3 vocab insert rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A3 vocab insert -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.unit_vocabulary SET word='probe2' WHERE id=(SELECT id FROM public.unit_vocabulary LIMIT 1); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('A4 vocab update rows=%s %s\n',v_cnt,CASE WHEN v_cnt>0 THEN 'PASS' ELSE 'FAIL-NOROWS' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A4 vocab update -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
