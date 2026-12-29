-- ============================================================
-- Activation lockdown: close the "no row => active" fallback.
--
-- Previously a student with NO row in student_activation_profiles was
-- treated as active at the DB level (is_account_active => true and
-- get_my_activation_status => 'active'), so the WhatsApp verification
-- gate was only enforced by the UI. Now any non-staff account without
-- an activation row is considered NOT activated on the server too:
--
--   * is_account_active(uuid)      -> false when no row exists
--   * get_my_activation_status()   -> 'pending' + needs_setup when no row
--   * admin_activation_list()      -> no-row students counted as 'pending'
--   * ensure_my_activation_profile -> never creates rows for staff
--
-- Staff exemption: anyone listed in public.admins (admin, super_admin,
-- doctor, viewer, ...) is never gated — same rule the frontend applies.
-- ============================================================

-- Staff = admins-table member (any role) OR the wider is_admin() roles.
CREATE OR REPLACE FUNCTION public.is_platform_staff(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_user_id IS NULL THEN
        RETURN false;
    END IF;
    RETURN public.is_admin(p_user_id)
        OR EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_user_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_my_activation_status()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid    UUID := auth.uid();
    v_staff  BOOLEAN;
    r        public.student_activation_profiles%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;

    v_staff := public.is_platform_staff(v_uid);

    SELECT * INTO r FROM public.student_activation_profiles WHERE user_id = v_uid;

    IF NOT FOUND THEN
        -- No activation row: staff stay active; everyone else must go
        -- through WhatsApp verification before touching protected tables.
        IF v_staff THEN
            RETURN jsonb_build_object(
                'account_status','active',
                'student_phone',NULL,
                'parent_phone',NULL,
                'verification_code',NULL,
                'student_phone_verified',false,
                'parent_phone_verified',false,
                'admin_notes',NULL,
                'activated_at',NULL,
                'has_activation_row',false,
                'needs_setup',false,
                'is_admin',true
            );
        END IF;
        RETURN jsonb_build_object(
            'account_status','pending',
            'student_phone',NULL,
            'parent_phone',NULL,
            'verification_code',NULL,
            'student_phone_verified',false,
            'parent_phone_verified',false,
            'admin_notes',NULL,
            'activated_at',NULL,
            'has_activation_row',false,
            'needs_setup',true,
            'is_admin',false
        );
    END IF;

    RETURN jsonb_build_object(
        'account_status', r.account_status,
        'student_phone', r.student_phone,
        'parent_phone', r.parent_phone,
        'verification_code', r.verification_code,
        'student_phone_verified', r.student_phone_verified,
        'parent_phone_verified', r.parent_phone_verified,
        'admin_notes', r.admin_notes,
        'activated_at', r.activated_at,
        'has_activation_row', true,
        'needs_setup', (
            r.student_phone IS NULL OR btrim(r.student_phone) = ''
            OR r.parent_phone IS NULL OR btrim(r.parent_phone) = ''
        ),
        'is_admin', v_staff
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_account_active(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_status  TEXT;
    v_student TEXT;
    v_parent  TEXT;
BEGIN
    IF p_user_id IS NULL THEN
        RETURN false;
    END IF;
    -- Staff (admins/doctors/viewers/any admins-table role) are never
    -- blocked by the student activation system.
    IF public.is_platform_staff(p_user_id) THEN
        RETURN true;
    END IF;
    SELECT account_status, student_phone, parent_phone
      INTO v_status, v_student, v_parent
      FROM public.student_activation_profiles
     WHERE user_id = p_user_id;
    -- No row => not activated => gated at DB level too.
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF COALESCE(v_status,'active') <> 'active' THEN
        RETURN false;
    END IF;
    -- Active but missing either phone => still gated until phones are saved
    -- and WhatsApp verification completes.
    RETURN (
        v_student IS NOT NULL AND btrim(v_student) <> ''
        AND v_parent IS NOT NULL AND btrim(v_parent) <> ''
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_my_activation_profile()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;
    -- Staff never get activation rows.
    IF public.is_platform_staff(v_uid) THEN
        RETURN public.get_my_activation_status();
    END IF;
    INSERT INTO public.student_activation_profiles (user_id, account_status)
    VALUES (v_uid, 'pending')
    ON CONFLICT (user_id) DO NOTHING;
    RETURN public.get_my_activation_status();
END;
$$;

-- Admin list: students with no activation row are pending, not active.
CREATE OR REPLACE FUNCTION public.admin_activation_list(
    p_tab       TEXT DEFAULT 'pending',
    p_search    TEXT DEFAULT '',
    p_page      INTEGER DEFAULT 1,
    p_page_size INTEGER DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_phone   TEXT;
    v_digits  TEXT;
    v_offset  INTEGER;
    v_result  JSONB;
BEGIN
    IF NOT public.is_activation_admin() THEN
        RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
    END IF;

    v_phone  := public.normalize_egyptian_phone(p_search);
    v_digits := regexp_replace(coalesce(p_search,''), '\D', '', 'g');
    v_offset := GREATEST((coalesce(p_page,1)-1),0) * GREATEST(coalesce(p_page_size,20),1);

    WITH base AS (
        SELECT
            u.id,
            u.email,
            u.created_at,
            u.last_sign_in_at,
            COALESCE(
                NULLIF(btrim(coalesce(p.full_name,'')),'') ,
                NULLIF(btrim(coalesce(p.display_name,'')),'') ,
                NULLIF(btrim(coalesce(sp.first_name,'') || ' ' || coalesce(sp.last_name,'')),'') ,
                NULLIF(btrim(coalesce(u.raw_user_meta_data->>'full_name','')),''),
                u.email
            ) AS full_name,
            COALESCE(p.academic_level, sp.academic_level, u.raw_user_meta_data->>'academic_level') AS academic_level,
            COALESCE(a.account_status,'pending') AS account_status,
            a.student_phone,
            a.parent_phone,
            a.verification_code,
            COALESCE(a.student_phone_verified,false) AS student_phone_verified,
            COALESCE(a.parent_phone_verified,false)  AS parent_phone_verified,
            a.admin_notes,
            a.activated_at,
            a.created_at AS activation_created_at,
            COALESCE(a.created_at, u.created_at) AS sort_at
        FROM auth.users u
        LEFT JOIN public.profiles p           ON p.id = u.id
        LEFT JOIN public.student_profiles sp   ON sp.user_id = u.id
        LEFT JOIN public.student_activation_profiles a ON a.user_id = u.id
        WHERE NOT EXISTS (
            SELECT 1 FROM public.admins ad WHERE ad.user_id = u.id
        )
    ),
    filtered AS (
        SELECT *
        FROM base b
        WHERE
            (p_search IS NULL OR btrim(p_search) = '')
            OR (
                v_phone IS NOT NULL
                AND (b.student_phone = v_phone OR b.parent_phone = v_phone)
            )
            OR (
                v_digits <> ''
                AND (
                    coalesce(b.student_phone,'') LIKE '%' || v_digits || '%'
                    OR coalesce(b.parent_phone,'')  LIKE '%' || v_digits || '%'
                    OR coalesce(b.verification_code,'') LIKE '%' || upper(v_digits) || '%'
                )
            )
            OR (
                btrim(p_search) <> ''
                AND (
                    lower(coalesce(b.full_name,'')) LIKE '%' || lower(btrim(p_search)) || '%'
                    OR lower(coalesce(b.email,''))    LIKE '%' || lower(btrim(p_search)) || '%'
                )
            )
    ),
    counts AS (
        SELECT
            count(*) AS all_count,
            count(*) FILTER (WHERE account_status='pending')   AS pending_count,
            count(*) FILTER (WHERE account_status='active')    AS active_count,
            count(*) FILTER (WHERE account_status='rejected')  AS rejected_count,
            count(*) FILTER (WHERE account_status='suspended') AS suspended_count
        FROM filtered
    ),
    tabbed AS (
        SELECT *
        FROM filtered
        WHERE CASE coalesce(nullif(btrim(p_tab),''),'pending')
            WHEN 'pending'   THEN account_status='pending'
            WHEN 'active'    THEN account_status='active'
            WHEN 'rejected'  THEN account_status='rejected'
            WHEN 'suspended' THEN account_status='suspended'
            ELSE true
        END
    ),
    paged AS (
        SELECT *
        FROM tabbed
        ORDER BY sort_at DESC NULLS LAST, id
        LIMIT GREATEST(coalesce(p_page_size,20),1)
        OFFSET v_offset
    )
    SELECT jsonb_build_object(
        'rows', COALESCE((
            SELECT jsonb_agg(to_jsonb(x) ORDER BY x.sort_at DESC NULLS LAST, x.id)
            FROM paged x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM tabbed),
        'page', GREATEST(coalesce(p_page,1),1),
        'page_size', GREATEST(coalesce(p_page_size,20),1),
        'counts', (SELECT jsonb_build_object(
            'all', all_count,
            'pending', pending_count,
            'active', active_count,
            'rejected', rejected_count,
            'suspended', suspended_count
        ) FROM counts)
    ) INTO v_result;

    RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.is_platform_staff(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_activation_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_account_active(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.ensure_my_activation_profile() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_activation_list(TEXT,TEXT,INTEGER,INTEGER) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_platform_staff(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_my_activation_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_account_active(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ensure_my_activation_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_activation_list(TEXT,TEXT,INTEGER,INTEGER) TO authenticated;
