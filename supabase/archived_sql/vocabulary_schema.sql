-- Vocabulary Table for English Learning Platform
-- Run this in Supabase SQL Editor

-- ============================================
-- VOCABULARY TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.vocabulary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    word TEXT NOT NULL,
    meaning_arabic TEXT NOT NULL,
    example_sentence TEXT,
    phonetic TEXT,
    audio_url TEXT,
    secondary_level TEXT NOT NULL,
    unit_name TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_vocabulary_secondary_level ON public.vocabulary(secondary_level);
CREATE INDEX IF NOT EXISTS idx_vocabulary_unit_name ON public.vocabulary(unit_name);
CREATE INDEX IF NOT EXISTS idx_vocabulary_word ON public.vocabulary(word);
CREATE INDEX IF NOT EXISTS idx_vocabulary_level_unit ON public.vocabulary(secondary_level, unit_name);

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================
ALTER TABLE public.vocabulary ENABLE ROW LEVEL SECURITY;

-- Vocabulary is viewable by all authenticated users
CREATE POLICY "Vocabulary is viewable by authenticated users" ON public.vocabulary
    FOR SELECT USING (auth.role() = 'authenticated');

-- Only admins can insert vocabulary
CREATE POLICY "Only admins can insert vocabulary" ON public.vocabulary
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Only admins can update vocabulary
CREATE POLICY "Only admins can update vocabulary" ON public.vocabulary
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Only admins can delete vocabulary
CREATE POLICY "Only admins can delete vocabulary" ON public.vocabulary
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- TRIGGERS
-- ============================================
CREATE TRIGGER update_vocabulary_updated_at BEFORE UPDATE ON public.vocabulary
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- SAMPLE DATA (Optional - for testing)
-- ============================================
-- Insert sample vocabulary for 1st Secondary, Unit 1
INSERT INTO public.vocabulary (word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
SELECT * FROM (VALUES
    ('Hello', 'مرحبا', 'Hello, how are you?', '/həˈloʊ/', '1st Secondary', 'Unit 1: Introduction to English', 1),
    ('Goodbye', 'مع السلامة', 'Goodbye, see you tomorrow!', '/ɡʊdˈbaɪ/', '1st Secondary', 'Unit 1: Introduction to English', 2),
    ('Thank you', 'شكرا لك', 'Thank you for your help.', '/θæŋk juː/', '1st Secondary', 'Unit 1: Introduction to English', 3),
    ('Please', 'من فضلك', 'Please pass me the book.', '/pliːz/', '1st Secondary', 'Unit 1: Introduction to English', 4),
    ('Sorry', 'آسف', 'Sorry, I am late.', '/ˈsɑːri/', '1st Secondary', 'Unit 1: Introduction to English', 5)
) AS v(word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
WHERE NOT EXISTS (
    SELECT 1 FROM public.vocabulary voc
    WHERE voc.secondary_level = v.secondary_level 
    AND voc.unit_name = v.unit_name 
    AND voc.word = v.word
);

-- Insert sample vocabulary for 2nd Secondary, Unit 1
INSERT INTO public.vocabulary (word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
SELECT * FROM (VALUES
    ('Journey', 'رحلة', 'The journey was long but enjoyable.', '/ˈdʒɜːrni/', '2nd Secondary', 'Unit 1: Travel and Transport', 1),
    ('Destination', 'وجهة', 'Our destination is Paris.', '/ˌdestɪˈneɪʃn/', '2nd Secondary', 'Unit 1: Travel and Transport', 2),
    ('Adventure', 'مغامرة', 'Traveling is a great adventure.', '/ədˈventʃər/', '2nd Secondary', 'Unit 1: Travel and Transport', 3),
    ('Passport', 'جواز سفر', 'Don not forget your passport.', '/ˈpæspɔːrt/', '2nd Secondary', 'Unit 1: Travel and Transport', 4),
    ('Luggage', 'أمتعة', 'The luggage is very heavy.', '/ˈlʌɡɪdʒ/', '2nd Secondary', 'Unit 1: Travel and Transport', 5)
) AS v(word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
WHERE NOT EXISTS (
    SELECT 1 FROM public.vocabulary voc
    WHERE voc.secondary_level = v.secondary_level 
    AND voc.unit_name = v.unit_name 
    AND voc.word = v.word
);

-- Insert sample vocabulary for 3rd Secondary, Unit 1
INSERT INTO public.vocabulary (word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
SELECT * FROM (VALUES
    ('Analyze', 'يحلل', 'We need to analyze the data carefully.', '/ˈænəlaɪz/', '3rd Secondary', 'Unit 1: Advanced Grammar Review', 1),
    ('Synthesize', 'يجمع', 'The essay synthesizes ideas from multiple sources.', '/ˈsɪnθəsaɪz/', '3rd Secondary', 'Unit 1: Advanced Grammar Review', 2),
    ('Evaluate', 'يقيم', 'Evaluate the arguments presented.', '/ɪˈvæljuət/', '3rd Secondary', 'Unit 1: Advanced Grammar Review', 3),
    ('Interpret', 'يفسر', 'Interpret the results of the experiment.', '/ɪnˈtɜːrprət/', '3rd Secondary', 'Unit 1: Advanced Grammar Review', 4),
    ('Conclude', 'يستنتج', 'We can conclude that the hypothesis is correct.', '/kənˈkluːd/', '3rd Secondary', 'Unit 1: Advanced Grammar Review', 5)
) AS v(word, meaning_arabic, example_sentence, phonetic, secondary_level, unit_name, order_index)
WHERE NOT EXISTS (
    SELECT 1 FROM public.vocabulary voc
    WHERE voc.secondary_level = v.secondary_level 
    AND voc.unit_name = v.unit_name 
    AND voc.word = v.word
);