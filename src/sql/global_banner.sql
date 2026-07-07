-- Global Announcement Banner Table
-- Ensures only 1 row exists (id: 1) representing the active banner state

CREATE TABLE IF NOT EXISTS public.global_banner (
  id INTEGER PRIMARY KEY DEFAULT 1,
  message TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT global_banner_single_row CHECK (id = 1)
);

-- Insert default row (inactive, empty message)
INSERT INTO public.global_banner (id, message, is_active)
VALUES (1, '', false)
ON CONFLICT (id) DO NOTHING;

-- Enable Realtime for the global_banner table (safe to run multiple times)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.global_banner;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- RLS Policies for global_banner
ALTER TABLE public.global_banner ENABLE ROW LEVEL SECURITY;

-- Anyone can read the banner (it's a public announcement)
CREATE POLICY "Anyone can read global banner"
  ON public.global_banner
  FOR SELECT
  USING (true);

-- Only admins can update the banner
CREATE POLICY "Admins can update global banner"
  ON public.global_banner
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = auth.uid()
    )
  );

-- Only admins can insert (upsert) the banner
CREATE POLICY "Admins can insert global banner"
  ON public.global_banner
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = auth.uid()
    )
  );
