-- DRY-RUN 106b_profiles_select_restrict — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
  v_total INT;
  v_other uuid;
  v_student uuid := '6393511e-d8ac-482d-b2aa-377da1f85852';
  v_admin uuid := 'd45c444e-b60a-498e-a4c0-f35c270a1773';
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);

  -- capture baseline ids/counts as superuser (pre-policy-change visibility)
  SELECT count(*) INTO v_total FROM public.profiles;
  SELECT id INTO v_other FROM public.profiles WHERE id <> v_student LIMIT 1;
  v_report := v_report || format('BASELINE profiles_total=%s other_id=%s\n', v_total, v_other);

  EXECUTE $mig$DROP POLICY IF EXISTS "profiles_select_anon" ON public.profiles$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "profiles_select_public" ON public.profiles$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "profiles_select_restricted" ON public.profiles$mig$;
  EXECUTE $mig$CREATE POLICY "profiles_select_restricted" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid()
        OR public.is_admin(auth.uid())
        OR public.is_instructor_of_student(id)
    )$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "profiles_select_anon_public" ON public.profiles$mig$;
  EXECUTE $mig$REVOKE SELECT ON public.profiles FROM PUBLIC$mig$;

  -- ===== student probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_student::text, 'role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN SELECT count(*) INTO v_cnt FROM public.profiles; v_report:=v_report||format('S1 student SELECT profiles n=%s (expect 1=own) %s\n',v_cnt,CASE WHEN v_cnt=1 THEN 'PASS' ELSE 'CHECK' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.profiles WHERE id <> auth.uid(); v_report:=v_report||format('S2 student SELECT other rows n=%s (expect 0) %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S2 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.public_profiles_safe; v_report:=v_report||format('S3 student safe view n=%s (invoker→own only, expect 1)\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S3 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.get_my_profile(); v_report:=v_report||format('S4 get_my_profile n=%s (expect 1)\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S4 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET full_name=full_name WHERE id=auth.uid(); GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('S5 student own UPDATE rows=%s (writes unaffected)\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'S5 -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';

  -- ===== admin probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  BEGIN SELECT count(*) INTO v_cnt FROM public.profiles; v_report:=v_report||format('A1 admin SELECT profiles n=%s total=%s %s\n',v_cnt,v_total,CASE WHEN v_cnt=v_total THEN 'PASS' ELSE 'CHECK' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.public_profiles_safe; v_report:=v_report||format('A2 admin safe view n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'A2 -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';

  -- ===== anon probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
  EXECUTE 'SET LOCAL ROLE anon';
  BEGIN SELECT count(*) INTO v_cnt FROM public.profiles; v_report:=v_report||'N1 anon profiles NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N1 anon profiles denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.public_profiles_safe; v_report:=v_report||format('N2 anon safe view n=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS-0rows' ELSE 'CHECK' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'N2 anon safe view -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';

  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
