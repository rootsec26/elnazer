-- ============================================================
-- Support Tickets / بلاغات الدعم الفني
--
-- Students file tickets (payment / course / technical / account / other).
-- Admins review, reply, and change status. Students can INSERT and
-- SELECT their own rows only — status/admin_reply are server-controlled
-- via triggers + admin RPCs.
-- ============================================================

-- ── 1. Sequence for readable ticket numbers (NZ-0001 …) ──
CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq START 1;

CREATE TABLE IF NOT EXISTS public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number TEXT NOT NULL UNIQUE
        DEFAULT ('NZ-' || lpad(nextval('public.support_ticket_seq')::text, 4, '0')),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (category IN ('payment','course','technical','account','other')),
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
    subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 160),
    description TEXT NOT NULL CHECK (char_length(description) BETWEEN 10 AND 4000),
    attachment_url TEXT,               -- storage path in support-attachments bucket
    page_url TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
    admin_reply TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON public.support_tickets(status);
CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON public.support_tickets(category);
CREATE INDEX IF NOT EXISTS idx_support_tickets_created_at ON public.support_tickets(created_at DESC);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

-- ── 2. RLS ──
-- Students: create for self + read own only. No UPDATE/DELETE for students
-- (status/admin_reply can never be touched client-side).
DROP POLICY IF EXISTS "Students create own support tickets" ON public.support_tickets;
CREATE POLICY "Students create own support tickets" ON public.support_tickets
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Students read own support tickets" ON public.support_tickets;
CREATE POLICY "Students read own support tickets" ON public.support_tickets
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

-- Admins: full access (status/reply changes still go through the RPC for
-- resolved_at bookkeeping, but the policy allows direct admin writes too).
DROP POLICY IF EXISTS "Admins manage support tickets" ON public.support_tickets;
CREATE POLICY "Admins manage support tickets" ON public.support_tickets
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ── 3. BEFORE INSERT: force server-owned fields + anti-spam ──
CREATE OR REPLACE FUNCTION public.support_tickets_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_recent INT;
BEGIN
    -- Server-owned fields: ignore anything the client sent.
    NEW.status := 'open';
    NEW.admin_reply := NULL;
    NEW.resolved_at := NULL;
    NEW.priority := CASE WHEN NEW.category = 'payment' THEN 'high' ELSE 'normal' END;

    -- Anti-spam: max 20 tickets per user per 24h.
    SELECT count(*) INTO v_recent
    FROM public.support_tickets
    WHERE user_id = NEW.user_id
      AND created_at > now() - interval '24 hours';
    IF v_recent >= 20 THEN
        RAISE EXCEPTION 'support_ticket_rate_limit';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS support_tickets_before_insert_trigger ON public.support_tickets;
CREATE TRIGGER support_tickets_before_insert_trigger
    BEFORE INSERT ON public.support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.support_tickets_before_insert();

-- ── 4. BEFORE UPDATE: keep updated_at fresh + resolved_at in sync ──
CREATE OR REPLACE FUNCTION public.support_tickets_before_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NEW.status IN ('resolved','closed') THEN
            NEW.resolved_at := COALESCE(OLD.resolved_at, now());
        ELSE
            NEW.resolved_at := NULL;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS support_tickets_before_update_trigger ON public.support_tickets;
CREATE TRIGGER support_tickets_before_update_trigger
    BEFORE UPDATE ON public.support_tickets
    FOR EACH ROW
    EXECUTE FUNCTION public.support_tickets_before_update();

-- ── 5. Storage: private support-attachments bucket ──
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'support-attachments',
    'support-attachments',
    false,
    5242880, -- 5 MB
    ARRAY['image/png','image/jpeg','image/webp','image/gif','application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Students upload only into their own folder: {user_id}/{file}
DROP POLICY IF EXISTS "Students upload own support attachments" ON storage.objects;
CREATE POLICY "Students upload own support attachments" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'support-attachments'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Owner reads own folder; admins read everything (signed URLs only).
DROP POLICY IF EXISTS "Users read own support attachments" ON storage.objects;
CREATE POLICY "Users read own support attachments" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'support-attachments'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_admin(auth.uid())
        )
    );

-- ── 6. RPC: admin_support_tickets_list ──
-- Returns all tickets joined with student profile + activation phones.
CREATE OR REPLACE FUNCTION public.admin_support_tickets_list()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden';
    END IF;

    RETURN COALESCE((
        SELECT jsonb_agg(row_data ORDER BY created_at_sort DESC)
        FROM (
            SELECT
                t.created_at AS created_at_sort,
                jsonb_build_object(
                    'id', t.id,
                    'ticket_number', t.ticket_number,
                    'user_id', t.user_id,
                    'category', t.category,
                    'priority', t.priority,
                    'subject', t.subject,
                    'description', t.description,
                    'attachment_url', t.attachment_url,
                    'page_url', t.page_url,
                    'status', t.status,
                    'admin_reply', t.admin_reply,
                    'created_at', t.created_at,
                    'updated_at', t.updated_at,
                    'resolved_at', t.resolved_at,
                    'student_name', COALESCE(p.full_name, p.display_name, au.email),
                    'student_email', au.email,
                    'student_phone', COALESCE(ap.student_phone, p.phone),
                    'academic_level', p.academic_level
                ) AS row_data
            FROM public.support_tickets t
            LEFT JOIN public.profiles p ON p.id = t.user_id
            LEFT JOIN auth.users au ON au.id = t.user_id
            LEFT JOIN LATERAL (
                SELECT student_phone FROM public.student_activation_profiles ap
                WHERE ap.user_id = t.user_id
                ORDER BY ap.created_at DESC
                LIMIT 1
            ) ap ON true
            ORDER BY t.created_at DESC
            LIMIT 500
        ) sub
    ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_support_tickets_list() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_support_tickets_list() TO authenticated;

-- ── 7. RPC: admin_support_ticket_update ──
-- Admin-only status/reply update. p_status NULL = keep current.
CREATE OR REPLACE FUNCTION public.admin_support_ticket_update(
    p_ticket_id UUID,
    p_status TEXT DEFAULT NULL,
    p_admin_reply TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ticket public.support_tickets%ROWTYPE;
BEGIN
    IF NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'forbidden';
    END IF;

    IF p_status IS NOT NULL AND p_status NOT IN ('open','in_progress','resolved','closed') THEN
        RAISE EXCEPTION 'invalid_status';
    END IF;

    UPDATE public.support_tickets
    SET
        status = COALESCE(p_status, status),
        admin_reply = COALESCE(p_admin_reply, admin_reply)
    WHERE id = p_ticket_id
    RETURNING * INTO v_ticket;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ticket_not_found';
    END IF;

    RETURN jsonb_build_object('success', true, 'ticket', to_jsonb(v_ticket));
END;
$$;

REVOKE ALL ON FUNCTION public.admin_support_ticket_update(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_support_ticket_update(UUID, TEXT, TEXT) TO authenticated;
