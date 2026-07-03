-- ============================================
-- INTERACTIVE GLOSSARY SYSTEM
-- Smart Dictionary with Audio Pronunciation & Examples
-- ============================================

-- ============================================
-- TABLES
-- ============================================

-- Glossary Terms Table
CREATE TABLE IF NOT EXISTS public.glossary_terms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    term TEXT NOT NULL,
    term_lower TEXT GENERATED ALWAYS AS (LOWER(term)) STORED,
    definition TEXT NOT NULL,
    part_of_speech TEXT, -- noun, verb, adjective, etc.
    phonetic_spelling TEXT, -- /ˈfəʊnɪk/ format
    audio_url TEXT, -- URL to pronunciation audio file
    difficulty_level TEXT DEFAULT 'intermediate' CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced')),
    category TEXT DEFAULT 'general', -- grammar, vocabulary, expressions, etc.
    tags TEXT[] DEFAULT '{}', -- Array of related tags
    related_terms UUID[] DEFAULT '{}', -- Array of related term IDs
    is_active BOOLEAN DEFAULT true,
    search_count INTEGER DEFAULT 0, -- Track popularity
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(term_lower)
);

-- Glossary Examples Table - Usage examples from platform content
CREATE TABLE IF NOT EXISTS public.glossary_examples (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    term_id UUID NOT NULL REFERENCES public.glossary_terms(id) ON DELETE CASCADE,
    example_text TEXT NOT NULL, -- The example sentence
    translation TEXT, -- Arabic translation of the example
    context_type TEXT DEFAULT 'exercise', -- exercise, lesson, summary, quiz
    source_content_id UUID, -- Reference to the content where this example appears
    source_title TEXT, -- Title of the lesson/exercise
    highlight_start INTEGER, -- Position to highlight in the example
    highlight_end INTEGER,
    difficulty_level TEXT DEFAULT 'intermediate',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Glossary History - Track student searches and favorites
CREATE TABLE IF NOT EXISTS public.student_glossary_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    term_id UUID NOT NULL REFERENCES public.glossary_terms(id) ON DELETE CASCADE,
    searched_at TIMESTAMPTZ DEFAULT NOW(),
    is_favorite BOOLEAN DEFAULT false,
    notes TEXT, -- Student's personal notes
    viewed_count INTEGER DEFAULT 1,
    last_viewed_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, term_id)
);

