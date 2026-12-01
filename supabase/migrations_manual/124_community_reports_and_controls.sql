-- =====================================================================
-- Migration 124: Community hardening round 2
--
-- 1) Username blacklist expansion: block impersonation-prone handles
--    (mr_nada / mr_mido / mr_muhammed / rootsec / elnazer / google /
--    facebook and anything that points at those names). The check runs
--    on underscore/digit boundaries so "mr_mido_99" and "google_support"
--    are blocked but unrelated handles are not.
-- 2) Admin member removal: remove_community_member() lets platform
--    admins kick any student out of a group entirely (not just mute/ban).
--    Admins cannot remove themselves or other platform admins.
-- 3) Message deletion by admins already works through
--    delete_community_message() (community_can_moderate covers platform
--    admins) — no change needed there.
-- 4) community_reports: students can report another member of a group
--    with a reason + details; admins review reports in the dashboard.
-- 5) get_community_members: open to every approved member (was
--    moderators-only) so students can see who is in their group.
-- Safe to run multiple times (idempotent).
-- =====================================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Expanded username blacklist
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.username_is_reserved(p_username text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v text := public.normalize_username(p_username);
    -- Stems that indicate impersonation of staff / the platform / brands.
    -- Matched on start/end/underscore/digit boundaries so e.g. "mido_99"
    -- and "the_mido" are blocked while unrelated handles pass.
    v_stems text[] := ARRAY[
        -- exact staff/platform names
        'admin', 'administrator', 'root', 'system', 'support', 'help',
        'official', 'staff', 'moderator', 'mod', 'security', 'api', 'www',
        'mail', 'email', 'null', 'undefined', 'anonymous', 'user',
        'username', 'profile', 'settings', 'login', 'signup', 'verify',
        'verification', 'teacher', 'student', 'doctor', 'superadmin',
        'super_admin', 'alnazir', 'al_nazir', 'nazir',
        -- protected people / roles
        'nada', 'mido', 'muhammed', 'muhammad', 'mohamed', 'mohammed',
        'mrmido', 'rootsec', 'elnazer', 'elnazir', 'nazer',
        -- brands / companies (impersonation)
        'google', 'facebook', 'instagram', 'whatsapp', 'telegram',
        'meta', 'netflix', 'amazon', 'apple', 'microsoft', 'samsung'
    ];
    v_pattern text;
BEGIN
    IF v IS NULL THEN
        RETURN false;
    END IF;

    -- Exact-match list (kept for clarity; the pattern below also covers it).
    IF v = ANY (ARRAY[
        'admin', 'administrator', 'root', 'system', 'support', 'help',
        'official', 'staff', 'moderator', 'mod', 'security', 'api', 'www',
        'mail', 'email', 'null', 'undefined', 'anonymous', 'user',
        'username', 'profile', 'settings', 'login', 'signup', 'verify',
        'verification', 'teacher', 'student', 'doctor', 'superadmin',
        'super_admin', 'alnazir', 'al_nazir', 'nazir'
    ]) THEN
        RETURN true;
    END IF;

    -- Boundary match: stem surrounded by start/end, '_' or digits.
    -- e.g. mr_nada, nada_2024, mido99, the_mido, google_support.
    v_pattern := '(^|[_0-9])(' || array_to_string(v_stems, '|') || ')([_0-9]|$)';
    IF v ~ v_pattern THEN
        RETURN true;
    END IF;

    -- Prefix match for the strongest impersonation stems: catches
    -- "midooz", "googl3"-style drift and "mr_mido_fan" variants that the
    -- boundary regex misses when extra letters trail the stem.
    IF v ~ ('^(' || array_to_string(ARRAY[
        'nada', 'mido', 'mrnada', 'mrmido', 'muhammed', 'muhammad', 'mohamed', 'mohammed',
        'rootsec', 'elnazer', 'elnazir', 'google', 'facebook', 'whatsapp',
        'instagram', 'telegram', 'netflix', 'amazon', 'microsoft', 'samsung'
    ], '|') || ')') THEN
        RETURN true;
    END IF;

    RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.username_is_reserved(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.username_is_reserved(text) TO service_role;

-- Clear handles that violate the expanded blacklist so impersonating
-- accounts lose their username and are pushed through onboarding again.
-- Platform admins keep theirs (migration context: auth.uid() IS NULL).
UPDATE public.profiles p
SET username = NULL
WHERE p.username IS NOT NULL
  AND public.username_is_reserved(p.username)
  AND NOT EXISTS (
      SELECT 1 FROM public.admins a WHERE a.user_id = p.id
  );

-- ------------------------------------------------------------
-- 2. remove_community_member: platform admin kicks a student
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.remove_community_member(
    p_group_id uuid,
    p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    -- Platform admins only (not group-level moderators).
    IF NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    -- Cannot remove yourself or another platform admin.
    IF p_user_id = v_uid OR public.community_user_is_admin(p_user_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    DELETE FROM public.community_group_members
    WHERE group_id = p_group_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Clear any pending/rejected join request so a re-join starts clean.
    DELETE FROM public.community_join_requests
    WHERE group_id = p_group_id AND user_id = p_user_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.remove_community_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_community_member(uuid, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 3. community_reports table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.community_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.community_groups(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reported_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    message_id UUID REFERENCES public.community_messages(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    details TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'reviewed', 'dismissed')),
    review_note TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_reports_status_idx
    ON public.community_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS community_reports_group_idx
    ON public.community_reports (group_id, created_at DESC);
-- One open report per reporter -> reported user per group.
CREATE UNIQUE INDEX IF NOT EXISTS community_reports_pending_uidx
    ON public.community_reports (group_id, reporter_id, reported_user_id)
    WHERE status = 'pending';

ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;
-- No direct table policies for students: all access via SECURITY DEFINER RPCs.
-- Admin-only SELECT policy exists solely so Supabase Realtime can deliver
-- events to admin subscribers (same pattern as community_join_requests).
DROP POLICY IF EXISTS community_reports_admin_select ON public.community_reports;
CREATE POLICY community_reports_admin_select
    ON public.community_reports
    FOR SELECT TO authenticated
    USING (public.community_user_is_admin(auth.uid()));

REVOKE ALL ON public.community_reports FROM anon, authenticated;
GRANT SELECT ON public.community_reports TO authenticated;

-- ------------------------------------------------------------
-- 4. submit_community_report: student reports another member
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_community_report(
    p_group_id uuid,
    p_reported_user_id uuid,
    p_reason text,
    p_details text DEFAULT NULL,
    p_message_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_reason text := btrim(COALESCE(p_reason, ''));
    v_details text := NULLIF(btrim(COALESCE(p_details, '')), '');
    v_report_id uuid;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    IF p_reported_user_id IS NULL OR p_reported_user_id = v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    IF char_length(v_reason) = 0 OR char_length(v_reason) > 60 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;
    IF v_details IS NOT NULL AND char_length(v_details) > 2000 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    -- Reporter must be an approved, non-banned member of the group.
    IF NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = v_uid
          AND NOT public.community_member_is_banned(m)
    ) AND NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- Reported user must belong to the same group.
    IF NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = p_reported_user_id
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    -- If a message is referenced it must live in this group.
    IF p_message_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.community_messages msg
        WHERE msg.id = p_message_id AND msg.group_id = p_group_id
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    INSERT INTO public.community_reports (
        group_id, reporter_id, reported_user_id, message_id, reason, details
    ) VALUES (
        p_group_id, v_uid, p_reported_user_id, p_message_id, v_reason, v_details
    )
    ON CONFLICT (group_id, reporter_id, reported_user_id) WHERE status = 'pending'
    DO NOTHING
    RETURNING id INTO v_report_id;

    IF v_report_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'already_reported');
    END IF;

    RETURN jsonb_build_object('success', true, 'report_id', v_report_id);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_community_report(uuid, uuid, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_community_report(uuid, uuid, text, text, uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 5. Admin report RPCs
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_community_reports(
    p_status text DEFAULT NULL,
    p_limit integer DEFAULT 200
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'reports', COALESCE((
            SELECT jsonb_agg(row_data ORDER BY row_data->>'created_at' DESC)
            FROM (
                SELECT jsonb_build_object(
                    'id', r.id,
                    'group_id', r.group_id,
                    'group_slug', g.slug,
                    'group_name_ar', g.name_ar,
                    'group_name_en', g.name_en,
                    'group_kind', g.kind,
                    'batch_key', g.batch_key,
                    'reporter_id', r.reporter_id,
                    'reported_user_id', r.reported_user_id,
                    'message_id', r.message_id,
                    'reason', r.reason,
                    'details', r.details,
                    'status', r.status,
                    'review_note', r.review_note,
                    'reviewed_at', r.reviewed_at,
                    'created_at', r.created_at,
                    'reporter_username', rp.username,
                    'reporter_display_name', COALESCE(rp.display_name, rp.full_name),
                    'reporter_email', rp.email,
                    'reporter_avatar_url', rp.avatar_url,
                    'reported_username', sp.username,
                    'reported_display_name', COALESCE(sp.display_name, sp.full_name),
                    'reported_email', sp.email,
                    'reported_avatar_url', sp.avatar_url,
                    'message_content', msg.content,
                    'message_created_at', msg.created_at
                ) AS row_data
                FROM public.community_reports r
                JOIN public.community_groups g ON g.id = r.group_id
                LEFT JOIN public.profiles rp ON rp.id = r.reporter_id
                LEFT JOIN public.profiles sp ON sp.id = r.reported_user_id
                LEFT JOIN public.community_messages msg ON msg.id = r.message_id
                WHERE (p_status IS NULL OR r.status = p_status)
                ORDER BY r.created_at DESC
                LIMIT LEAST(GREATEST(COALESCE(p_limit, 200), 1), 500)
            ) sub
        ), '[]'::jsonb)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_review_community_report(
    p_report_id uuid,
    p_status text,
    p_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_note text := NULLIF(btrim(COALESCE(p_note, '')), '');
BEGIN
    IF v_uid IS NULL OR NOT public.community_user_is_admin(v_uid) THEN
        RETURN jsonb_build_object('success', false, 'error', 'forbidden');
    END IF;

    IF p_status NOT IN ('reviewed', 'dismissed') THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;
    IF v_note IS NOT NULL AND char_length(v_note) > 1000 THEN
        RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
    END IF;

    UPDATE public.community_reports
    SET status = p_status,
        review_note = v_note,
        reviewed_by = v_uid,
        reviewed_at = now()
    WHERE id = p_report_id
      AND status = 'pending';

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_found');
    END IF;

    RETURN jsonb_build_object('success', true, 'status', p_status);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_community_reports(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_review_community_report(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_community_reports(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_review_community_report(uuid, text, text) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 6. get_community_members: open to every approved member
--    (moderators still get the same payload; regular members can now
--    see who is in the group. Banned members cannot list.)
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_community_members(p_group_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_uid uuid := auth.uid();
    v_is_moderator boolean;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'unauthorized');
    END IF;

    -- Any approved, non-banned member may list members. Platform admins
    -- count as members implicitly.
    v_is_moderator := public.community_can_moderate(p_group_id, v_uid);
    IF NOT v_is_moderator AND NOT EXISTS (
        SELECT 1
        FROM public.community_group_members m
        WHERE m.group_id = p_group_id
          AND m.user_id = v_uid
          AND NOT public.community_member_is_banned(m)
    ) THEN
        RETURN jsonb_build_object('success', false, 'error', 'not_member');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'is_moderator', v_is_moderator,
        'members', COALESCE((
            SELECT jsonb_agg(
                jsonb_build_object(
                    'user_id', m.user_id,
                    'role', m.role,
                    'display_name', COALESCE(p.display_name, p.full_name),
                    'username', p.username,
                    'avatar_url', p.avatar_url,
                    'muted_until', CASE WHEN v_is_moderator THEN m.muted_until ELSE NULL END,
                    'banned_at', CASE WHEN v_is_moderator THEN m.banned_at ELSE NULL END,
                    'banned_until', CASE WHEN v_is_moderator THEN m.banned_until ELSE NULL END,
                    'banned_reason', CASE WHEN v_is_moderator THEN m.banned_reason ELSE NULL END,
                    'joined_at', m.joined_at
                )
                ORDER BY m.joined_at DESC
            )
            FROM public.community_group_members m
            LEFT JOIN public.profiles p ON p.id = m.user_id
            WHERE m.group_id = p_group_id
              AND (v_is_moderator OR NOT public.community_member_is_banned(m))
        ), '[]'::jsonb)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_community_members(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_community_members(uuid) TO authenticated, service_role;

-- ------------------------------------------------------------
-- 7. Realtime: reports feed for the admin dashboard
-- ------------------------------------------------------------
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'community_reports'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.community_reports;
        END IF;
    END IF;
END $$;

COMMIT;

-- =====================================================================
-- Verification:
--   SELECT is_username_available('mr_mido');        -- false now
--   SELECT submit_community_report('<group>', '<user>', 'spam', 'details');
--   SELECT admin_get_community_reports('pending');
--   SELECT remove_community_member('<group>', '<student>');
--   SELECT get_community_members('<group>');        -- works for members
-- =====================================================================
