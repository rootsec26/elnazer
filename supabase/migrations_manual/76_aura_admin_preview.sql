-- =====================================================================
-- Migration 76: AuraAI admin preview — drafts visible to editors only
--
-- Extends aura_list_lessons() so ACTIVE super_admin/admin users also see
-- unapproved (draft) lessons, flagged with is_draft=true. Students still
-- receive approved lessons only. The edge function separately allows
-- action "start" on a draft ONLY for those same admins.
--
-- NOT APPLIED — show first, apply on approval.
-- =====================================================================

-- Return type changes (adds is_draft) -> must DROP + CREATE.
DROP FUNCTION IF EXISTS public.aura_list_lessons();

CREATE FUNCTION public.aura_list_lessons()
RETURNS TABLE(id uuid, title text, level text, is_draft boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_is_editor boolean;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    -- Editors = ACTIVE super_admin/admin only (doctor/viewer/inactive
    -- admins do NOT get draft access). SECURITY DEFINER so the admins
    -- lookup is not affected by admins-table RLS.
    SELECT EXISTS (
        SELECT 1 FROM public.admins a
        WHERE a.user_id = auth.uid()
          AND a.role IN ('super_admin', 'admin')
          AND a.is_active = true
    ) INTO v_is_editor;

    RETURN QUERY
    SELECT s.id, s.title, s.level, (NOT s.is_approved) AS is_draft
    FROM public.aura_lesson_specs s
    WHERE s.is_approved = true OR v_is_editor
    ORDER BY s.is_approved DESC, s.title;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.aura_list_lessons() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.aura_list_lessons() TO authenticated;

-- Rollback (restores the Phase-1 version):
--   DROP FUNCTION IF EXISTS public.aura_list_lessons();
--   CREATE FUNCTION public.aura_list_lessons()
--   RETURNS TABLE(id uuid, title text, level text)
--   LANGUAGE plpgsql STABLE SECURITY DEFINER
--   SET search_path TO 'public', 'pg_temp'
--   AS $function$
--   BEGIN
--       IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
--       RETURN QUERY SELECT s.id, s.title, s.level
--       FROM public.aura_lesson_specs s WHERE s.is_approved = true ORDER BY s.title;
--   END; $function$;
--   REVOKE EXECUTE ON FUNCTION public.aura_list_lessons() FROM PUBLIC, anon;
--   GRANT EXECUTE ON FUNCTION public.aura_list_lessons() TO authenticated;