-- Glossary Synonyms/Antonyms
CREATE TABLE IF NOT EXISTS public.glossary_relations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    term_id UUID NOT NULL REFERENCES public.glossary_terms(id) ON DELETE CASCADE,
    related_term_id UUID NOT NULL REFERENCES public.glossary_terms(id) ON DELETE CASCADE,
    relation_type TEXT NOT NULL CHECK (relation_type IN ('synonym', 'antonym', 'similar', 'related')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(term_id, related_term_id, relation_type)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_glossary_terms_search ON public.glossary_terms USING gin(to_tsvector('english', term || ' ' || COALESCE(definition, '')));
CREATE INDEX IF NOT EXISTS idx_glossary_terms_category ON public.glossary_terms(category);
CREATE INDEX IF NOT EXISTS idx_glossary_terms_difficulty ON public.glossary_terms(difficulty_level);
CREATE INDEX IF NOT EXISTS idx_glossary_terms_active ON public.glossary_terms(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_glossary_examples_term ON public.glossary_examples(term_id);
CREATE INDEX IF NOT EXISTS idx_student_glossary_history ON public.student_glossary_history(student_id, searched_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_glossary_favorites ON public.student_glossary_history(student_id, is_favorite) WHERE is_favorite = true;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Full-text search function for glossary terms
CREATE OR REPLACE FUNCTION public.search_glossary_terms(
    search_query TEXT,
    category_filter TEXT DEFAULT NULL,
    difficulty_filter TEXT DEFAULT NULL,
    max_results INTEGER DEFAULT 20
)
RETURNS TABLE (
    id UUID,
    term TEXT,
    definition TEXT,
    part_of_speech TEXT,
    phonetic_spelling TEXT,
    audio_url TEXT,
    difficulty_level TEXT,
    category TEXT,
    rank REAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        gt.id,
        gt.term,
        gt.definition,
        gt.part_of_speech,
        gt.phonetic_spelling,
        gt.audio_url,
        gt.difficulty_level,
        gt.category,
        ts_rank(to_tsvector('english', gt.term || ' ' || COALESCE(gt.definition, '')), plainto_tsquery('english', search_query)) as rank
    FROM public.glossary_terms gt
    WHERE gt.is_active = true
        AND (
            gt.term ILIKE '%' || search_query || '%'
            OR to_tsvector('english', gt.term || ' ' || COALESCE(gt.definition, '')) @@ plainto_tsquery('english', search_query)
        )
        AND (category_filter IS NULL OR gt.category = category_filter)
        AND (difficulty_filter IS NULL OR gt.difficulty_level = difficulty_filter)
    ORDER BY 
        CASE WHEN gt.term ILIKE search_query || '%' THEN 1 ELSE 2 END,
        rank DESC,
        gt.search_count DESC
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get term with examples
CREATE OR REPLACE FUNCTION public.get_glossary_term_with_examples(term_id UUID)
RETURNS JSONB AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'term', jsonb_build_object(
            'id', gt.id,
            'term', gt.term,
            'definition', gt.definition,
            'part_of_speech', gt.part_of_speech,
            'phonetic_spelling', gt.phonetic_spelling,
            'audio_url', gt.audio_url,
            'difficulty_level', gt.difficulty_level,
            'category', gt.category,
            'tags', gt.tags,
            'search_count', gt.search_count
        ),
        'examples', COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    'id', ge.id,
                    'example_text', ge.example_text,
                    'translation', ge.translation,
                    'context_type', ge.context_type,
                    'source_title', ge.source_title,
                    'highlight_start', ge.highlight_start,
                    'highlight_end', ge.highlight_end
                )
                ORDER BY ge.created_at DESC
            ) FROM public.glossary_examples ge WHERE ge.term_id = gt.id LIMIT 5),
            '[]'::jsonb
        ),
        'synonyms', COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    'id', gt2.id,
                    'term', gt2.term
                )
            ) FROM public.glossary_relations gr
            JOIN public.glossary_terms gt2 ON gr.related_term_id = gt2.id
            WHERE gr.term_id = gt.id AND gr.relation_type = 'synonym'),
            '[]'::jsonb
        ),
        'antonyms', COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    'id', gt2.id,
                    'term', gt2.term
                )
            ) FROM public.glossary_relations gr
            JOIN public.glossary_terms gt2 ON gr.related_term_id = gt2.id
            WHERE gr.term_id = gt.id AND gr.relation_type = 'antonym'),
            '[]'::jsonb
        )
    ) INTO result
    FROM public.glossary_terms gt
    WHERE gt.id = term_id;
    
    -- Increment search count
    UPDATE public.glossary_terms SET search_count = search_count + 1 WHERE id = term_id;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to record student glossary search
