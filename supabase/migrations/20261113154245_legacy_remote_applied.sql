-- Legacy remote migration 20261113154245
-- This version was already applied to the remote database before the local
-- migrations directory was (re)introduced. Kept as a no-op placeholder so
-- `supabase migration list` / `db push` stay consistent. The authoritative
-- SQL for this era lives in supabase/archived_sql/.
SELECT 1;
