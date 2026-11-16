-- =====================================================================
-- SELECT-only audit: users whose role exists ONLY in user_metadata
-- (raw_user_meta_data / raw_app_meta_data) and NOT in user_roles/admins.
--
-- Purpose: migration 105 made check_user_access trust user_roles/admins
-- instead of user_metadata. Anyone relying on metadata-only roles
-- (teacher/admin) loses that bypass — this query sizes that population.
-- Returns counts + role labels only — NO emails, NO PII.
-- =====================================================================

WITH meta_roles AS (
    SELECT
        u.id,
        COALESCE(u.raw_user_meta_data->>'role',
                 u.raw_user_meta_data->>'admin_role',
                 u.raw_app_meta_data->>'role',
                 u.raw_app_meta_data->>'admin_role') AS meta_role
    FROM auth.users u
    WHERE COALESCE(u.raw_user_meta_data->>'role',
                   u.raw_user_meta_data->>'admin_role',
                   u.raw_app_meta_data->>'role',
                   u.raw_app_meta_data->>'admin_role') IS NOT NULL
),
server_roles AS (
    SELECT user_id AS id FROM public.user_roles
    UNION
    SELECT user_id FROM public.admins
)
SELECT
    mr.meta_role,
    COUNT(*) AS users_with_metadata_only_role
FROM meta_roles mr
WHERE mr.meta_role IN ('teacher', 'admin', 'super_admin', 'doctor')
  AND mr.id NOT IN (SELECT id FROM server_roles)
GROUP BY mr.meta_role
ORDER BY users_with_metadata_only_role DESC;

-- Companion: how many users have server-side teacher/admin roles at all?
SELECT 'server_side_roles' AS info, role, COUNT(*) AS n
FROM public.user_roles
WHERE role IN ('teacher', 'admin', 'super_admin', 'doctor')
GROUP BY role;
SELECT 'admins_table' AS info, role, COUNT(*) AS n
FROM public.admins GROUP BY role;
