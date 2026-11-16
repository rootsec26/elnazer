-- DRY-RUN 102_access_codes_lockdown — DO-block format; migration executed via EXECUTE per statement; all rolls back via exception.
DO $dryrun$
DECLARE
  v_report TEXT := '';
  v_cnt INT;
BEGIN
  PERFORM set_config('lock_timeout','3s',true);
  PERFORM set_config('statement_timeout','30s',true);
  EXECUTE $mig$-- =====================================================================
-- Migration 102: Access-code tables lockdown + rate limits + email fix
--
-- Problems found (pg_policies, live catalog):
--   course_access_codes:
--     "Students can read unused codes"  SELECT is_used=false → ANY student
--       reads EVERY unused code (they're the redemption keys!).
--     "Students can redeem unused codes" UPDATE is_used false→true → a
--       student can burn/steal codes without redeeming.
--     → Both dropped. Redemption goes through redeem_course_access_code
--       (SECURITY DEFINER, owner postgres → bypasses RLS). Verified:
--       frontend calls the RPC, not the table (CourseDetailPage.tsx).
--   access_codes: already admin-only ✅ (no change).
--   lecture_codes: "student_view_own_code" lets a student read their own
--     assigned code row — dropped per spec (codes are secrets; the
--     validate_lecture_code RPC is the intended path).
--   secret_room_codes:
--     "Allow all actions for admins"  ALL authenticated USING(true)
--       → ANY logged-in user can INSERT/UPDATE/DELETE secret-room codes!
--     "Allow public select for secret codes" SELECT authenticated true
--       → all codes readable by all students.
--     → Both dropped. Admin manage + students-view-own-email kept.
--
-- Rate limits added (check_rate_limit_database, 10 attempts / 10 min
-- per user) to redeem_course_access_code and verify_access_code —
-- both previously allowed unlimited code guessing.
--
-- verify_access_code: same flaw as migration 93 — p_user_email was
-- trusted from the caller. Now ignored; identity = auth.uid() only,
-- 'Login required' for anon, search_path pinned, anon EXECUTE revoked.
-- Return signature UNCHANGED.
-- =====================================================================

-- ---------- 1. Policy lockdowns ----------
DROP POLICY IF EXISTS "Students can read unused codes"   ON public.course_access_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "Students can redeem unused codes" ON public.course_access_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "student_view_own_code"            ON public.lecture_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "Allow all actions for admins"     ON public.secret_room_codes$mig$;
  EXECUTE $mig$DROP POLICY IF EXISTS "Allow public select for secret codes" ON public.secret_room_codes$mig$;
  EXECUTE $mig$-- ---------- 2. redeem_course_access_code: +rate limit, keep signature --
CREATE OR REPLACE FUNCTION public.redeem_course_access_code(p_code text, p_course_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_code_record RECORD;
    v_student_id UUID;
    v_rate JSONB;
BEGIN
    v_student_id := auth.uid();

    IF v_student_id IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'You must be logged in');
    END IF;

    -- Rate limit: 10 attempts / 10 minutes per user.
    v_rate := public.check_rate_limit_database(
        p_user_id        => v_student_id,
        p_ip_address     => NULL,
        p_endpoint       => 'redeem_course_access_code',
        p_max_requests   => 10,
        p_window_seconds => 600
    );
    IF COALESCE((v_rate->>'allowed')::BOOLEAN, false) = false THEN
        RETURN json_build_object('success', false, 'message', 'Too many attempts. Please try again later.');
    END IF;

    -- Lock the row to prevent race conditions
    SELECT id, course_id, is_used
    INTO v_code_record
    FROM public.course_access_codes
    WHERE code = p_code
    FOR UPDATE;

    IF v_code_record IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid');
    END IF;
    IF v_code_record.is_used THEN
        RETURN json_build_object('success', false, 'message', 'Code is already used');
    END IF;
    IF v_code_record.course_id != p_course_id THEN
        RETURN json_build_object('success', false, 'message', 'Code is invalid for this course');
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.enrollments
        WHERE student_id = v_student_id AND course_id = p_course_id
    ) THEN
        RETURN json_build_object('success', false, 'message', 'You are already enrolled in this course');
    END IF;

    UPDATE public.course_access_codes
    SET is_used = true, used_by = v_student_id, used_at = NOW()
    WHERE id = v_code_record.id;

    INSERT INTO public.enrollments (student_id, course_id, status)
    VALUES (v_student_id, p_course_id, 'active');

    RETURN json_build_object('success', true, 'message', 'Enrollment successful!');
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.redeem_course_access_code(text, uuid) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.redeem_course_access_code(text, uuid) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- ---------- 3. verify_access_code: auth-only identity + rate limit -----
CREATE OR REPLACE FUNCTION public.verify_access_code(
    p_code         TEXT,
    p_content_type TEXT,
    p_content_id   TEXT,
    p_user_email   TEXT DEFAULT NULL  -- IGNORED: identity comes from JWT
)
RETURNS TABLE(
    is_valid        BOOLEAN,
    can_access      BOOLEAN,
    reason          TEXT,
    remaining_uses  INTEGER,
    code_id         UUID,
    student_name    TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_code_record   access_codes%ROWTYPE;
    v_user_id       UUID;
    v_user_email    TEXT;
    v_rate          JSONB;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN QUERY SELECT false, false, 'Login required', 0, NULL::UUID, NULL::TEXT;
        RETURN;
    END IF;

    SELECT email INTO v_user_email FROM auth.users WHERE id = v_user_id;
    IF v_user_email IS NULL THEN
        RETURN QUERY SELECT false, false, 'Login required', 0, NULL::UUID, NULL::TEXT;
        RETURN;
    END IF;

    v_rate := public.check_rate_limit_database(
        p_user_id        => v_user_id,
        p_ip_address     => NULL,
        p_endpoint       => 'verify_access_code',
        p_max_requests   => 10,
        p_window_seconds => 600
    );
    IF COALESCE((v_rate->>'allowed')::BOOLEAN, false) = false THEN
        RETURN QUERY SELECT false, false, 'Too many attempts. Please try again later.', 0, NULL::UUID, NULL::TEXT;
        RETURN;
    END IF;

    SELECT * INTO v_code_record
    FROM access_codes
    WHERE code = p_code
      AND content_type = p_content_type
      AND content_id = p_content_id
    LIMIT 1;

    IF v_code_record IS NULL THEN
        INSERT INTO access_code_verifications (code, was_successful, failure_reason, attempted_by_email)
        VALUES (p_code, false, 'invalid', v_user_email);
        RETURN QUERY SELECT false, false, 'الكود غير صالح أو غير موجود', 0, NULL::UUID, NULL::TEXT;
        RETURN;
    END IF;

    IF NOT v_code_record.is_active THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'inactive', v_user_email);
        RETURN QUERY SELECT false, false, 'الكود غير مفعل', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;

    IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < now() THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'expired', v_user_email);
        RETURN QUERY SELECT false, false, 'انتهت صلاحية الكود', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;

    IF v_code_record.current_uses >= v_code_record.max_uses THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'max_uses_reached', v_user_email);
        RETURN QUERY SELECT false, false, 'تم استنفاد عدد مرات الاستخدام', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;

    -- Email binding uses ONLY the authenticated user's email.
    IF v_code_record.student_email IS NOT NULL AND lower(v_code_record.student_email) <> lower(v_user_email) THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'email_mismatch', v_user_email);
        RETURN QUERY SELECT false, false, 'هذا الكود مخصص لطالب آخر', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;

    UPDATE access_codes
    SET current_uses = current_uses + 1,
        last_used_at = now(),
        first_used_at = COALESCE(first_used_at, now()),
        use_history = use_history || jsonb_build_object(
            'used_at', now(),
            'ip_address', inet_client_addr()::TEXT,
            'user_agent', current_setting('request.headers', true)::jsonb->>'user-agent'
        )
    WHERE id = v_code_record.id;

    INSERT INTO access_code_verifications (
        code_id, code, was_successful, attempted_by_email, attempted_by_id,
        content_type, content_id
    )
    VALUES (v_code_record.id, p_code, true, v_user_email, v_user_id, p_content_type, p_content_id);

    RETURN QUERY SELECT true, true, 'الكود صالح',
        v_code_record.max_uses - v_code_record.current_uses - 1,
        v_code_record.id, v_code_record.student_name;
