-- ============================================================================
-- MIGRATION 58: FULL QUIZZES RLS RESET (FIX 403 READS + 42501 "users" ON CREATE)
-- Date: 2026-08-13
-- Purpose:
--   Fix two recurring failures in the Quiz workflow:
--   1. `quizzes?select=*` and `quizzes?select=id` returning HTTP 403
--      (read is blocked for authenticated users).
--   2. Creating a quiz failing with
--      `42501 permission denied for table users` because legacy quiz policies
--      were gated only by `public.is_admin(auth.uid())` and some legacy
--      policies/functions reference `auth.users`, which the `authenticated`
--      role has no privilege on.
--
--   Solution: reset every policy on quizzes + quiz_display_settings +
--   quiz_questions to an OWNER-OR-ADMIN model. The RLS expressions use ONLY
--   `auth.uid() = user_id` and an inline subquery on `public.admins`
--   (never `auth.users`). Table-level GRANTs are restored for all quiz tables
--   and the dictionaries (grades, units, courses) the Create Quiz modal needs.
--
--   Safe to run multiple times (idempotent).
-- ============================================================================

-- ============================================================================
-- 1. GUARANTEE ADMIN HELPER FUNCTIONS (SECURITY DEFINER, safe search_path)
--    Some existing RLS policies (migrations 55/56/57) reference these, so
--    make sure they exist and cannot be blocked by RLS mid-checks.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_super_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = user_uuid
        AND role = 'super_admin'
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_admin(user_uuid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = user_uuid
        AND role IN ('super_admin', 'admin', 'doctor')
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO authenticated;

-- ============================================================================
-- 2. ADMINS TABLE: authenticated must be able to read it
--    Every RLS policy that checks `EXISTS (SELECT 1 FROM public.admins ...)`
--    for the caller requires table-level SELECT on public.admins for the
--    invoking role.
-- ============================================================================

ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admins_select_authenticated" ON public.admins;
CREATE POLICY "admins_select_authenticated"
ON public.admins
FOR SELECT
TO authenticated
USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admins TO authenticated;

-- ============================================================================
-- 3. TABLE-LEVEL GRANTS (authenticated)
--    RLS policies filter rows, but without GRANTs every request is 403.
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quizzes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_questions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_attempts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_display_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.grades TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.units TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.courses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.summaries TO authenticated;
GRANT SELECT ON public.quizzes_with_ratings TO authenticated;
GRANT SELECT ON public.summaries_with_ratings TO authenticated;

-- ============================================================================
-- 4. RESET quizzes RLS POLICIES
--    Owner-or-admin everywhere. No reference to auth.users anywhere.
-- ============================================================================

ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;

-- Drop every policy ever created on quizzes (conflicting legacy set)
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quizzes'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.quizzes', pol.policyname);
    END LOOP;
END $$;

-- SELECT: published quizzes for everyone, owner can read own drafts,
--         admins (super_admin/admin/doctor) can read everything.
CREATE POLICY "quizzes_select_published_or_owner_or_admin"
ON public.quizzes
FOR SELECT
TO authenticated, anon
USING (
    status = 'published'
    OR auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
);

-- INSERT: the creator owns the row; admins may insert for others.
CREATE POLICY "quizzes_insert_owner_or_admin"
ON public.quizzes
FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
);

-- UPDATE: owner updates their own quiz; admins update any.
CREATE POLICY "quizzes_update_owner_or_admin"
ON public.quizzes
FOR UPDATE
TO authenticated
USING (
    auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
)
WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
);

-- DELETE: admin only (matches existing admin dashboard behaviour).
CREATE POLICY "quizzes_delete_admin"
ON public.quizzes
FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
);

-- ============================================================================
-- 5. RESET quiz_display_settings RLS POLICIES
--    Mirror the ownership model through the parent quiz.
-- ============================================================================

