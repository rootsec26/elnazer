-- Signup wizard draft persistence: save academic data + phones directly to
-- the DB the moment each wizard step completes, instead of relying on
-- sessionStorage (which is lost across the Electron/browser handoff).
--
-- Does NOT mark the account pending or generate a verification code — that
-- still happens only via submit_student_verification on the final step.

CREATE OR REPLACE FUNCTION public.save_signup_draft(
    p_full_name text DEFAULT NULL,
    p_academic_level text DEFAULT NULL,
    p_student_phone text DEFAULT NULL,
    p_parent_phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_student text := NULLIF(regexp_replace(COALESCE(p_student_phone, ''), '[^0-9+]', '', 'g'), '');
    v_parent text := NULLIF(regexp_replace(COALESCE(p_parent_phone, ''), '[^0-9+]', '', 'g'), '');
    v_name text := NULLIF(btrim(COALESCE(p_full_name, '')), '');
    v_level text := NULLIF(btrim(COALESCE(p_academic_level, '')), '');
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    -- Phones must be valid Egyptian mobiles when provided, and different.
    IF v_student IS NOT NULL OR v_parent IS NOT NULL THEN
        IF v_student IS NULL OR v_parent IS NULL THEN
            RETURN jsonb_build_object('success', false, 'error', 'phones_required');
        END IF;
        -- normalize: keep digits only, convert local 01x -> 20x form used by
        -- submit_student_verification (it accepts both, we store canonical).
        v_student := regexp_replace(v_student, '^\+?20', '20');
        v_parent  := regexp_replace(v_parent,  '^\+?20', '20');
        IF v_student !~ '^20(10|11|12|15)[0-9]{8}$'
           OR v_parent  !~ '^20(10|11|12|15)[0-9]{8}$' THEN
            RETURN jsonb_build_object('success', false, 'error', 'invalid_phone');
        END IF;
        IF v_student = v_parent THEN
            RETURN jsonb_build_object('success', false, 'error', 'phones_must_differ');
        END IF;
    END IF;

    IF v_name IS NOT NULL OR v_level IS NOT NULL THEN
        UPDATE public.profiles
        SET full_name      = COALESCE(v_name,  full_name),
            academic_level = COALESCE(v_level, academic_level),
            updated_at     = now()
        WHERE id = v_uid;
    END IF;

    IF v_student IS NOT NULL THEN
        -- Only write phones while the account is still awaiting setup;
        -- never overwrite admin-confirmed numbers.
        UPDATE public.student_activation_profiles
        SET student_phone = v_student,
            parent_phone  = v_parent,
            updated_at    = now()
        WHERE user_id = v_uid
          AND (student_phone_verified IS NOT TRUE)
          AND (parent_phone_verified  IS NOT TRUE);
        IF NOT FOUND THEN
            -- Row may not exist yet (ensure_my_activation_profile creates it
            -- on the client before this call). Create a minimal draft row.
            INSERT INTO public.student_activation_profiles (
                user_id, student_phone, parent_phone, account_status
            ) VALUES (
                v_uid, v_student, v_parent, 'pending'
            )
            ON CONFLICT (user_id) DO UPDATE
            SET student_phone = EXCLUDED.student_phone,
                parent_phone  = EXCLUDED.parent_phone,
                updated_at    = now()
            WHERE student_activation_profiles.student_phone_verified IS NOT TRUE
              AND student_activation_profiles.parent_phone_verified  IS NOT TRUE;
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.save_signup_draft(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_signup_draft(text, text, text, text) TO authenticated, service_role;
