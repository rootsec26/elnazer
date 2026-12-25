-- ============================================
-- 70: ADMIN-ONLY RPC FOR CERTIFICATE ISSUING
--
-- HonorRoll's primary path inserts into issued_certificates directly as
-- `authenticated`. When that fails (missing table, RLS, or missing grants),
-- the old fallback tried to UPDATE profiles.certificates — a column that
-- does NOT exist in the live profiles schema, so that fallback never worked.
--
-- This SECURITY DEFINER function performs the certificate insert server-side
-- with an is_admin(auth.uid()) check. It is idempotent per (student, quiz).
--
-- profiles.certificates is intentionally NOT created — it is not part of the
-- live schema and certificates belong in issued_certificates.
--
-- NOT APPLIED — run manually in the Supabase SQL editor when ready.
-- issued_certificates column list below matches what the frontend already
-- inserts; verify against the live table before running.
-- ============================================

-- Make sure the normalized table exists (no-op if it already does).
CREATE TABLE IF NOT EXISTS public.issued_certificates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id uuid NOT NULL,
    quiz_id uuid,
    rank integer,
    score numeric,
    hash_signature text,
    issued_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.admin_issue_certificate(
    p_student_id uuid,
    p_quiz_id uuid,
    p_rank integer,
    p_score numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_hash text;
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only admins can issue certificates');
    END IF;

    IF p_student_id IS NULL OR p_quiz_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'student_id and quiz_id are required');
    END IF;

    -- Idempotent: one certificate per (student, quiz).
    IF EXISTS (
        SELECT 1 FROM public.issued_certificates
        WHERE student_id = p_student_id AND quiz_id = p_quiz_id
    ) THEN
        RETURN jsonb_build_object('success', true, 'already_issued', true);
    END IF;

    v_hash := encode(gen_random_bytes(16), 'hex');

    INSERT INTO public.issued_certificates
        (student_id, quiz_id, rank, score, hash_signature, issued_at)
    VALUES
        (p_student_id, p_quiz_id, p_rank, p_score, v_hash, now());

    RETURN jsonb_build_object('success', true, 'already_issued', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_issue_certificate(uuid, uuid, integer, numeric)
    TO authenticated;

-- ============================================
-- VERIFICATION
-- ============================================
-- As an admin in the app console:
--   await supabase.rpc('admin_issue_certificate', {
--     p_student_id: '<student uuid>', p_quiz_id: '<quiz uuid>',
--     p_rank: 1, p_score: 95
--   });
--   -> { success: true, already_issued: false }
--   repeat -> { success: true, already_issued: true }
-- As a student -> { success: false, error: 'Only admins...' }
--
-- ============================================
-- ROLLBACK (commented)
-- ============================================
-- DROP FUNCTION IF EXISTS public.admin_issue_certificate(uuid, uuid, integer, numeric);
-- (Do NOT drop issued_certificates — it may hold real certificates.)
