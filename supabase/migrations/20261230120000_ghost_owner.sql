-- ============================================================
-- Ghost Owner — hidden super-admin account
--
-- The owner identity is NEVER hardcoded here (public repo). It is
-- stored in public.owner_config under key 'owner_user_id' (the
-- owner's auth.users UUID), seeded once via the service role.
--
-- Grants the owner account a hidden super-admin role:
--   1. owner_config private config table (RLS enabled, no policies
--      => readable only through SECURITY DEFINER functions / service
--      role; invisible to anon and authenticated roles).
--   2. is_ghost_owner() / is_ghost_owner_id() helpers.
--   3. Ensures the account has a public.admins row (super_admin),
--      which automatically exempts it from every staff gate:
--      activation status, phone/WhatsApp gate, onboarding flag,
--      is_account_active() RLS checks, and admin_activation_list.
--   4. student_ambitions: ghost owner can SELECT every row,
--      including students' private (is_private = true) spaces.
--   5. get_monthly_leaderboard: staff accounts (admins table)
--      are excluded from the public leaderboard.
-- ============================================================

-- ── 0. Private owner config (service-role only) ──
CREATE TABLE IF NOT EXISTS public.owner_config (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

ALTER TABLE public.owner_config ENABLE ROW LEVEL SECURITY;
-- Intentionally NO policies: only the table owner / SECURITY DEFINER
-- functions and the service role can read it.
REVOKE ALL ON public.owner_config FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.owner_config TO service_role;

-- ── 1. Ghost-owner helpers ──
CREATE OR REPLACE FUNCTION public.is_ghost_owner()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT auth.uid() IS NOT NULL
       AND auth.uid() = (
           SELECT NULLIF(value, '')::uuid
           FROM public.owner_config
           WHERE key = 'owner_user_id'
       );
$$;

CREATE OR REPLACE FUNCTION public.is_ghost_owner_id(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
    SELECT p_user_id IS NOT NULL
       AND p_user_id = (
           SELECT NULLIF(value, '')::uuid
           FROM public.owner_config
           WHERE key = 'owner_user_id'
       );
$$;

REVOKE ALL ON FUNCTION public.is_ghost_owner() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_ghost_owner_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_ghost_owner() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_ghost_owner_id(UUID) TO authenticated, service_role;

-- ── 2. Ensure the owner account is a super_admin (admins-table member) ──
-- is_admin()/is_platform_staff() treat ANY admins row as staff, so
-- this single row unlocks the admin panel AND every staff exemption.
-- Driven by owner_config so no identifier lives in this file.
INSERT INTO public.admins (user_id, role)
SELECT oc.value::uuid, 'super_admin'
FROM public.owner_config oc
WHERE oc.key = 'owner_user_id'
  AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = oc.value::uuid)
ON CONFLICT (user_id) DO UPDATE SET role = 'super_admin';

-- ── 3. Ghost owner reads ALL student ambitions (even is_private) ──
DROP POLICY IF EXISTS "Ghost owner reads all ambitions" ON public.student_ambitions;
CREATE POLICY "Ghost owner reads all ambitions" ON public.student_ambitions
    FOR SELECT TO authenticated
    USING (public.is_ghost_owner());

-- ── 4. Leaderboard: hide staff accounts (incl. ghost owner) ──
CREATE OR REPLACE FUNCTION public.get_monthly_leaderboard(p_academic_stage text)
 RETURNS TABLE(student_id uuid, display_name text, avatar_url text, average_score numeric, quizzes_completed bigint, rank bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
    RETURN QUERY
    WITH best_attempts AS (
        -- One row per (student, quiz): the best finished attempt this
        -- month for this academic stage. Best = highest percentage,
        -- tie-break = fastest.
        SELECT DISTINCT ON (qa.user_id, qa.quiz_id)
            qa.user_id,
            qa.score,
            qa.total_questions,
            qa.time_taken_seconds,
            qa.finished_at
        FROM public.quiz_attempts qa
        JOIN public.quizzes q ON q.id = qa.quiz_id
        WHERE q.secondary_level = p_academic_stage
          AND qa.finished_at >= DATE_TRUNC('month', NOW())
          AND qa.finished_at <  DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
          AND qa.total_questions > 0
        ORDER BY qa.user_id, qa.quiz_id,
                 qa.percentage_score DESC NULLS LAST,
                 qa.time_taken_seconds ASC NULLS LAST,
                 qa.finished_at ASC
    ),
    monthly_attempts AS (
        SELECT
            ba.user_id,
            AVG(ba.score * 100.0 / NULLIF(ba.total_questions, 0)) AS avg_score,
            COUNT(*) AS total_quizzes
        FROM best_attempts ba
        GROUP BY ba.user_id
        HAVING COUNT(*) > 0
    )
    SELECT
        ma.user_id,
        COALESCE(sp.first_name || ' ' || sp.last_name, au.email, 'Anonymous') AS display_name,
        NULL AS avatar_url,
        ROUND(ma.avg_score, 1) AS average_score,
        ma.total_quizzes AS quizzes_completed,
        ROW_NUMBER() OVER (ORDER BY ma.avg_score DESC) AS rank
    FROM monthly_attempts ma
    LEFT JOIN public.student_profiles sp ON sp.user_id = ma.user_id
    LEFT JOIN auth.users au ON au.id = ma.user_id
    -- Staff accounts never appear on the student leaderboard.
    WHERE NOT EXISTS (
        SELECT 1 FROM public.admins ad WHERE ad.user_id = ma.user_id
    )
    ORDER BY ma.avg_score DESC
    LIMIT 10;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_monthly_leaderboard(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_monthly_leaderboard(text) TO authenticated, service_role;
