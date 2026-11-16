-- DRY-RUN 107f1_admin_write_guards — DO-block; EXECUTE per stmt; rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.admin_lift_ban(uuid, uuid, boolean) TO authenticated, service_role$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.confirm_admin_action(uuid, text, text, text, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.auto_grade_quiz_attempt(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.auto_grade_quiz_attempt(uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.check_and_award_badges(uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.check_and_award_badges(uuid) TO authenticated, service_role$mig$;
  -- ===== probes =====
  BEGIN SELECT count(*) INTO v_cnt FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('admin_lift_ban','confirm_admin_action','auto_grade_quiz_attempt','check_and_award_badges'); v_report:=v_report||format('FN count=%s
',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'FN -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.admin_lift_ban(uuid,uuid,boolean)','EXECUTE')=false AND has_function_privilege('authenticated','public.admin_lift_ban(uuid,uuid,boolean)','EXECUTE')=true THEN v_report:=v_report||'PRIV admin_lift_ban PASS
'; ELSE v_report:=v_report||'PRIV admin_lift_ban FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV admin_lift_ban -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.auto_grade_quiz_attempt(uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.auto_grade_quiz_attempt(uuid)','EXECUTE')=true THEN v_report:=v_report||'PRIV auto_grade PASS
'; ELSE v_report:=v_report||'PRIV auto_grade FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV auto_grade -> '||SQLERRM||E'
'; END;
  BEGIN UPDATE public.student_bans SET is_active=false WHERE id='00000000-0000-0000-0000-000000000000'; v_report:=v_report||'P1 ban-update NO-ERROR
'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'
'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'
' || v_report;
END $dryrun$;