CREATE OR REPLACE FUNCTION public.record_glossary_search(
    p_student_id UUID,
    p_term_id UUID
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO public.student_glossary_history (student_id, term_id, viewed_count)
    VALUES (p_student_id, p_term_id, 1)
    ON CONFLICT (student_id, term_id)
    DO UPDATE SET
        viewed_count = public.student_glossary_history.viewed_count + 1,
        last_viewed_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get student's glossary history
CREATE OR REPLACE FUNCTION public.get_student_glossary_history(
    p_student_id UUID,
    favorites_only BOOLEAN DEFAULT false,
    max_results INTEGER DEFAULT 20
)
RETURNS TABLE (
    term_id UUID,
    term TEXT,
    definition TEXT,
    phonetic_spelling TEXT,
    is_favorite BOOLEAN,
    notes TEXT,
    viewed_count INTEGER,
    last_viewed_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sgh.term_id,
        gt.term,
        gt.definition,
        gt.phonetic_spelling,
        sgh.is_favorite,
        sgh.notes,
        sgh.viewed_count,
        sgh.last_viewed_at
    FROM public.student_glossary_history sgh
    JOIN public.glossary_terms gt ON sgh.term_id = gt.id
    WHERE sgh.student_id = p_student_id
        AND (NOT favorites_only OR sgh.is_favorite = true)
    ORDER BY sgh.last_viewed_at DESC
    LIMIT max_results;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Auto-highlight function - Find glossary terms in content
CREATE OR REPLACE FUNCTION public.find_glossary_terms_in_content(content_text TEXT)
RETURNS TABLE (term TEXT, term_id UUID, start_pos INTEGER, end_pos INTEGER) AS $$
DECLARE
    word_pattern TEXT;
BEGIN
    RETURN QUERY
    SELECT 
        gt.term,
        gt.id,
        (SELECT position(gt.term_lower in LOWER(content_text))) as start_pos,
        (SELECT position(gt.term_lower in LOWER(content_text))) + LENGTH(gt.term) - 1 as end_pos
    FROM public.glossary_terms gt
    WHERE gt.is_active = true
        AND LOWER(content_text) LIKE '%' || gt.term_lower || '%'
    ORDER BY LENGTH(gt.term) DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- TRIGGERS
-- ============================================

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION public.update_glossary_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_glossary_terms_timestamp
    BEFORE UPDATE ON public.glossary_terms
    FOR EACH ROW
    EXECUTE FUNCTION public.update_glossary_timestamp();

-- ============================================
-- RLS POLICIES
-- ============================================

ALTER TABLE public.glossary_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.glossary_examples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_glossary_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.glossary_relations ENABLE ROW LEVEL SECURITY;

-- Glossary Terms - Everyone can view active terms
CREATE POLICY "Anyone can view active glossary terms"
    ON public.glossary_terms FOR SELECT
    USING (is_active = true);

-- Glossary Examples - Everyone can view
CREATE POLICY "Anyone can view glossary examples"
    ON public.glossary_examples FOR SELECT
    TO authenticated, anon
    USING (true);

-- Student History - Students can only view/modify their own history
CREATE POLICY "Students can view own history"
    ON public.student_glossary_history FOR SELECT
    TO authenticated
    USING (student_id = auth.uid());

CREATE POLICY "Students can insert own history"
    ON public.student_glossary_history FOR INSERT
    TO authenticated
    WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own history"
    ON public.student_glossary_history FOR UPDATE
    TO authenticated
    USING (student_id = auth.uid());

-- Glossary Relations - Everyone can view
CREATE POLICY "Anyone can view glossary relations"
    ON public.glossary_relations FOR SELECT
    TO authenticated, anon
    USING (true);

-- Admin policies (for managing glossary)
CREATE POLICY "Admins can manage glossary terms"
    ON public.glossary_terms FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Admins can manage glossary examples"
    ON public.glossary_examples FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'admin');

CREATE POLICY "Admins can manage glossary relations"
    ON public.glossary_relations FOR ALL
    TO authenticated
    USING (auth.jwt() ->> 'role' = 'admin');

-- ============================================
-- SEED DATA - Curriculum Terms
-- ============================================

INSERT INTO public.glossary_terms (term, definition, part_of_speech, phonetic_spelling, category, difficulty_level, tags) VALUES
-- Grammar Terms
('Noun', 'A word that represents a person, place, thing, or idea', 'noun', '/naʊn/', 'grammar', 'beginner', ARRAY['basics', 'parts of speech']),
('Verb', 'A word that expresses an action, occurrence, or state of being', 'noun', '/vɜːrb/', 'grammar', 'beginner', ARRAY['basics', 'parts of speech', 'action']),
('Adjective', 'A word that describes or modifies a noun', 'noun', '/ˈædʒɪktɪv/', 'grammar', 'beginner', ARRAY['basics', 'description', 'parts of speech']),
('Adverb', 'A word that modifies a verb, adjective, or other adverb', 'noun', '/ˈædvɜːrb/', 'grammar', 'intermediate', ARRAY['grammar', 'modification', 'parts of speech']),
('Preposition', 'A word that shows the relationship between a noun and other words', 'noun', '/ˌprepəˈzɪʃn/', 'grammar', 'intermediate', ARRAY['grammar', 'position', 'relationship']),
('Conjunction', 'A word that connects clauses or sentences', 'noun', '/kənˈdʒʌŋkʃn/', 'grammar', 'intermediate', ARRAY['grammar', 'connection', 'linking']),
('Pronoun', 'A word that takes the place of a noun', 'noun', '/ˈproʊnaʊn/', 'grammar', 'beginner', ARRAY['basics', 'replacement', 'parts of speech']),
('Interjection', 'A word or phrase expressing sudden emotion', 'noun', '/ˌɪntərˈdʒekʃn/', 'grammar', 'advanced', ARRAY['emotion', 'expression']),

-- Tenses
('Present Simple', 'Used for habits, general truths, and permanent situations', 'noun', '/ˈpreznt ˈsɪmpl/', 'grammar', 'beginner', ARRAY['tense', 'habits', 'routines']),
('Past Simple', 'Used for completed actions in the past', 'noun', '/ˈpæst ˈsɪmpl/', 'grammar', 'beginner', ARRAY['tense', 'past', 'completed']),
('Future Tense', 'Used for actions that will happen', 'noun', '/ˈfjuːtʃər tens/', 'grammar', 'intermediate', ARRAY['tense', 'future', 'prediction']),
('Present Continuous', 'Used for actions happening now', 'noun', '/ˈpreznt kənˈtɪnjuəs/', 'grammar', 'intermediate', ARRAY['tense', 'ongoing', 'now']),
('Present Perfect', 'Used for past actions with present results', 'noun', '/ˈpreznt ˈpɜːrfɪkt/', 'grammar', 'advanced', ARRAY['tense', 'experience', 'results']),

-- Common Expressions
('Break a leg', 'Good luck (idiomatic expression)', 'phrase', '/breɪk ə leɡ/', 'expressions', 'intermediate', ARRAY['idiom', 'wishes', 'theater']),
('Piece of cake', 'Something very easy', 'phrase', '/piːs əv keɪk/', 'expressions', 'beginner', ARRAY['idiom', 'easy', 'simple']),
('Hit the books', 'To study hard', 'phrase', '/hɪt ðə bʊks/', 'expressions', 'intermediate', ARRAY['idiom', 'study', 'education']),
('Once in a blue moon', 'Very rarely', 'phrase', '/wʌns ɪn ə bluː muːn/', 'expressions', 'advanced', ARRAY['idiom', 'rare', 'time']),
('Bite the bullet', 'To face a difficult situation bravely', 'phrase', '/baɪt ðə ˈbʊlɪt/', 'expressions', 'advanced', ARRAY['idiom', 'courage', 'difficulty']),

-- Academic Vocabulary
('Analyze', 'To examine in detail', 'verb', '/ˈænəlaɪz/', 'vocabulary', 'intermediate', ARRAY['academic', 'examine', 'study']),
('Evaluate', 'To judge or calculate the quality', 'verb', '/ɪˈvæljueɪt/', 'vocabulary', 'advanced', ARRAY['academic', 'assessment', 'judgment']),
('Summarize', 'To give a brief statement of the main points', 'verb', '/ˈsʌməraɪz/', 'vocabulary', 'intermediate', ARRAY['academic', 'brief', 'main points']),
('Hypothesis', 'An idea or explanation that you test', 'noun', '/haɪˈpɒθəsɪs/', 'vocabulary', 'advanced', ARRAY['academic', 'science', 'theory']),
('Conclusion', 'The end or finish of an event or process', 'noun', '/kənˈkluːʒn/', 'vocabulary', 'intermediate', ARRAY['academic', 'end', 'result']),
('Evidence', 'The available body of facts or information', 'noun', '/ˈevɪdəns/', 'vocabulary', 'intermediate', ARRAY['academic', 'proof', 'facts']),

-- Study Terms
('Review', 'To study again', 'verb', '/rɪˈvjuː/', 'vocabulary', 'beginner', ARRAY['study', 'revision', 'learning']),
('Practice', 'Repeated exercise to improve skill', 'noun', '/ˈpræktɪs/', 'vocabulary', 'beginner', ARRAY['study', 'skill', 'improvement']),
('Memorize', 'To learn by heart', 'verb', '/ˈmeməraɪz/', 'vocabulary', 'intermediate', ARRAY['study', 'memory', 'learning']),
('Comprehend', 'To understand fully', 'verb', '/ˌkɒmprɪˈhend/', 'vocabulary', 'advanced', ARRAY['study', 'understanding', 'grasp']),

-- Test/Quiz Terms
('Multiple Choice', 'Question with several answer options', 'noun', '/ˈmʌltɪpl tʃɔɪs/', 'vocabulary', 'beginner', ARRAY['test', 'exam', 'question type']),
('Essay', 'A piece of writing on a particular subject', 'noun', '/ˈeseɪ/', 'vocabulary', 'intermediate', ARRAY['test', 'writing', 'academic']),
('Quiz', 'A short test of knowledge', 'noun', '/kwɪz/', 'vocabulary', 'beginner', ARRAY['test', 'assessment', 'short']),
('Examination', 'A formal test of knowledge', 'noun', '/ɪɡˌzæmɪˈneɪʃn/', 'vocabulary', 'intermediate', ARRAY['test', 'formal', 'assessment']),
('Pass with flying colors', 'To pass with high marks', 'phrase', '/pæs wɪð ˈflaɪɪŋ ˈkʌlərz/', 'expressions', 'intermediate', ARRAY['success', 'exam', 'achievement'])
ON CONFLICT (term_lower) DO UPDATE SET
    definition = EXCLUDED.definition,
    part_of_speech = EXCLUDED.part_of_speech,
    phonetic_spelling = EXCLUDED.phonetic_spelling,
    category = EXCLUDED.category,
    difficulty_level = EXCLUDED.difficulty_level,
    tags = EXCLUDED.tags;

-- ============================================
-- SEED EXAMPLES
-- ============================================

DO $$
DECLARE
    noun_id UUID;
    verb_id UUID;
    piece_of_cake_id UUID;
    analyze_id UUID;
    present_simple_id UUID;
BEGIN
    -- Get IDs
    SELECT id INTO noun_id FROM public.glossary_terms WHERE term = 'Noun';
    SELECT id INTO verb_id FROM public.glossary_terms WHERE term = 'Verb';
    SELECT id INTO piece_of_cake_id FROM public.glossary_terms WHERE term = 'Piece of cake';
    SELECT id INTO analyze_id FROM public.glossary_terms WHERE term = 'Analyze';
    SELECT id INTO present_simple_id FROM public.glossary_terms WHERE term = 'Present Simple';

    -- Insert examples if terms exist
    IF noun_id IS NOT NULL THEN
        INSERT INTO public.glossary_examples (term_id, example_text, translation, context_type, source_title, highlight_start, highlight_end)
        VALUES 
        (noun_id, 'The **dog** barked loudly in the garden.', 'الكلب ينبح بصوت عالٍ في الحديقة.', 'lesson', 'Basic Grammar - Unit 1', 5, 8),
        (noun_id, 'She is a talented **musician** who plays the piano.', 'إنها موسيقية موهوبة تعزف على البيانو.', 'exercise', 'Grammar Practice - Exercise 3', 20, 29),
        (noun_id, 'The **students** are studying for their exams.', 'الطلاب يدرسون لاختباراتهم.', 'lesson', 'School Vocabulary', 5, 13)
        ON CONFLICT DO NOTHING;
    END IF;

    IF verb_id IS NOT NULL THEN
        INSERT INTO public.glossary_examples (term_id, example_text, translation, context_type, source_title, highlight_start, highlight_end)
        VALUES 
        (verb_id, 'They **run** every morning before school.', 'يركضون كل صباح قبل المدرسة.', 'lesson', 'Daily Routines', 6, 9),
        (verb_id, 'She **writes** beautiful poetry in her free time.', 'تكتب شعراً جميلاً في وقت فراغها.', 'exercise', 'Writing Skills', 4, 10),
        (verb_id, 'We **need** to finish this project today.', 'نحتاج إلى إنهاء هذا المشروع اليوم.', 'summary', 'Project Guidelines', 3, 7)
        ON CONFLICT DO NOTHING;
    END IF;

    IF piece_of_cake_id IS NOT NULL THEN
        INSERT INTO public.glossary_examples (term_id, example_text, translation, context_type, source_title)
        VALUES 
        (piece_of_cake_id, 'The math quiz was a **piece of cake**!', 'كان اختبار الرياضيات سهلاً جداً!', 'exercise', 'Math Expressions Quiz'),
        (piece_of_cake_id, 'After years of practice, playing guitar is **piece of cake** for him.', 'بعد سنوات من التدريب، العزف على الجيتار سهل جداً بالنسبة له.', 'lesson', 'Advanced Expressions')
        ON CONFLICT DO NOTHING;
    END IF;

    IF analyze_id IS NOT NULL THEN
        INSERT INTO public.glossary_examples (term_id, example_text, translation, context_type, source_title)
        VALUES 
        (analyze_id, 'Scientists **analyze** data to find patterns.', 'يقوم العلماء بتحليل البيانات للعثور على أنماط.', 'lesson', 'Scientific Method'),
        (analyze_id, 'You need to **analyze** the poem before writing your essay.', 'تحتاج إلى تحليل القصيدة قبل كتابة مقالتك.', 'exercise', 'Literature Analysis')
        ON CONFLICT DO NOTHING;
    END IF;

    IF present_simple_id IS NOT NULL THEN
        INSERT INTO public.glossary_examples (term_id, example_text, translation, context_type, source_title, highlight_start, highlight_end)
        VALUES 
        (present_simple_id, 'I **go** to school every day.', 'أذهب إلى المدرسة كل يوم.', 'lesson', 'Daily Routines - Present Simple', 2, 5),
        (present_simple_id, 'She **studies** English three times a week.', 'تدرس الإنجليزية ثلاث مرات في الأسبوع.', 'exercise', 'Present Simple Practice', 4, 11),
        (present_simple_id, 'The sun **rises** in the east.', 'تشرق الشمس في الشرق.', 'lesson', 'General Truths', 9, 15)
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- ============================================
-- COMPLETION
-- ============================================

SELECT 'Interactive Glossary System setup complete!' as status;