ALTER TABLE public.quiz_display_settings ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quiz_display_settings'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.quiz_display_settings', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "quiz_display_settings_select"
ON public.quiz_display_settings
FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.status = 'published'
            OR q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
);

CREATE POLICY "quiz_display_settings_insert_update"
ON public.quiz_display_settings
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
);

-- ============================================================================
-- 6. RESET quiz_questions RLS POLICIES (inherit from parent quiz)
-- ============================================================================

ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quiz_questions'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.quiz_questions', pol.policyname);
    END LOOP;
END $$;

CREATE POLICY "quiz_questions_select_published_or_owner_or_admin"
ON public.quiz_questions
FOR SELECT
TO authenticated, anon
USING (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.status = 'published'
            OR q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
);

CREATE POLICY "quiz_questions_insert_update_delete"
ON public.quiz_questions
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.quizzes q
        WHERE q.id = quiz_id
        AND (
            q.user_id = auth.uid()
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    )
);

-- ============================================================================
-- 7. RESET quiz_attempts RLS POLICIES
--    The quiz player can now fall back to writing quiz_attempts directly when
--    the submit_quiz_attempt RPC is temporarily unavailable, so authenticated
--    users must be able to INSERT/UPDATE their own attempts.
-- ============================================================================

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT policyname FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'quiz_attempts'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.quiz_attempts', pol.policyname);
    END LOOP;
END $$;

-- SELECT: users read their own attempts; admins read all.
CREATE POLICY "quiz_attempts_select_own_or_admin"
ON public.quiz_attempts
FOR SELECT
TO authenticated
USING (
    auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid() AND a.role IN ('super_admin', 'admin', 'doctor')
    )
);

-- INSERT: only ever the student's own attempt.
CREATE POLICY "quiz_attempts_insert_own"
ON public.quiz_attempts
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- UPDATE: students may only ever update their own attempt.
CREATE POLICY "quiz_attempts_update_own"
ON public.quiz_attempts
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- 8. DICTIONARIES / DROPDOWNS (grades, units, courses)
--    The Create Quiz modal loads these as soon as it opens. Without a SELECT
--    policy the dropdowns come back empty and the user cannot save.
-- ============================================================================

-- grades: public dictionary (all read)
DROP POLICY IF EXISTS "grades_select_all" ON public.grades;
CREATE POLICY "grades_select_all"
ON public.grades
FOR SELECT
TO authenticated
USING (true);

-- units: public dictionary filtered client-side by grade
DROP POLICY IF EXISTS "units_select_all" ON public.units;
CREATE POLICY "units_select_all"
ON public.units
FOR SELECT
TO authenticated
USING (true);

-- courses: readable by authenticated (used by modal dropdown + filters)
DROP POLICY IF EXISTS "courses_select_authenticated" ON public.courses;
CREATE POLICY "courses_select_authenticated"
ON public.courses
FOR SELECT
TO authenticated
USING (true);

-- ============================================================================
-- VERIFICATION
-- ============================================================================

SELECT
    tablename,
    policyname,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('quizzes', 'quiz_display_settings', 'quiz_questions', 'quiz_attempts')
ORDER BY tablename, cmd;

-- ============================================================================
-- IF IT STILL FAILS, RUN THIS DIAGNOSTIC AND READ THE OUTPUT:
--  1. SELECT auth.uid() AS my_uid;
--     SELECT * FROM public.admins WHERE user_id = auth.uid();           -- row here?
--     SELECT public.is_admin(auth.uid());                                -- true?
--     SELECT has_table_privilege('authenticated', 'quizzes', 'SELECT'); -- true?
--  2. If is_admin() is NULL/false your account is NOT in public.admins
--     (role super_admin/admin/doctor). Sign in as an admin account or insert:
--     INSERT INTO public.admins (user_id, role) VALUES ('<your-uuid>', 'super_admin');
-- ============================================================================
SELECT 'Migration 58: Quizzes RLS reset applied (owner-or-admin, no auth.users)' AS status;