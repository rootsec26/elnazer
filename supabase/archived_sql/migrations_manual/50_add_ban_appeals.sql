-- Migration: Add ban appeal support to appeals table
-- Purpose: Extend the appeals table so students can appeal bans
-- and admins can review/manage those appeals

-- 1. Add appeal_type column to distinguish content appeals from ban appeals
ALTER TABLE public.appeals
ADD COLUMN IF NOT EXISTS appeal_type TEXT DEFAULT 'content'
CHECK (appeal_type IN ('content', 'ban'));

-- 2. Add user_id column for ban appeals (references profiles)
ALTER TABLE public.appeals
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 3. Make content_id nullable (ban appeals don't target content)
ALTER TABLE public.appeals
ALTER COLUMN content_id DROP NOT NULL;

-- 4. Drop the CHECK constraint on content_type to allow ban appeals
ALTER TABLE public.appeals
DROP CONSTRAINT IF EXISTS appeals_content_type_check;

-- 5. Add index for fast ban appeal lookups by status
CREATE INDEX IF NOT EXISTS idx_appeals_ban_status
ON public.appeals (status)
WHERE appeal_type = 'ban';

-- 6. Index for user_id lookups
CREATE INDEX IF NOT EXISTS idx_appeals_user_id
ON public.appeals (user_id);

-- 7. Backfill existing appeals as 'content' type
UPDATE public.appeals
SET appeal_type = 'content', user_id = created_by
WHERE appeal_type IS NULL OR appeal_type = 'content';

-- 8. Update the "create appeals" policy to also allow ban appeals
DROP POLICY IF EXISTS "Authenticated users can create appeals" ON public.appeals;
CREATE POLICY "Authenticated users can create appeals" ON public.appeals
    FOR INSERT WITH CHECK (
        (auth.uid() = created_by) OR
        (appeal_type = 'ban' AND auth.uid() = user_id)
    );

-- 9. Update the "view own appeals" policy to include ban appeals (user_id)
DROP POLICY IF EXISTS "Users can view own appeals" ON public.appeals;
CREATE POLICY "Users can view own appeals" ON public.appeals
    FOR SELECT USING (
        auth.uid() = created_by OR
        auth.uid() = user_id OR
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- 10. Enable realtime on appeals for live updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.appeals;
