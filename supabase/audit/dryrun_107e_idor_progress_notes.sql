-- DRY-RUN 107e_idor_progress_notes — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 107e: progress/notes/glossary IDOR lockdown (batch 2)
--
-- Same rename→__internal + guarded wrapper pattern as 107d.
-- These functions accepted arbitrary p_student_id/p_user_id → a student
-- could write progress/points/notes for ANY user (update_lecture_progress
-- even awards points+streak to profiles!).
--
-- Covered (write-capable):
--   update_content_progress, update_lecture_progress, save_quiz_progress,
--   toggle_note_pin, toggle_note_important, add_video_note,
--   record_glossary_search
-- Read-only getters (get_student_notes etc.) are listed as pending —
-- lower risk (read own-data-shaped rows) but should get the same
-- self-or-admin guard in a follow-up batch.
-- =====================================================================

-- ============ update_content_progress =====================================
ALTER FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) RENAME TO update_content_progress__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.update_content_progress__internal(uuid, text, uuid, uuid, numeric, numeric) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.update_content_progress(p_user_id uuid, p_content_type text, p_content_id uuid, p_course_id uuid, p_completion_percentage numeric, p_quiz_score numeric)
RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.update_content_progress__internal(p_user_id, p_content_type, p_content_id, p_course_id, p_completion_percentage, p_quiz_score);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ update_lecture_progress =====================================
ALTER FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) RENAME TO update_lecture_progress__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.update_lecture_progress__internal(uuid, uuid, uuid, text, integer, integer, integer) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.update_lecture_progress(p_student_id uuid, p_course_id uuid, p_content_id uuid, p_content_type text, p_progress_percentage integer, p_watched_seconds integer, p_total_duration integer DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.update_lecture_progress__internal(p_student_id, p_course_id, p_content_id, p_content_type, p_progress_percentage, p_watched_seconds, p_total_duration);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ save_quiz_progress ==========================================
ALTER FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) RENAME TO save_quiz_progress__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[]) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.save_quiz_progress(p_quiz_id uuid, p_user_id uuid, p_answers jsonb, p_current_question integer, p_marked_questions integer[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.save_quiz_progress__internal(p_quiz_id, p_user_id, p_answers, p_current_question, p_marked_questions);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ toggle_note_pin / toggle_note_important ====================
ALTER FUNCTION public.toggle_note_pin(uuid, uuid) RENAME TO toggle_note_pin__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.toggle_note_pin__internal(uuid, uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.toggle_note_pin(p_note_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.toggle_note_pin__internal(p_note_id, p_student_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.toggle_note_pin(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.toggle_note_pin(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$ALTER FUNCTION public.toggle_note_important(uuid, uuid) RENAME TO toggle_note_important__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.toggle_note_important__internal(uuid, uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.toggle_note_important(p_note_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.toggle_note_important__internal(p_note_id, p_student_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.toggle_note_important(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.toggle_note_important(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ add_video_note =================================================
ALTER FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) RENAME TO add_video_note__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.add_video_note__internal(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.add_video_note(p_student_id uuid, p_video_id uuid, p_video_title text, p_course_id uuid, p_course_name text, p_chapter_id uuid, p_chapter_name text, p_timestamp_seconds integer, p_note_text text, p_note_title text, p_color_tag text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.add_video_note__internal(p_student_id, p_video_id, p_video_title, p_course_id, p_course_name, p_chapter_id, p_chapter_name, p_timestamp_seconds, p_note_text, p_note_title, p_color_tag);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ============ record_glossary_search ========================================
ALTER FUNCTION public.record_glossary_search(uuid, uuid) RENAME TO record_glossary_search__internal$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.record_glossary_search__internal(uuid, uuid) FROM PUBLIC, anon, authenticated$mig$;
  EXECUTE $mig$CREATE FUNCTION public.record_glossary_search(p_student_id uuid, p_term_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.record_glossary_search__internal(p_student_id, p_term_id);
END $$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.record_glossary_search(uuid, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT EXECUTE ON FUNCTION public.record_glossary_search(uuid, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- student calls update_lecture_progress(victim,...) → 42501
--     (previously awarded points/streak to victim's profile!)
--   -- own id → works; service_role → works
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- For each function: DROP wrapper, ALTER ...__internal RENAME back,
-- re-GRANT EXECUTE.$mig$;

  -- ===== privilege assertions (all __internal overloads) =====
  BEGIN IF has_function_privilege('anon','public.add_video_note__internal(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text)','EXECUTE')=false AND has_function_privilege('authenticated','public.add_video_note__internal(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text)','EXECUTE')=false AND has_function_privilege('public','public.add_video_note__internal(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text)','EXECUTE')=false THEN v_report:=v_report||'PRIV add_video_note__internal PASS
'; ELSE v_report:=v_report||'PRIV add_video_note__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV add_video_note__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.record_glossary_search__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.record_glossary_search__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('public','public.record_glossary_search__internal(uuid, uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV record_glossary_search__internal PASS
'; ELSE v_report:=v_report||'PRIV record_glossary_search__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV record_glossary_search__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[])','EXECUTE')=false AND has_function_privilege('authenticated','public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[])','EXECUTE')=false AND has_function_privilege('public','public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[])','EXECUTE')=false THEN v_report:=v_report||'PRIV save_quiz_progress__internal PASS
'; ELSE v_report:=v_report||'PRIV save_quiz_progress__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV save_quiz_progress__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.toggle_note_important__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.toggle_note_important__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('public','public.toggle_note_important__internal(uuid, uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV toggle_note_important__internal PASS
'; ELSE v_report:=v_report||'PRIV toggle_note_important__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV toggle_note_important__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.toggle_note_pin__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('authenticated','public.toggle_note_pin__internal(uuid, uuid)','EXECUTE')=false AND has_function_privilege('public','public.toggle_note_pin__internal(uuid, uuid)','EXECUTE')=false THEN v_report:=v_report||'PRIV toggle_note_pin__internal PASS
'; ELSE v_report:=v_report||'PRIV toggle_note_pin__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV toggle_note_pin__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.update_content_progress__internal(uuid, text, uuid, uuid, numeric, numeric)','EXECUTE')=false AND has_function_privilege('authenticated','public.update_content_progress__internal(uuid, text, uuid, uuid, numeric, numeric)','EXECUTE')=false AND has_function_privilege('public','public.update_content_progress__internal(uuid, text, uuid, uuid, numeric, numeric)','EXECUTE')=false THEN v_report:=v_report||'PRIV update_content_progress__internal PASS
'; ELSE v_report:=v_report||'PRIV update_content_progress__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV update_content_progress__internal -> '||SQLERRM||E'
'; END;
  BEGIN IF has_function_privilege('anon','public.update_lecture_progress__internal(uuid, uuid, uuid, text, integer, integer, integer)','EXECUTE')=false AND has_function_privilege('authenticated','public.update_lecture_progress__internal(uuid, uuid, uuid, text, integer, integer, integer)','EXECUTE')=false AND has_function_privilege('public','public.update_lecture_progress__internal(uuid, uuid, uuid, text, integer, integer, integer)','EXECUTE')=false THEN v_report:=v_report||'PRIV update_lecture_progress__internal PASS
'; ELSE v_report:=v_report||'PRIV update_lecture_progress__internal FAIL
'; END IF; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'PRIV update_lecture_progress__internal -> '||SQLERRM||E'
'; END;
  -- ===== role-aware probes =====
  PERFORM set_config('request.jwt.claims', json_build_object('sub','6393511e-d8ac-482d-b2aa-377da1f85852','role','authenticated')::text, true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  v_report := v_report || format('IDENTITY student cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.toggle_note_pin('00000000-0000-0000-0000-000000000000','6393511e-d8ac-482d-b2aa-377da1f85852'); v_report:=v_report||'E1 own toggle_note_pin no-forbidden PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'E1 own -> '||SQLERRM||E'\n'; END;
  BEGIN PERFORM public.toggle_note_pin('00000000-0000-0000-0000-000000000000','d45c444e-b60a-498e-a4c0-f35c270a1773'); v_report:=v_report||'E2 other toggle_note_pin NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'E2 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.record_glossary_search('d45c444e-b60a-498e-a4c0-f35c270a1773','00000000-0000-0000-0000-000000000000'); v_report:=v_report||'E3 other record_glossary NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'E3 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  BEGIN PERFORM public.save_quiz_progress('00000000-0000-0000-0000-000000000000','d45c444e-b60a-498e-a4c0-f35c270a1773','{}'::jsonb,0,'{}'::integer[]); v_report:=v_report||'E4 other save_quiz_progress NO-ERROR -> FAIL'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'E4 other denied PASS ('||SQLERRM||')'||E'\n'; END;
  PERFORM set_config('request.jwt.claims', json_build_object('sub','d45c444e-b60a-498e-a4c0-f35c270a1773','role','authenticated')::text, true);
  v_report := v_report || format('IDENTITY admin cur=%s uid=%s\n', current_user, auth.uid());
  BEGIN PERFORM public.toggle_note_pin('00000000-0000-0000-0000-000000000000','6393511e-d8ac-482d-b2aa-377da1f85852'); v_report:=v_report||'E5 admin toggle_note_pin-other no-forbidden PASS'||E'\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'E5 admin -> '||SQLERRM||E'\n'; END;
  EXECUTE 'RESET ROLE';
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
