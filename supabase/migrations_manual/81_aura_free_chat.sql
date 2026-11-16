-- =====================================================================
-- Migration 81: AuraAI free chat (general assistant mode)
--
-- ADDITIVE ONLY. Creates two NEW tables for the unrestricted chat mode.
-- Does NOT touch aura_sessions / aura_messages / aura_verdicts /
-- aura_lesson_specs / aura_turn_analysis — the Socratic tutor is
-- completely unaffected.
--
-- Tables:
--   aura_free_conversations  one free-chat thread per row
--   aura_free_messages       chat turns (user + assistant)
--
-- Access model (same as the tutor tables):
--   * Students: SELECT own rows ONLY.
--   * NO client INSERT/UPDATE/DELETE — all writes go through the
--     aura-chat edge function (service role).
--   * ban_restrict_* RESTRICTIVE policies mirror migration 64/73.
--
-- Apply manually. NOT auto-applied.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. aura_free_conversations
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_free_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title text NOT NULL DEFAULT '',
    archived boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aura_free_conv_user
    ON public.aura_free_conversations(user_id, updated_at DESC);

ALTER TABLE public.aura_free_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aura_free_conv_select_own" ON public.aura_free_conversations
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "ban_restrict_select_aura_free_conv" ON public.aura_free_conversations
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 2. aura_free_messages
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.aura_free_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL
        REFERENCES public.aura_free_conversations(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user', 'assistant')),
    content text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_aura_free_msg_conv
    ON public.aura_free_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_aura_free_msg_user
    ON public.aura_free_messages(user_id, created_at DESC);

ALTER TABLE public.aura_free_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "aura_free_msg_select_own" ON public.aura_free_messages
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "ban_restrict_select_aura_free_msg" ON public.aura_free_messages
    AS RESTRICTIVE FOR SELECT TO authenticated
    USING (NOT public.is_user_banned(auth.uid()) OR public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Grants — students get SELECT on their own data only; every write
--    happens through the edge function's service role.
-- ---------------------------------------------------------------------

REVOKE ALL ON public.aura_free_conversations FROM anon, authenticated;
REVOKE ALL ON public.aura_free_messages     FROM anon, authenticated;

GRANT SELECT ON public.aura_free_conversations TO authenticated;
GRANT SELECT ON public.aura_free_messages     TO authenticated;

COMMIT;

-- =====================================================================
-- Rollback (run manually):
--   DROP TABLE IF EXISTS public.aura_free_messages;
--   DROP TABLE IF EXISTS public.aura_free_conversations;
-- =====================================================================
