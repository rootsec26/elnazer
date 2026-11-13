-- ============================================
-- 70: ADMIN-ONLY RPC FOR PROFILE CERTIFICATE FALLBACK
--
-- HonorRoll's normalized path inserts into issued_certificates. When that
-- table is unavailable, the fallback historically did:
--   SELECT certificates FROM profiles WHERE id = <student>
--   UPDATE profiles SET certificates = <existing + new>
-- Both statements run as `authenticated`, so column-level UPDATE grants on
-- profiles would block them — including for admins, who also connect as
-- `authenticated`.
--
-- This SECURITY DEFINER function performs the read/append/write server-side
-- and checks public.is_admin(auth.uid()) itself. It is idempotent per
-- (student, quiz): if the quiz certificate is already in the JSON array it
-- returns success without duplicating it.
--
-- NOT APPLIED by this change — run manually in the Supabase SQL editor when
-- ready, after reviewing the profiles.certificates column type.
-- ============================================

-- Ensure the fallback JSON column exists. If it already exists as `json`
-- instead of `jsonb`, verify manually before running — the function below
-- assumes jsonb.
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS certificates jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.admin_append_profile_certificate(
    p_student_id uuid,
    p_quiz_id uuid,
    p_quiz_title text,
    p_rank integer,
    p_score numeric,
    p_issued_at timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_admin_id uuid := auth.uid();
    v_existing jsonb;
    v_certificate jsonb;
BEGIN
    IF v_admin_id IS NULL OR NOT public.is_admin(v_admin_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only admins can issue certificates');
    END IF;

    IF p_student_id IS NULL OR p_quiz_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'student_id and quiz_id are required');
    END IF;

    SELECT certificates INTO v_existing
    FROM public.profiles
    WHERE id = p_student_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Student profile not found');
    END IF;

    v_existing := COALESCE(v_existing, '[]'::jsonb);
    IF jsonb_typeof(v_existing) <> 'array' THEN
        v_existing := '[]'::jsonb;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_existing) AS cert
        WHERE cert ->> 'quiz_id' = p_quiz_id::text
    ) THEN
        RETURN jsonb_build_object('success', true, 'already_issued', true);
    END IF;

    v_certificate := jsonb_build_object(
        'quiz_id', p_quiz_id,
        'quiz_title', p_quiz_title,
        'rank', p_rank,
        'score', p_score,
        'issued_at', COALESCE(p_issued_at, now())
    );

    UPDATE public.profiles
    SET certificates = v_existing || v_certificate,
        updated_at = now()
    WHERE id = p_student_id;

    RETURN jsonb_build_object('success', true, 'already_issued', false);
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_append_profile_certificate(uuid, uuid, text, integer, numeric, timestamptz)
    TO authenticated;

-- ============================================
-- VERIFICATION (SQL editor)
-- ============================================
-- As an admin in the app console:
--   await supabase.rpc('admin_append_profile_certificate', {
--     p_student_id: '<student uuid>',
--     p_quiz_id: '<quiz uuid>',
--     p_quiz_title: 'Quiz title',
--     p_rank: 1,
--     p_score: 95
--   });
--   -> expect { success: true, already_issued: false }
--   repeat -> expect { success: true, already_issued: true }
-- As a student -> expect { success: false, error: 'Only admins...' }
--
-- ============================================
-- ROLLBACK (commented)
-- ============================================
-- DROP FUNCTION IF EXISTS public.admin_append_profile_certificate(uuid, uuid, text, integer, numeric, timestamptz);
-- (Do NOT drop profiles.certificates here — other code may already use it.)
