-- DRY-RUN 94_enrollments_status_guard — transaction + probes + ROLLBACK. Non-transactional stmts: none.
BEGIN;
SET LOCAL lock_timeout='3s'; SET LOCAL statement_timeout='60s';

-- =====================================================================
-- Migration 94: Enrollments status guard (BEFORE INSERT OR UPDATE trigger)
--
-- Problem: INSERT RLS policies only check `auth.uid() = student_id` with
-- NO restriction on `status`. A student could POST directly to
-- /rest/v1/enrollments with status='active' and get paid content for free.
-- (UPDATE is already admin/instructor-only via RLS, but we guard it too.)
--
-- Why a trigger instead of RESTRICTIVE policies:
--   * WITH CHECK cannot compare OLD vs NEW on UPDATE, so "status must not
--     change" is inexpressible in a policy.
--   * The trigger sees both rows and enforces immutability precisely.
--
-- SECURITY INVOKER (not DEFINER) — deliberate:
--   current_user inside the trigger reflects the *effective* role:
--     - direct client call        -> 'authenticated' / 'anon'  => guarded
--     - service_role key call     -> 'service_role'           => bypass
--     - SECURITY DEFINER RPC run  -> function OWNER ('postgres') => bypass
--   A SECURITY DEFINER trigger would make current_user ALWAYS 'postgres'
--   and silently disable the guard for everyone — that was the bug in the
--   first draft of this migration.
--
-- Verified bypass paths (all SECURITY DEFINER owned by postgres, so
-- current_user = 'postgres' inside the trigger):
--   redeem_course_access_code, review_payment_request,
--   admin_enroll_student, admin_unenroll_student.
--
-- Admin via JWT: public.is_admin(auth.uid()) — same check the existing
-- RLS policies use (is_admin is itself SECURITY DEFINER, so it reads
-- admins regardless of RLS).
--
-- Columns: id, student_id, course_id, status, payment_screenshot_url,
-- created_at, updated_at. For non-privileged UPDATE we freeze
-- status / student_id / course_id / payment_screenshot_url.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.enrollments_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
BEGIN
    -- 1. Privileged DB contexts:
    --    current_user is the effective role. SECURITY DEFINER functions
    --    (owner postgres) and the service_role key land here.
    IF current_user IN ('postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin') THEN
        RETURN NEW;
    END IF;

    -- 2. Admins (JWT) — same as existing admin RLS policies.
    IF auth.uid() IS NOT NULL AND public.is_admin(auth.uid()) THEN
        RETURN NEW;
    END IF;

    -- 3. Course instructor — may update their own course's enrollments
    --    (mirrors the existing UPDATE RLS policy).
    IF TG_OP = 'UPDATE'
       AND auth.uid() IS NOT NULL
       AND EXISTS (
           SELECT 1 FROM public.courses c
           WHERE c.id = OLD.course_id
             AND c.instructor_id = auth.uid()
       ) THEN
        RETURN NEW;
    END IF;

    -- 4. Everyone else (students, anon):
    IF TG_OP = 'INSERT' THEN
        -- Only 'pending' rows may be created directly. Anything else
        -- ('active', 'approved', ...) must go through an RPC/admin path.
        IF COALESCE(NEW.status, 'pending') <> 'pending' THEN
            RAISE EXCEPTION 'enrollments: direct insert with status % is not allowed', NEW.status
                USING ERRCODE = '42501';
        END IF;
        -- Students may only enroll themselves.
        IF auth.uid() IS NOT NULL AND NEW.student_id IS DISTINCT FROM auth.uid() THEN
            RAISE EXCEPTION 'enrollments: cannot enroll another user'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Freeze status + ownership + payment proof for non-privileged roles.
        IF NEW.status IS DISTINCT FROM OLD.status
           OR NEW.student_id IS DISTINCT FROM OLD.student_id
           OR NEW.course_id IS DISTINCT FROM OLD.course_id
           OR NEW.payment_screenshot_url IS DISTINCT FROM OLD.payment_screenshot_url THEN
            RAISE EXCEPTION 'enrollments: status/student/course/payment fields require admin or an approved flow'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enrollments_guard_trg ON public.enrollments;
CREATE TRIGGER enrollments_guard_trg
    BEFORE INSERT OR UPDATE ON public.enrollments
    FOR EACH ROW
    EXECUTE FUNCTION public.enrollments_guard();

-- =====================================================================
-- Manual verification queries (run AFTER applying, as different roles):
--
-- 1) Student tries to self-activate (should FAIL):
--    SET LOCAL ROLE authenticated;
--    SET LOCAL request.jwt.claims = '{"sub":"<student-uuid>","role":"authenticated"}';
--    INSERT INTO public.enrollments (student_id, course_id, status)
--    VALUES ('<student-uuid>', '<course-uuid>', 'active');   -- expect ERROR
--
-- 2) Student pending insert (should SUCCEED if RLS allows):
--    INSERT INTO public.enrollments (student_id, course_id, status)
--    VALUES ('<student-uuid>', '<course-uuid>', 'pending');
--
-- 3) Student tries pending -> active (should FAIL — also blocked by RLS
--    since no student UPDATE policy exists; trigger is defence in depth):
--    UPDATE public.enrollments SET status='active'
--    WHERE student_id='<student-uuid>' AND course_id='<course-uuid>';
--
-- 4) Admin activates (should SUCCEED):
--    SET LOCAL request.jwt.claims = '{"sub":"<admin-uuid>","role":"authenticated"}';
--    UPDATE public.enrollments SET status='active' WHERE id='<enrollment-uuid>';
--
-- 5) RPC path still works (run as the student JWT):
--    SELECT public.redeem_course_access_code('<valid-code>', '<course-uuid>');
--    -- internally runs as postgres -> trigger bypass -> 'active' insert OK
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- DROP TRIGGER IF EXISTS enrollments_guard_trg ON public.enrollments;
-- DROP FUNCTION IF EXISTS public.enrollments_guard();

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
