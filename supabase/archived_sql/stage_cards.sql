-- Stage Cards ("اختار مستواك") Table
-- Stores the editable texts/images of the 4 stage cards on the student homepage.
-- `id` is the stable key that links each card to the academic system
-- (preparatory / baccalaureate / general / azhari) — it is NEVER changed by
-- renaming, so routing and content linking keep working.

CREATE TABLE IF NOT EXISTS public.stage_cards (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL DEFAULT 0,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  badge_text_ar TEXT NOT NULL DEFAULT '',
  badge_text_en TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  image_object_position TEXT NOT NULL DEFAULT 'center',
  image_alt_ar TEXT NOT NULL DEFAULT '',
  image_alt_en TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stage_cards_name_ar_len CHECK (char_length(name_ar) BETWEEN 1 AND 120),
  CONSTRAINT stage_cards_name_en_len CHECK (char_length(name_en) <= 120),
  CONSTRAINT stage_cards_desc_len CHECK (char_length(description_ar) <= 300 AND char_length(description_en) <= 300),
  CONSTRAINT stage_cards_badge_len CHECK (char_length(badge_text_ar) <= 120 AND char_length(badge_text_en) <= 120),
  CONSTRAINT stage_cards_image_url_len CHECK (image_url IS NULL OR char_length(image_url) <= 500)
);

-- Seed with the exact current values from src/data/levels.ts
INSERT INTO public.stage_cards (
  id, sort_order,
  name_ar, name_en,
  description_ar, description_en,
  badge_text_ar, badge_text_en,
  image_url, image_object_position,
  image_alt_ar, image_alt_en
) VALUES
  (
    'preparatory', 1,
    'المرحلة الإعدادية', 'Preparatory Stage',
    'أساسيات الإنجليزية من أولى لتالتة إعدادي', 'English basics from 1st to 3rd preparatory',
    'أولى / تانية / تالتة إعدادي', '1st / 2nd / 3rd Preparatory',
    '/images/levels/preparatory.webp', 'center 12%',
    'المرحلة الإعدادية - أستاذ ميدو', 'Preparatory Stage - Mr. Mido'
  ),
  (
    'baccalaureate', 2,
    'البكالوريا', 'Baccalaureate',
    'مراجعات نهائية ونماذج امتحانات البكالوريا', 'Final reviews & baccalaureate exam models',
    'تاني ثانوي بس', '2nd Secondary only',
    '/images/levels/baccalaureate.webp', 'center 25%',
    'البكالوريا - أستاذ ميدو', 'Baccalaureate - Mr. Mido'
  ),
  (
    'general', 3,
    'الثانوية العامة', 'General Secondary',
    'ملخصات وقواعد وتدريبات لكل صفوف الثانوية', 'Summaries, grammar & practice for all grades',
    'أولى / تانية / تالتة ثانوي', '1st / 2nd / 3rd Secondary',
    '/images/levels/general-secondary.webp', 'center 25%',
    'طلاب الثانوية العامة', 'General secondary students'
  ),
  (
    'azhari', 4,
    'الثانوية الأزهرية', 'Azhari Secondary',
    'محتوى شامل لصفوف الثانوية الأزهرية', 'Full content for all Azhari secondary grades',
    'أولى / تانية / تالتة ثانوي أزهر', '1st / 2nd / 3rd Azhari',
    '/images/levels/azhari.webp', 'center 25%',
    'الثانوية الأزهرية - أستاذ ميدو', 'Azhari Secondary - Mr. Mido'
  )
ON CONFLICT (id) DO NOTHING;

-- Enable Realtime so student pages update instantly when an admin saves
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.stage_cards;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- RLS: everyone can read, only admins can write
ALTER TABLE public.stage_cards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read stage cards"
  ON public.stage_cards
  FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert stage cards"
  ON public.stage_cards
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can update stage cards"
  ON public.stage_cards
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.admins
      WHERE admins.user_id = auth.uid()
    )
  );
