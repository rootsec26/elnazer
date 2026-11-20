-- 117: audit trail for reset_student_quiz_attempts
-- Logs who ran it, when, and for which student, into public.audit_logs.
-- Rollback: see bottom of file.

BEGIN;

CREATE OR REPLACE FUNCTION public.reset_student_quiz_attempts(p_student_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_deleted_count INTEGER;
    v_audit_id      uuid;
BEGIN
    -- Check if current user is super_admin or admin
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin')
    ) THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Only admins can reset quiz attempts'
        );
    END IF;

    -- Audit: record the attempt BEFORE deleting (captures who/when/whom)
    INSERT INTO public.audit_logs (operation_name, user_id, timestamp, changed_data)
    VALUES (
        'reset_student_quiz_attempts',
        auth.uid(),
        now(),
        jsonb_build_object('target_student_id', p_student_id, 'phase', 'started')
    )
    RETURNING id INTO v_audit_id;

    DELETE FROM public.quiz_attempts
    WHERE user_id = p_student_id;

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    -- Update the audit row with the outcome
    UPDATE public.audit_logs
    SET changed_data = changed_data || jsonb_build_object(
        'deleted_count', v_deleted_count,
        'phase', 'completed'
    )
    WHERE id = v_audit_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Quiz attempts reset successfully',
        'deleted_count', v_deleted_count,
        'student_id', p_student_id
    );
END;
$function$;

-- Preserve existing grants: ensure only intended roles can execute
REVOKE EXECUTE ON FUNCTION public.reset_student_quiz_attempts(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reset_student_quiz_attempts(uuid) TO authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- ROLLBACK (run manually if needed):
--
-- BEGIN;
-- CREATE OR REPLACE FUNCTION public.reset_student_quiz_attempts(p_student_id uuid)
-- RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
-- AS $function$
-- DECLARE v_deleted_count INTEGER;
-- BEGIN
--     IF NOT EXISTS (
--         SELECT 1 FROM public.admins
--         WHERE user_id = auth.uid() AND role IN ('super_admin','admin')
--     ) THEN
--         RETURN jsonb_build_object('success', false, 'error', 'Only admins can reset quiz attempts');
--     END IF;
--     DELETE FROM public.quiz_attempts WHERE user_id = p_student_id;
--     GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
--     RETURN jsonb_build_object('success', true, 'message', 'Quiz attempts reset successfully',
--         'deleted_count', v_deleted_count, 'student_id', p_student_id);
-- END;
-- $function$;
-- COMMIT;
-- ============================================================
