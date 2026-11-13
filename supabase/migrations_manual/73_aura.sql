-- =====================================================================
-- Migration 73: Aura — AI English tutor (text-only MVP, Phase 1)
--
-- ADDITIVE ONLY. Creates new tables/RPCs; touches nothing existing.
--
-- Tables:
--   aura_lesson_specs   lesson content + answer key (NO student read)
--   aura_sessions       one tutoring session per student/lesson
--   aura_messages       chat turns (student + assistant)
--   aura_turn_analysis  per-turn JSON analysis (service role only)
--   exhausted_api_keys  shared Gemini key-rotation pool state
--                       (gemini-chat already queries this table but it
--                       was never created — creating it is additive and
--                       makes key exhaustion tracking actually work)
--
-- Access model:
--   * Students: SELECT own aura_sessions / aura_messages only.
--   * NO client INSERT/UPDATE/DELETE on any aura table — all writes go
--     through the aura-chat edge function (service role).
--   * aura_lesson_specs: admin-only via is_admin(auth.uid()) policies;
--     students get NOTHING (it contains the answer key).
--   * aura_turn_analysis: RLS on, zero policies = service role only.
--   * ban_restrict_* RESTRICTIVE policies mirror migration 64.
--
-- Apply manually. NOT auto-applied.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Shared key-rotation table (used by aura-chat AND gemini-chat)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.exhausted_api_keys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    api_key text NOT NULL,
    user_id uuid,
    exhausted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.exhausted_api_keys ENABLE ROW LEVEL SECURITY;
-- No policies: service role only.

-- ---------------------------------------------------------------------
-- 1. aura_lesson_specs — lesson content + hidden answer key
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_lesson_specs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    level text NOT NULL DEFAULT 'thanaweya_amma',
    key_concepts jsonb NOT NULL DEFAULT '[]'::jsonb,
    rules jsonb NOT NULL DEFAULT '[]'::jsonb,
    common_misconceptions jsonb NOT NULL DEFAULT '[]'::jsonb,
    exceptions jsonb NOT NULL DEFAULT '[]'::jsonb,
    good_examples jsonb NOT NULL DEFAULT '[]'::jsonb,
    challenge_bank jsonb NOT NULL DEFAULT '[]'::jsonb,
    is_approved boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.aura_lesson_specs ENABLE ROW LEVEL SECURITY;

