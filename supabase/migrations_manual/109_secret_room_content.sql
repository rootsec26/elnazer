-- Migration 109: Secret Room content — vault items, daily secrets, card texts
--
-- Depends on 108_secret_room_access_check.sql (check_secret_room_access()).
-- Students can only read PUBLISHED rows AND only if they own a claimed
-- secret-room code (check_secret_room_access()). Drafts and future-dated
-- daily secrets are invisible to students at the RLS level.
-- Admins (is_admin) manage everything.

-- ======================================================================
-- 1. VAULT ITEMS (الخزنة)
-- ======================================================================
CREATE TABLE IF NOT EXISTS public.secret_vault_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    content_type TEXT NOT NULL CHECK (content_type IN ('video','file','text','link')),
    content_url TEXT,               -- video/file/link URL
    content_text TEXT,              -- full text when content_type = 'text'
    cover_image_url TEXT,
    display_order INTEGER DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published','draft')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.secret_vault_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "secret_vault_students_read" ON public.secret_vault_items;
CREATE POLICY "secret_vault_students_read" ON public.secret_vault_items
    FOR SELECT TO authenticated
    USING (status = 'published' AND public.check_secret_room_access());

DROP POLICY IF EXISTS "secret_vault_admin_all" ON public.secret_vault_items;
CREATE POLICY "secret_vault_admin_all" ON public.secret_vault_items
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_secret_vault_status_order
    ON public.secret_vault_items (status, display_order);

-- ======================================================================
-- 2. DAILY SECRETS (سر اليوم)
-- ======================================================================
CREATE TABLE IF NOT EXISTS public.secret_daily_secrets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phrase TEXT NOT NULL,               -- the English word/phrase
    meaning_ar TEXT NOT NULL,           -- Arabic meaning
    example_sentence TEXT,
    note TEXT,
    reveal_date DATE NOT NULL,          -- the day this secret goes live
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published','draft')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.secret_daily_secrets ENABLE ROW LEVEL SECURITY;

-- Students only ever see secrets whose reveal_date has arrived.
DROP POLICY IF EXISTS "secret_daily_students_read" ON public.secret_daily_secrets;
CREATE POLICY "secret_daily_students_read" ON public.secret_daily_secrets
    FOR SELECT TO authenticated
    USING (
        status = 'published'
        AND reveal_date <= CURRENT_DATE
        AND public.check_secret_room_access()
    );

DROP POLICY IF EXISTS "secret_daily_admin_all" ON public.secret_daily_secrets;
CREATE POLICY "secret_daily_admin_all" ON public.secret_daily_secrets
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

CREATE INDEX IF NOT EXISTS idx_secret_daily_reveal
    ON public.secret_daily_secrets (reveal_date DESC);

-- ======================================================================
-- 3. CARD TEXTS (نصوص الكروت) — editable from the admin panel
-- ======================================================================
CREATE TABLE IF NOT EXISTS public.secret_room_card_texts (
    card_key TEXT PRIMARY KEY,          -- 'vault' | 'daily'
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.secret_room_card_texts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "secret_card_texts_students_read" ON public.secret_room_card_texts;
CREATE POLICY "secret_card_texts_students_read" ON public.secret_room_card_texts
    FOR SELECT TO authenticated
    USING (public.check_secret_room_access());

DROP POLICY IF EXISTS "secret_card_texts_admin_all" ON public.secret_room_card_texts;
CREATE POLICY "secret_card_texts_admin_all" ON public.secret_room_card_texts
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Seed default card texts (admin can edit later)
INSERT INTO public.secret_room_card_texts (card_key, title, body)
VALUES
    ('vault', 'الخزنة', 'الغرفة دي سرية، فيها فيديوهات وملفات ومحتوى مش موجود غير للطلبة العبقرية'),
    ('daily', 'سر اليوم', 'كل يوم فيه سر جديد هنا، كلمة أو تعبير إنجليزي مش هتلاقيه في أي مكان تاني. ارجع كل يوم وماتفوتش سرك')
ON CONFLICT (card_key) DO NOTHING;

-- ======================================================================
-- 4. STORAGE BUCKET for vault files/covers
-- ======================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'secret-room-files',
    'secret-room-files',
    true,
    524288000, -- 500 MB
    NULL
)
ON CONFLICT (id) DO NOTHING;

-- Students with room access may read; only admins may write.
DROP POLICY IF EXISTS "secret_room_files_read" ON storage.objects;
CREATE POLICY "secret_room_files_read" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'secret-room-files' AND public.check_secret_room_access());

DROP POLICY IF EXISTS "secret_room_files_admin_write" ON storage.objects;
CREATE POLICY "secret_room_files_admin_write" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'secret-room-files' AND public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "secret_room_files_admin_update" ON storage.objects;
CREATE POLICY "secret_room_files_admin_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (bucket_id = 'secret-room-files' AND public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "secret_room_files_admin_delete" ON storage.objects;
CREATE POLICY "secret_room_files_admin_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'secret-room-files' AND public.is_admin(auth.uid()));

-- Rollback:
--   DROP TABLE IF EXISTS public.secret_vault_items, public.secret_daily_secrets, public.secret_room_card_texts;
--   DELETE FROM storage.objects WHERE bucket_id = 'secret-room-files';
--   DELETE FROM storage.buckets WHERE id = 'secret-room-files';
--   NOTE: check_secret_room_access() stays (migration 108 owns it).
--   If is_admin() is missing in your DB, replace public.is_admin(auth.uid())
--   with the admins-table EXISTS pattern used in older policies.
-- ======================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_vault_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_daily_secrets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.secret_room_card_texts TO authenticated;
-- RLS still restricts what each role can actually do.

select 'secret_room_content migration applied' as status;