END;
$function$$mig$;
  EXECUTE $mig$REVOKE EXECUTE ON FUNCTION public.verify_access_code(text, text, text, text) FROM PUBLIC, anon$mig$;
  EXECUTE $mig$GRANT  EXECUTE ON FUNCTION public.verify_access_code(text, text, text, text) TO authenticated, service_role$mig$;
  EXECUTE $mig$-- =====================================================================
-- Manual verification:
--   -- as student: SELECT * FROM course_access_codes → only admin sees rows
--   -- redeem via RPC with wrong code ×11 → rate-limit message
--   -- verify_access_code('X','course','Y','victim@email.com') as attacker
--   --   → validates against ATTACKER's email, not victim's
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- CREATE POLICY "Students can read unused codes" ON public.course_access_codes
--   FOR SELECT TO authenticated USING (is_used = false);
-- CREATE POLICY "Students can redeem unused codes" ON public.course_access_codes
--   FOR UPDATE TO authenticated USING (is_used = false) WITH CHECK (is_used = true);
-- CREATE POLICY "student_view_own_code" ON public.lecture_codes
--   FOR SELECT TO authenticated USING (student_id = auth.uid());
-- CREATE POLICY "Allow all actions for admins" ON public.secret_room_codes
--   FOR ALL TO authenticated USING (true) WITH CHECK (true);
-- CREATE POLICY "Allow public select for secret codes" ON public.secret_room_codes
--   FOR SELECT TO authenticated USING (true);
-- (redeem_course_access_code / verify_access_code: restore previous
--  definitions from migrations history / pg_get_functiondef backup.)$mig$;

  -- ===== probes =====
  BEGIN DELETE FROM public.course_files; GET DIAGNOSTICS v_cnt=ROW_COUNT; v_report:=v_report||format('P1 del course_files=%s %s\n',v_cnt,CASE WHEN v_cnt=0 THEN 'PASS' ELSE 'FAIL' END); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P1 -> '||SQLERRM||E'\n'; END;
  BEGIN SELECT count(*) INTO v_cnt FROM public.course_access_codes; v_report:=v_report||format('P2 read codes n=%s\n',v_cnt); EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P2 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.profiles SET points=99999 WHERE id=auth.uid(); v_report:=v_report||'P3 own points NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P3 -> '||SQLERRM||E'\n'; END;
  BEGIN UPDATE public.quiz_attempts SET score=100 WHERE user_id=auth.uid(); v_report:=v_report||'P4 quiz score NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P4 -> '||SQLERRM||E'\n'; END;
  BEGIN INSERT INTO public.notifications(user_id,title,message) SELECT id,'x','y' FROM public.profiles WHERE id<>auth.uid() LIMIT 1; v_report:=v_report||'P5 notify-other NO-ERROR\n'; EXCEPTION WHEN OTHERS THEN v_report:=v_report||'P5 -> '||SQLERRM||E'\n'; END;
  RAISE EXCEPTION 'DRY_RUN_ROLLBACK%', E'\n' || v_report;
END $dryrun$;