-- Admins can read/write specs (for review + approval). Students: nothing.
CREATE POLICY "aura_specs_admin_all" ON public.aura_lesson_specs
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 2. aura_sessions
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    lesson_id uuid NOT NULL REFERENCES public.aura_lesson_specs(id) ON DELETE CASCADE,
    persona text NOT NULL CHECK (persona IN ('peer', 'examiner')),
    mode text NOT NULL DEFAULT 'english_only' CHECK (mode IN ('english_only', 'arabic_assist')),
    status text NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'awaiting_verdict', 'completed', 'abandoned')),
    round_count integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aura_sessions_user ON public.aura_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_aura_sessions_lesson ON public.aura_sessions(lesson_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_aura_sessions_one_active
    ON public.aura_sessions(user_id, lesson_id)
    WHERE status IN ('active', 'awaiting_verdict');

ALTER TABLE public.aura_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aura_sessions_select_own" ON public.aura_sessions
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Ban restriction: banned students cannot read their Aura data
CREATE POLICY "ban_restrict_select_aura_sessions" ON public.aura_sessions
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 3. aura_messages
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES public.aura_sessions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user', 'assistant')),
    content text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aura_messages_session ON public.aura_messages(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_aura_messages_user ON public.aura_messages(user_id);

ALTER TABLE public.aura_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aura_messages_select_own" ON public.aura_messages
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "ban_restrict_select_aura_messages" ON public.aura_messages
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 4. aura_turn_analysis — service role only (no student policies)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_turn_analysis (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES public.aura_sessions(id) ON DELETE CASCADE,
    message_id uuid REFERENCES public.aura_messages(id) ON DELETE SET NULL,
    analysis jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aura_turn_analysis_session ON public.aura_turn_analysis(session_id);

ALTER TABLE public.aura_turn_analysis ENABLE ROW LEVEL SECURITY;
-- Intentionally zero policies: only service_role (edge function) can read/write.

-- ---------------------------------------------------------------------
-- 5. Grants — students get SELECT on their own data only; specs are
--    admin-gated by policy; turn_analysis stays service-role only.
-- ---------------------------------------------------------------------

REVOKE ALL ON public.aura_lesson_specs FROM anon, authenticated;
REVOKE ALL ON public.aura_sessions   FROM anon, authenticated;
REVOKE ALL ON public.aura_messages   FROM anon, authenticated;
REVOKE ALL ON public.aura_turn_analysis FROM anon, authenticated;
REVOKE ALL ON public.exhausted_api_keys  FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.aura_lesson_specs TO authenticated; -- policies restrict to admins
GRANT SELECT ON public.aura_sessions TO authenticated;
GRANT SELECT ON public.aura_messages TO authenticated;

-- ---------------------------------------------------------------------
-- 6. aura_list_lessons() — approved lessons only, minimal fields
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.aura_list_lessons()
RETURNS TABLE(id uuid, title text, level text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    RETURN QUERY
    SELECT s.id, s.title, s.level
    FROM public.aura_lesson_specs s
    WHERE s.is_approved = true
    ORDER BY s.title;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.aura_list_lessons() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_list_lessons() TO authenticated;

-- ---------------------------------------------------------------------
-- 7. Seed lesson — REVIEW REQUIRED
--    ⚠️  A teacher must review this content before is_approved is
--        flipped to true. It ships as is_approved = false on purpose.
-- ---------------------------------------------------------------------

INSERT INTO public.aura_lesson_specs (
    title, level, key_concepts, rules,
    common_misconceptions, exceptions, good_examples, challenge_bank,
    is_approved
) VALUES (
    'Conditionals: Type 1 vs Type 2',
    'thanaweya_amma',
    '[
      "Type 1 (real/possible): if + present simple, will + base verb — used for real or likely future situations",
      "Type 2 (unreal/hypothetical): if + past simple, would + base verb — used for imaginary or unlikely situations",
      "In Type 2, were is used for ALL persons in formal English (If I were you...)",
      "The choice between will and would depends on how real the speaker considers the condition to be"
    ]'::jsonb,
    '[
      "If + present simple in the if-clause, will + base verb in the main clause",
      "If + past simple in the if-clause, would + base verb in the main clause",
      "Never use will after if in the if-clause of a Type 1 conditional",
      "Never use would after if in the if-clause of a Type 2 conditional"
    ]'::jsonb,
    '[
      {"wrong_belief": "Using will in the if-clause: If I will study, I will pass",
       "why_wrong": "The if-clause of a Type 1 conditional takes the present simple, not will",
       "counter_example": "If I study hard, I will pass."},
      {"wrong_belief": "Using would in both clauses: If I would have money, I would buy it",
       "why_wrong": "The if-clause of Type 2 takes past simple, not would",
       "counter_example": "If I had money, I would buy it."},
      {"wrong_belief": "Mixing tenses randomly: If it rains, I would stay home",
       "why_wrong": "If the condition is real/likely (present + will), you cannot switch the result clause to would",
       "counter_example": "If it rains, I will stay home. / If it rained, I would stay home."},
      {"wrong_belief": "Thinking Type 2 is about the past",
       "why_wrong": "Type 2 talks about imaginary or unlikely PRESENT/FUTURE situations, not past events",
       "counter_example": "If I were the president (now), I would change the law."}
    ]'::jsonb,
    '[
      "Unless = if ... not (Unless you hurry, you will be late = If you do not hurry...)",
      "Provided that / as long as work like if for Type 1 conditions",
      "In very informal speech some native speakers say If I was, but formal Thanaweya English prefers If I were"
    ]'::jsonb,
    '[
      "If you practice every day, your English will improve.",
      "If I had a car, I would drive to school.",
      "She will be late if the bus does not come.",
      "If they offered me the job, I would accept it immediately.",
      "Water boils if you heat it to 100 degrees."
    ]'::jsonb,
    '[
      {"question": "Choose the correct form: If she ___ (study) harder, she would pass the exam.",
       "expected_reasoning": "Imaginary/unlikely situation about now -> Type 2 -> past simple studied"},
      {"question": "Is this correct? If I will have time, I will call you. Why or why not?",
       "expected_reasoning": "Wrong: will cannot appear in the if-clause; should be If I have time, I will call you."},
      {"question": "Correct the sentence: If I was you, I would apologize.",
       "expected_reasoning": "Formal English prefers were for all persons in Type 2: If I were you..."},
      {"question": "What is the difference between If it rains, I will stay home and If it rained, I would stay home?",
       "expected_reasoning": "First = real/likely rain (Type 1); second = imaginary/unlikely rain (Type 2)"},
      {"question": "Complete: Unless you ___ (hurry), you will miss the bus.",
       "expected_reasoning": "Unless = if not; Type 1 needs present simple: hurry"}
    ]'::jsonb,
    false
);

COMMIT;

-- =====================================================================
-- Rollback (run manually):
--   DROP FUNCTION IF EXISTS public.aura_list_lessons();
--   DROP TABLE IF EXISTS public.aura_turn_analysis;
--   DROP TABLE IF EXISTS public.aura_messages;
--   DROP TABLE IF EXISTS public.aura_sessions;
--   DROP TABLE IF EXISTS public.aura_lesson_specs;
--   DROP TABLE IF EXISTS public.exhausted_api_keys; -- also used by gemini-chat
-- =====================================================================
