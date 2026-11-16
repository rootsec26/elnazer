-- =====================================================================
-- dryrun_107c-2_access_codes_lockdown.sql
-- Applies 107c-2 inside a transaction, probes student/anon/admin matrix,
-- then RAISE EXCEPTION => everything rolls back. No persistent changes.
-- Identities:
--   admin   = d45c444e-b60a-498e-a4c0-f35c270a1773 (admins.user_id, super_admin)
--   student = 0798a602-4878-43bc-bffe-42c3867d57c9 (auth.users, NOT in admins)
--   anon    = unauthenticated role, no claims
-- =====================================================================
DO $dryrun$
DECLARE
  v_admin   uuid := 'd45c444e-b60a-498e-a4c0-f35c270a1773';
  v_student uuid := '0798a602-4878-43bc-bffe-42c3867d57c9';
  v_rep     text := '';
  v_n       int;
  v_err     text;
  v_src_id  uuid;
  v_lec_id  uuid;
  v_cac_id  uuid;
  v_role    text;
  v_uid     text;
BEGIN
  ------------------------------------------------------------------
  -- 0) Fixture rows as postgres (table owner, bypasses RLS)
  ------------------------------------------------------------------
  INSERT INTO public.secret_room_codes (code, academic_year, created_by)
    VALUES ('DRYRUN107C2SRC', 'Grade10', v_admin) RETURNING id INTO v_src_id;

  INSERT INTO public.lecture_codes (lecture_id, student_id, unique_code)
    VALUES (gen_random_uuid(), v_student, 'DRYRUN107C2LEC') RETURNING id INTO v_lec_id;

  -- course_access_codes.course_id FK -> courses(id); courses is EMPTY on
  -- live, so no fixture row can be inserted. Admin write coverage for this
  -- table is therefore SELECT-only + documented as PARTIAL.

  ------------------------------------------------------------------
  -- 1) Apply 107c-2 (DDL inside DO is transactional)
  ------------------------------------------------------------------
  EXECUTE 'DROP POLICY IF EXISTS "Allow public select for secret codes" ON public.secret_room_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Students can view own codes" ON public.secret_room_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Teachers can manage secret room codes" ON public.secret_room_codes';
  EXECUTE 'DROP POLICY IF EXISTS "secret_room_codes_admin_manage" ON public.secret_room_codes';
  EXECUTE 'CREATE POLICY "secret_room_codes_admin_all" ON public.secret_room_codes FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()))';

  EXECUTE 'DROP POLICY IF EXISTS "student_view_own_code" ON public.lecture_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Lecture codes: Admin delete" ON public.lecture_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Lecture codes: Admin insert" ON public.lecture_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Lecture codes: Admin read" ON public.lecture_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Lecture codes: Admin update" ON public.lecture_codes';
  EXECUTE 'DROP POLICY IF EXISTS "admin_manage_lecture_codes" ON public.lecture_codes';
  EXECUTE 'CREATE POLICY "lecture_codes_admin_all" ON public.lecture_codes FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()))';

  EXECUTE 'DROP POLICY IF EXISTS "Admins full access on course_access_codes" ON public.course_access_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Course access codes: Admin insert" ON public.course_access_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Course access codes: Admin read" ON public.course_access_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Course access codes: Admin update" ON public.course_access_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Students can read unused codes" ON public.course_access_codes';
  EXECUTE 'DROP POLICY IF EXISTS "Students can redeem unused codes" ON public.course_access_codes';
  EXECUTE 'CREATE POLICY "course_access_codes_admin_all" ON public.course_access_codes FOR ALL TO authenticated USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()))';

  ------------------------------------------------------------------
  -- 2) Probe helper pattern (repeated per role x table x op)
  ------------------------------------------------------------------

  -- ===== STUDENT (authenticated, non-admin) =====
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_student::text, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT current_user, auth.uid() INTO v_role, v_uid;
  v_rep := v_rep || format('STU who=%s/%s | ', v_role, v_uid);

  -- secret_room_codes
  SELECT count(*) INTO v_n FROM public.secret_room_codes;
  v_rep := v_rep || format('SRC.sel=%s ', v_n);
  BEGIN
    INSERT INTO public.secret_room_codes (code, academic_year)
      VALUES ('DRYRUN107C2STU', 'Grade10');
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_rep := v_rep || format('SRC.ins=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'SRC.ins=ERR:' || left(SQLERRM,40) || ' ';
  END;
  UPDATE public.secret_room_codes SET student_name='x' WHERE id = v_src_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('SRC.upd=%s ', v_n);
  DELETE FROM public.secret_room_codes WHERE id = v_src_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('SRC.del=%s | ', v_n);

  -- lecture_codes
  SELECT count(*) INTO v_n FROM public.lecture_codes;
  v_rep := v_rep || format('LEC.sel=%s ', v_n);
  BEGIN
    INSERT INTO public.lecture_codes (lecture_id, student_id, unique_code)
      VALUES (gen_random_uuid(), v_student, 'DRYRUN107C2STU2');
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_rep := v_rep || format('LEC.ins=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'LEC.ins=ERR:' || left(SQLERRM,40) || ' ';
  END;
  UPDATE public.lecture_codes SET violation_detected=true WHERE id = v_lec_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('LEC.upd=%s ', v_n);
  DELETE FROM public.lecture_codes WHERE id = v_lec_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('LEC.del=%s | ', v_n);

  -- course_access_codes
  SELECT count(*) INTO v_n FROM public.course_access_codes;
  v_rep := v_rep || format('CAC.sel=%s ', v_n);
  UPDATE public.course_access_codes SET is_used=true WHERE id = v_cac_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('CAC.upd=%s ', v_n);
  DELETE FROM public.course_access_codes WHERE id = v_cac_id;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('CAC.del=%s | ', v_n);

  -- student RPCs must still work (DEFINER bypasses RLS)
  BEGIN
    PERFORM * FROM public.verify_secret_room_code('NOPE', 'x@y.z');
    v_rep := v_rep || 'RPC.verify_src=OK ';
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'RPC.verify_src=ERR:' || left(SQLERRM,50) || ' ';
  END;
  BEGIN
    PERFORM * FROM public.validate_secret_room_access('Grade10', 'NOPE', 'pw');
    v_rep := v_rep || 'RPC.validate_src=OK ';
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'RPC.validate_src=ERR:' || left(SQLERRM,50) || ' ';
  END;
  BEGIN
    PERFORM * FROM public.redeem_course_access_code('NOPE', gen_random_uuid());
    v_rep := v_rep || 'RPC.redeem_cac=OK ';
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'RPC.redeem_cac=ERR:' || left(SQLERRM,50) || ' ';
  END;
  BEGIN
    PERFORM * FROM public.student_has_secret_room_access();
    v_rep := v_rep || 'RPC.has_src_access=OK ';
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'RPC.has_src_access=ERR:' || left(SQLERRM,50) || ' ';
  END;

  -- ===== ANON =====
  PERFORM set_config('request.jwt.claims',
    json_build_object('role', 'anon')::text, true);
  EXECUTE 'SET LOCAL ROLE anon';
  SELECT current_user INTO v_role;
  v_rep := v_rep || format('|| ANON who=%s | ', v_role);

  BEGIN
    SELECT count(*) INTO v_n FROM public.secret_room_codes;
    v_rep := v_rep || format('SRC.sel=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'SRC.sel=ERR:' || left(SQLERRM,40) || ' ';
  END;
  BEGIN
    SELECT count(*) INTO v_n FROM public.lecture_codes;
    v_rep := v_rep || format('LEC.sel=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'LEC.sel=ERR:' || left(SQLERRM,40) || ' ';
  END;
  BEGIN
    SELECT count(*) INTO v_n FROM public.course_access_codes;
    v_rep := v_rep || format('CAC.sel=%s | ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'CAC.sel=ERR:' || left(SQLERRM,40) || ' | ';
  END;

  -- ===== ADMIN (authenticated, super_admin) =====
  PERFORM set_config('request.jwt.claims',
    json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT current_user, auth.uid() INTO v_role, v_uid;
  v_rep := v_rep || format('|| ADM who=%s/%s | ', v_role, v_uid);

  -- secret_room_codes full CRUD
  SELECT count(*) INTO v_n FROM public.secret_room_codes;
  v_rep := v_rep || format('SRC.sel=%s ', v_n);
  BEGIN
    INSERT INTO public.secret_room_codes (code, academic_year, created_by)
      VALUES ('DRYRUN107C2ADM', 'Grade10', v_admin) RETURNING id INTO v_cac_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_rep := v_rep || format('SRC.ins=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'SRC.ins=ERR:' || left(SQLERRM,60) || ' ';
  END;
  UPDATE public.secret_room_codes SET student_name='dry' WHERE code='DRYRUN107C2SRC';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('SRC.upd=%s ', v_n);
  DELETE FROM public.secret_room_codes WHERE code='DRYRUN107C2ADM';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('SRC.del=%s | ', v_n);

  -- lecture_codes full CRUD
  SELECT count(*) INTO v_n FROM public.lecture_codes;
  v_rep := v_rep || format('LEC.sel=%s ', v_n);
  BEGIN
    INSERT INTO public.lecture_codes (lecture_id, student_id, unique_code)
      VALUES (gen_random_uuid(), v_student, 'DRYRUN107C2ADM2') RETURNING id INTO v_cac_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_rep := v_rep || format('LEC.ins=%s ', v_n);
  EXCEPTION WHEN OTHERS THEN v_rep := v_rep || 'LEC.ins=ERR:' || left(SQLERRM,60) || ' ';
  END;
  UPDATE public.lecture_codes SET violation_detected=true WHERE unique_code='DRYRUN107C2LEC';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('LEC.upd=%s ', v_n);
  DELETE FROM public.lecture_codes WHERE unique_code='DRYRUN107C2ADM2';
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('LEC.del=%s | ', v_n);

  -- course_access_codes: courses table empty => no INSERT fixture possible.
  -- SELECT must still work for admin; UPDATE/DELETE get rowcount (0 rows ok,
  -- proves policy does not error).
  SELECT count(*) INTO v_n FROM public.course_access_codes;
  v_rep := v_rep || format('CAC.sel=%s ', v_n);
  UPDATE public.course_access_codes SET is_used=true WHERE false;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('CAC.upd=%s ', v_n);
  DELETE FROM public.course_access_codes WHERE false;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_rep := v_rep || format('CAC.del=%s | ', v_n);

  RAISE EXCEPTION 'DRY107C2_DONE %', v_rep;
END
$dryrun$;
