-- =====================================================================
-- Migration 100: remove user_roles from the supabase_realtime publication
--
-- Verified: NO realtime subscription on user_roles exists in the
-- codebase (grep src/ for channel/postgres_changes on user_roles — the
-- only profiles subscription is UserManagement.tsx which stays, since
-- profiles remains in the publication and is admin-scoped in the UI).
--
-- user_roles contains role assignments — broadcasting its changes to
-- every connected client leaks who is admin/teacher and when roles
-- change. Removing it from the publication stops the stream at the
-- source; RLS still applies to direct table reads.
-- =====================================================================

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'user_roles'
    ) THEN
        ALTER PUBLICATION supabase_realtime DROP TABLE public.user_roles;
    END IF;
END $$;

-- =====================================================================
-- Manual verification:
--   SELECT tablename FROM pg_publication_tables
--   WHERE pubname='supabase_realtime' AND tablename='user_roles';
--   -- expected: 0 rows
--   -- admin dashboards still work (they poll / refetch, not subscribe)
-- =====================================================================

-- =====================================================================
-- ROLLBACK
-- =====================================================================
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.user_roles;
