-- ============================================
-- 63: FIX BAN APPEALS RLS + SPAM PROTECTION
-- The /banned page inserts { user_id, reason, status, appeal_type:'ban' }
-- WITHOUT created_by. Older installs only had the migration-02 INSERT
-- policy (auth.uid() = created_by), so the insert is rejected with
-- "new row violates row-level security policy for table 'appeals'".
--
-- This migration:
--   1. Ensures appeal_type / user_id columns and nullable content_id exist
--      (idempotent re-application of migration 50 prerequisites).
--   2. Recreates all appeals policies explicitly:
--        - SELECT: own appeals (created_by OR user_id) + admins
--        - INSERT: content appeals by created_by; ban appeals only for
--          self AND only while is_user_banned(auth.uid())
--        - UPDATE/DELETE: admins only (students cannot modify appeals)
--   3. Adds a partial unique index: one pending ban appeal per student.
--   4. Widens the status CHECK so admin 'approved'/'accepted' work.
--
-- NOTE: appeals has NO ban_id column, so "one pending appeal per active
-- ban" is enforced per student (ban_student() keeps a single active ban
-- per student anyway).
-- ============================================

-- --------------------------------------------
-- 1. SCHEMA SAFETY (idempotent)
-- --------------------------------------------
ALTER TABLE public.appeals
    ADD COLUMN IF NOT EXISTS appeal_type TEXT DEFAULT 'content';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'appeals_appeal_type_check'
          AND conrelid = 'public.appeals'::regclass
    ) THEN
        ALTER TABLE public.appeals
            ADD CONSTRAINT appeals_appeal_type_check
            CHECK (appeal_type IN ('content', 'ban'));
    END IF;
END $$;

ALTER TABLE public.appeals
    ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE public.appeals
    ALTER COLUMN content_id DROP NOT NULL;

ALTER TABLE public.appeals
    DROP CONSTRAINT IF EXISTS appeals_content_type_check;

-- status CHECK: allow 'approved'/'accepted' used by the admin panel
-- and content-appeal flows (schema.sql only had
-- pending/reviewing/resolved/rejected).
ALTER TABLE public.appeals
    DROP CONSTRAINT IF EXISTS appeals_status_check;

ALTER TABLE public.appeals
    ADD CONSTRAINT appeals_status_check
    CHECK (status IN ('pending', 'reviewing', 'approved', 'accepted', 'resolved', 'rejected'));

-- --------------------------------------------
-- 2. POLICIES (drop old names + recreate)
-- --------------------------------------------
DROP POLICY IF EXISTS "Users can view own appeals" ON public.appeals;
DROP POLICY IF EXISTS "Authenticated users can create appeals" ON public.appeals;
DROP POLICY IF EXISTS "Users can update own pending appeals" ON public.appeals;
DROP POLICY IF EXISTS "Admins can manage all appeals" ON public.appeals;
DROP POLICY IF EXISTS "appeals_select_own_or_admin" ON public.appeals;
DROP POLICY IF EXISTS "appeals_insert_own" ON public.appeals;
DROP POLICY IF EXISTS "appeals_admin_update" ON public.appeals;
DROP POLICY IF EXISTS "appeals_admin_delete" ON public.appeals;

-- SELECT: students see only their own appeals; admins see all
CREATE POLICY "appeals_select_own_or_admin" ON public.appeals
    FOR SELECT TO authenticated
    USING (
        created_by = auth.uid()
        OR user_id = auth.uid()
        OR public.is_admin(auth.uid())
    );

-- INSERT:
--   * ban appeals  -> user_id must be self AND student must currently
--                     have an active ban (is_user_banned)
--   * other appeals-> created_by must be self (content appeals flow)
CREATE POLICY "appeals_insert_own" ON public.appeals
    FOR INSERT TO authenticated
    WITH CHECK (
        (
            COALESCE(appeal_type, 'content') = 'ban'
            AND user_id = auth.uid()
            AND public.is_user_banned(auth.uid())
        )
        OR (
            COALESCE(appeal_type, 'content') <> 'ban'
            AND created_by = auth.uid()
        )
    );

-- UPDATE: admins only (students cannot edit appeals)
CREATE POLICY "appeals_admin_update" ON public.appeals
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- DELETE: admins only
CREATE POLICY "appeals_admin_delete" ON public.appeals
    FOR DELETE TO authenticated
    USING (public.is_admin(auth.uid()));

-- --------------------------------------------
-- 3. ANTI-SPAM: one pending ban appeal per student
-- --------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS appeals_one_pending_ban_per_student
    ON public.appeals (user_id)
    WHERE appeal_type = 'ban' AND status = 'pending';

-- --------------------------------------------
-- VERIFICATION
-- --------------------------------------------
SELECT policyname, cmd, permissive FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'appeals'
ORDER BY policyname;
