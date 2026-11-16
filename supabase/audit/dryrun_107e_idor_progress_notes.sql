-- DRY-RUN 107e_idor_progress_notes — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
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
ALTER FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) RENAME TO update_content_progress__internal;
REVOKE EXECUTE ON FUNCTION public.update_content_progress__internal(uuid, text, uuid, uuid, numeric, numeric) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.update_content_progress(p_user_id uuid, p_content_type text, p_content_id uuid, p_course_id uuid, p_completion_percentage numeric, p_quiz_score numeric)
RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.update_content_progress__internal(p_user_id, p_content_type, p_content_id, p_course_id, p_completion_percentage, p_quiz_score);
END $$;
REVOKE EXECUTE ON FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_content_progress(uuid, text, uuid, uuid, numeric, numeric) TO authenticated, service_role;

-- ============ update_lecture_progress =====================================
ALTER FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) RENAME TO update_lecture_progress__internal;
REVOKE EXECUTE ON FUNCTION public.update_lecture_progress__internal(uuid, uuid, uuid, text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.update_lecture_progress(p_student_id uuid, p_course_id uuid, p_content_id uuid, p_content_type text, p_progress_percentage integer, p_watched_seconds integer, p_total_duration integer DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.update_lecture_progress__internal(p_student_id, p_course_id, p_content_id, p_content_type, p_progress_percentage, p_watched_seconds, p_total_duration);
END $$;
REVOKE EXECUTE ON FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_lecture_progress(uuid, uuid, uuid, text, integer, integer, integer) TO authenticated, service_role;

-- ============ save_quiz_progress ==========================================
ALTER FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) RENAME TO save_quiz_progress__internal;
REVOKE EXECUTE ON FUNCTION public.save_quiz_progress__internal(uuid, uuid, jsonb, integer, integer[]) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.save_quiz_progress(p_quiz_id uuid, p_user_id uuid, p_answers jsonb, p_current_question integer, p_marked_questions integer[])
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_user_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.save_quiz_progress__internal(p_quiz_id, p_user_id, p_answers, p_current_question, p_marked_questions);
END $$;
REVOKE EXECUTE ON FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_quiz_progress(uuid, uuid, jsonb, integer, integer[]) TO authenticated, service_role;

-- ============ toggle_note_pin / toggle_note_important ====================
ALTER FUNCTION public.toggle_note_pin(uuid, uuid) RENAME TO toggle_note_pin__internal;
REVOKE EXECUTE ON FUNCTION public.toggle_note_pin__internal(uuid, uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.toggle_note_pin(p_note_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.toggle_note_pin__internal(p_note_id, p_student_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.toggle_note_pin(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_note_pin(uuid, uuid) TO authenticated, service_role;

ALTER FUNCTION public.toggle_note_important(uuid, uuid) RENAME TO toggle_note_important__internal;
REVOKE EXECUTE ON FUNCTION public.toggle_note_important__internal(uuid, uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.toggle_note_important(p_note_id uuid, p_student_id uuid)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.toggle_note_important__internal(p_note_id, p_student_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.toggle_note_important(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_note_important(uuid, uuid) TO authenticated, service_role;

-- ============ add_video_note =================================================
ALTER FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) RENAME TO add_video_note__internal;
REVOKE EXECUTE ON FUNCTION public.add_video_note__internal(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.add_video_note(p_student_id uuid, p_video_id uuid, p_video_title text, p_course_id uuid, p_course_name text, p_chapter_id uuid, p_chapter_name text, p_timestamp_seconds integer, p_note_text text, p_note_title text, p_color_tag text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    RETURN public.add_video_note__internal(p_student_id, p_video_id, p_video_title, p_course_id, p_course_name, p_chapter_id, p_chapter_name, p_timestamp_seconds, p_note_text, p_note_title, p_color_tag);
END $$;
REVOKE EXECUTE ON FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_video_note(uuid, uuid, text, uuid, text, uuid, text, integer, text, text, text) TO authenticated, service_role;

-- ============ record_glossary_search ========================================
ALTER FUNCTION public.record_glossary_search(uuid, uuid) RENAME TO record_glossary_search__internal;
REVOKE EXECUTE ON FUNCTION public.record_glossary_search__internal(uuid, uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.record_glossary_search(p_student_id uuid, p_term_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
    IF auth.role() IS DISTINCT FROM 'service_role'
       AND p_student_id IS DISTINCT FROM auth.uid()
       AND NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;
    PERFORM public.record_glossary_search__internal(p_student_id, p_term_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.record_glossary_search(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_glossary_search(uuid, uuid) TO authenticated, service_role;

-- =====================================================================
-- Manual verification:
--   -- student calls update_lecture_progress(victim,...) → 42501
--     (previously awarded points/streak to victim's profile!)
--   -- own id → works; service_role → works
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- For each function: DROP wrapper, ALTER ...__internal RENAME back,
-- re-GRANT EXECUTE.

SELECT set_config('request.jwt.claims', json_build_object('sub',(SELECT id::text FROM public.profiles LIMIT 1),'role','authenticated')::text, true);
SET LOCAL ROLE authenticated;
DO $probe$ DECLARE v_report TEXT:=''; v_cnt INT; BEGIN
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR(check 104)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR(check 103)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR(check 105)\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE NOTICE '%', v_report;
END $probe$;
ROLLBACK;
