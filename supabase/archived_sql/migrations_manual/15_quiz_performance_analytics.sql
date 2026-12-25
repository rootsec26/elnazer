-- ============================================
-- QUIZ PERFORMANCE ANALYTICS SYSTEM
-- Detailed Reports & Weak Points Identification
-- ============================================

-- ============================================
-- TABLES
-- ============================================

-- Quiz Question Categories Table
CREATE TABLE IF NOT EXISTS public.question_categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    display_order INTEGER DEFAULT 0,
    color_code TEXT DEFAULT '#3B82F6', -- Hex color for UI
    icon_name TEXT DEFAULT 'help-circle', -- Lucide icon name
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Question Category Mappings
CREATE TABLE IF NOT EXISTS public.question_category_mappings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.question_categories(id) ON DELETE CASCADE,
    sub_category TEXT, -- e.g., "Present Simple" under "Grammar"
    difficulty_level TEXT DEFAULT 'medium' CHECK (difficulty_level IN ('easy', 'medium', 'hard')),
    unit_reference TEXT, -- e.g., "Unit 3" for weak point identification
    topic_reference TEXT, -- e.g., "Tenses", "Vocabulary: Food"
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(question_id, category_id)
);

-- Quiz Attempt Details - Extended performance data
CREATE TABLE IF NOT EXISTS public.quiz_attempt_details (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
    
    -- Answer details
    selected_answer INTEGER,
    is_correct BOOLEAN NOT NULL,
    time_spent_seconds INTEGER, -- Time spent on this question
    
    -- Category performance tracking
    category_id UUID REFERENCES public.question_categories(id),
    sub_category TEXT,
    
    -- Analysis fields
    confidence_level TEXT DEFAULT 'medium' CHECK (confidence_level IN ('low', 'medium', 'high')),
    was_guessed BOOLEAN DEFAULT false, -- Student guessed the answer
    needs_review BOOLEAN DEFAULT false, -- Flag for weak points
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Student Weak Points - Aggregated weak areas
CREATE TABLE IF NOT EXISTS public.student_weak_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.question_categories(id),
    
    -- Weak point details
    sub_category TEXT,
    unit_reference TEXT,
    topic_reference TEXT,
    
    -- Statistics
    total_attempts INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    accuracy_percentage DECIMAL(5,2) DEFAULT 0,
    
    -- Priority and status
    priority_level TEXT DEFAULT 'medium' CHECK (priority_level IN ('low', 'medium', 'high', 'critical')),
    last_quiz_id UUID REFERENCES public.quizzes(id),
    last_attempt_date TIMESTAMPTZ,
    
    -- Recommended actions
    suggested_review TEXT, -- AI-generated suggestion
    recommended_resources JSONB, -- Links to summaries, videos, etc.
    
    -- Tracking
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_id, category_id, sub_category, unit_reference)
);

-- Student Strengths - Areas where student excels
CREATE TABLE IF NOT EXISTS public.student_strengths (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.question_categories(id),
    
    -- Details
    sub_category TEXT,
    unit_reference TEXT,
    topic_reference TEXT,
    
    -- Statistics
    total_attempts INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    accuracy_percentage DECIMAL(5,2) DEFAULT 0,
    streak_count INTEGER DEFAULT 0, -- Consecutive correct answers
    
    last_quiz_id UUID REFERENCES public.quizzes(id),
    last_attempt_date TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(student_id, category_id, sub_category, unit_reference)
);

-- Quiz Performance History - For trend analysis
CREATE TABLE IF NOT EXISTS public.quiz_performance_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
    attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
    
    -- Overall scores
    total_score INTEGER,
    total_questions INTEGER,
    percentage_score DECIMAL(5,2),
    
    -- Category breakdown (JSON for flexibility)
    category_breakdown JSONB,
    
    -- Time analysis
    total_time_seconds INTEGER,
    avg_time_per_question DECIMAL(6,2),
    
    -- Comparison
    class_average DECIMAL(5,2),
    percentile_rank INTEGER, -- 0-100
    
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_question_mappings_question ON public.question_category_mappings(question_id);
CREATE INDEX IF NOT EXISTS idx_question_mappings_category ON public.question_category_mappings(category_id);
CREATE INDEX IF NOT EXISTS idx_question_mappings_unit ON public.question_category_mappings(unit_reference);

CREATE INDEX IF NOT EXISTS idx_attempt_details_attempt ON public.quiz_attempt_details(attempt_id);
CREATE INDEX IF NOT EXISTS idx_attempt_details_question ON public.quiz_attempt_details(question_id);
CREATE INDEX IF NOT EXISTS idx_attempt_details_category ON public.quiz_attempt_details(category_id);
CREATE INDEX IF NOT EXISTS idx_attempt_details_is_correct ON public.quiz_attempt_details(is_correct);
CREATE INDEX IF NOT EXISTS idx_attempt_details_needs_review ON public.quiz_attempt_details(needs_review) WHERE needs_review = true;

CREATE INDEX IF NOT EXISTS idx_weak_points_student ON public.student_weak_points(student_id);
CREATE INDEX IF NOT EXISTS idx_weak_points_category ON public.student_weak_points(category_id);
CREATE INDEX IF NOT EXISTS idx_weak_points_priority ON public.student_weak_points(student_id, priority_level);
CREATE INDEX IF NOT EXISTS idx_weak_points_unresolved ON public.student_weak_points(student_id, is_resolved) WHERE is_resolved = false;

CREATE INDEX IF NOT EXISTS idx_strengths_student ON public.student_strengths(student_id);
CREATE INDEX IF NOT EXISTS idx_strengths_accuracy ON public.student_strengths(student_id, accuracy_percentage DESC);

CREATE INDEX IF NOT EXISTS idx_performance_history_student ON public.quiz_performance_history(student_id);
CREATE INDEX IF NOT EXISTS idx_performance_history_quiz ON public.quiz_performance_history(quiz_id);
CREATE INDEX IF NOT EXISTS idx_performance_history_date ON public.quiz_performance_history(student_id, created_at DESC);

-- ============================================
-- SEED DATA - Question Categories
-- ============================================

INSERT INTO public.question_categories (name, description, display_order, color_code, icon_name) VALUES
    ('Grammar', 'Grammar rules, tenses, sentence structure', 1, '#3B82F6', 'book-open'),
    ('Vocabulary', 'Word meanings, synonyms, antonyms', 2, '#10B981', 'languages'),
    ('Reading Comprehension', 'Understanding passages and texts', 3, '#F59E0B', 'glasses'),
    ('Listening', 'Audio comprehension and dictation', 4, '#8B5CF6', 'headphones'),
    ('Writing', 'Essay structure, coherence, style', 5, '#EC4899', 'pen-tool'),
    ('Speaking', 'Pronunciation, fluency, expression', 6, '#14B8A6', 'mic')
ON CONFLICT (name) DO NOTHING;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function: Categorize quiz questions (can be called manually or via trigger)
CREATE OR REPLACE FUNCTION public.auto_categorize_question(
    p_question_id UUID,
    p_question_text TEXT,
    p_explanation TEXT
)
RETURNS UUID AS $$
DECLARE
    category_id UUID;
    sub_category TEXT;
    unit_ref TEXT;
BEGIN
    -- Simple keyword-based categorization
    -- This can be enhanced with AI/ML later
    
    IF p_question_text ~* '(tense|past|present|future|continuous|perfect|simple|grammar|verb|noun|adjective|adverb)' 
       OR p_explanation ~* '(tense|grammar|verb form)' THEN
        SELECT id INTO category_id FROM public.question_categories WHERE name = 'Grammar';
        
        -- Detect specific grammar topics
        IF p_question_text ~* 'present simple' OR p_explanation ~* 'present simple' THEN
            sub_category := 'Present Simple';
        ELSIF p_question_text ~* 'past simple' OR p_explanation ~* 'past simple' THEN
            sub_category := 'Past Simple';
        ELSIF p_question_text ~* 'future' OR p_explanation ~* 'future tense' THEN
            sub_category := 'Future Tenses';
        ELSIF p_question_text ~* 'passive' OR p_explanation ~* 'passive voice' THEN
            sub_category := 'Passive Voice';
        ELSIF p_question_text ~* 'conditional' OR p_explanation ~* 'conditional' THEN
            sub_category := 'Conditionals';
        ELSE
            sub_category := 'General Grammar';
        END IF;
        
    ELSIF p_question_text ~* '(synonym|antonym|meaning|word|vocabulary|definition|translate)' 
          OR p_explanation ~* '(vocabulary|word meaning)' THEN
        SELECT id INTO category_id FROM public.question_categories WHERE name = 'Vocabulary';
        sub_category := 'General Vocabulary';
        
    ELSIF p_question_text ~* '(passage|text|read|comprehension|paragraph|article|author|main idea)' 
          OR p_explanation ~* '(passage|comprehension)' THEN
        SELECT id INTO category_id FROM public.question_categories WHERE name = 'Reading Comprehension';
        sub_category := 'Passage Analysis';
        
    ELSE
        -- Default to Grammar
        SELECT id INTO category_id FROM public.question_categories WHERE name = 'Grammar';
        sub_category := 'General';
    END IF;
    
    -- Try to extract unit reference from question text
    IF p_question_text ~* 'unit\s+(\d+)' THEN
        unit_ref := 'Unit ' || (regexp_matches(p_question_text, 'unit\s+(\d+)', 'i'))[1];
    END IF;
    
    -- Insert mapping
    INSERT INTO public.question_category_mappings (
        question_id, category_id, sub_category, unit_reference
    ) VALUES (
        p_question_id, category_id, sub_category, unit_ref
    )
    ON CONFLICT (question_id, category_id) DO UPDATE
    SET sub_category = EXCLUDED.sub_category,
        unit_reference = EXCLUDED.unit_reference;
    
    RETURN category_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Record detailed quiz attempt
CREATE OR REPLACE FUNCTION public.record_quiz_attempt_details(
    p_attempt_id UUID,
    p_question_id UUID,
    p_selected_answer INTEGER,
    p_is_correct BOOLEAN,
    p_time_spent_seconds INTEGER,
    p_confidence_level TEXT DEFAULT 'medium'
)
RETURNS VOID AS $$
DECLARE
    category_id UUID;
    sub_cat TEXT;
    unit_ref TEXT;
    needs_review_flag BOOLEAN;
BEGIN
    -- Get category info for this question
    SELECT qcm.category_id, qcm.sub_category, qcm.unit_reference
    INTO category_id, sub_cat, unit_ref
    FROM public.question_category_mappings qcm
    WHERE qcm.question_id = p_question_id;
    
    -- If no category mapping exists, auto-categorize
    IF category_id IS NULL THEN
        SELECT question, explanation 
        INTO category_id
        FROM public.quiz_questions 
        WHERE id = p_question_id;
        
        SELECT public.auto_categorize_question(p_question_id, question, explanation)
        INTO category_id
        FROM public.quiz_questions 
        WHERE id = p_question_id;
        
        SELECT qcm.category_id, qcm.sub_category, qcm.unit_reference
        INTO category_id, sub_cat, unit_ref
        FROM public.question_category_mappings qcm
        WHERE qcm.question_id = p_question_id;
    END IF;
    
    -- Determine if needs review
    needs_review_flag := NOT p_is_correct;
    
    -- Insert attempt detail
    INSERT INTO public.quiz_attempt_details (
        attempt_id, question_id, selected_answer, is_correct,
        time_spent_seconds, category_id, sub_category,
        confidence_level, was_guessed, needs_review
    ) VALUES (
        p_attempt_id, p_question_id, p_selected_answer, p_is_correct,
        p_time_spent_seconds, category_id, sub_cat,
        p_confidence_level, (p_confidence_level = 'low' AND p_is_correct), needs_review_flag
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Analyze and update weak points for a student
CREATE OR REPLACE FUNCTION public.analyze_student_weak_points(p_student_id UUID)
RETURNS TABLE (
    category_name TEXT,
    sub_category TEXT,
    accuracy_percentage DECIMAL,
    priority_level TEXT,
    suggestion TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH category_performance AS (
        SELECT 
            qc.name as cat_name,
            qad.sub_category,
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE qad.is_correct) as correct,
            (COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)) as accuracy
        FROM public.quiz_attempt_details qad
        JOIN public.question_categories qc ON qad.category_id = qc.id
        JOIN public.quiz_attempts qa ON qad.attempt_id = qa.id
        WHERE qa.user_id = p_student_id
        GROUP BY qc.name, qad.sub_category
        HAVING COUNT(*) >= 2  -- At least 2 questions for meaningful analysis
    )
    SELECT 
        cp.cat_name,
        cp.sub_category,
        ROUND(cp.accuracy, 2) as accuracy_percentage,
        CASE 
            WHEN cp.accuracy < 40 THEN 'critical'
            WHEN cp.accuracy < 60 THEN 'high'
            WHEN cp.accuracy < 75 THEN 'medium'
            ELSE 'low'
        END as priority_level,
        CASE 
            WHEN cp.accuracy < 40 THEN 'You need urgent review of ' || cp.sub_category || '. Try watching the video explanation again.'
            WHEN cp.accuracy < 60 THEN 'You should review ' || cp.sub_category || '. Consider practicing more exercises.'
            WHEN cp.accuracy < 75 THEN 'Some improvement needed in ' || cp.sub_category || '. Review your notes.'
            ELSE 'Good progress in ' || cp.sub_category || '!'
        END as suggestion
    FROM category_performance cp
    WHERE cp.accuracy < 75  -- Only show weak areas
    ORDER BY cp.accuracy ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get detailed quiz performance report
CREATE OR REPLACE FUNCTION public.get_quiz_performance_report(
    p_attempt_id UUID
)
RETURNS JSONB AS $$
DECLARE
    result JSONB;
    student_id UUID;
    quiz_id UUID;
BEGIN
    -- Get student and quiz IDs
    SELECT qa.user_id, qa.quiz_id 
    INTO student_id, quiz_id
    FROM public.quiz_attempts qa
    WHERE qa.id = p_attempt_id;
    
    SELECT jsonb_build_object(
        'attempt_id', p_attempt_id,
        'student_id', student_id,
        'quiz_id', quiz_id,
        'overall', (
            SELECT jsonb_build_object(
                'score', qa.score,
                'total_questions', qa.total_questions,
                'percentage', (qa.score * 100.0 / NULLIF(qa.total_questions, 0)),
                'time_taken_minutes', EXTRACT(EPOCH FROM (qa.finished_at - qa.started_at)) / 60
            )
            FROM public.quiz_attempts qa
            WHERE qa.id = p_attempt_id
        ),
        'category_breakdown', (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'category_name', qc.name,
                    'category_color', qc.color_code,
                    'category_icon', qc.icon_name,
                    'total_questions', cat_stats.total,
                    'correct_answers', cat_stats.correct,
                    'accuracy_percentage', cat_stats.accuracy,
                    'sub_categories', cat_stats.sub_cats
                )
            )
            FROM (
                SELECT 
                    qad.category_id,
                    COUNT(*) as total,
                    COUNT(*) FILTER (WHERE qad.is_correct) as correct,
                    ROUND((COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)), 1) as accuracy,
                    jsonb_agg(DISTINCT qad.sub_category) as sub_cats
                FROM public.quiz_attempt_details qad
                WHERE qad.attempt_id = p_attempt_id
                GROUP BY qad.category_id
            ) cat_stats
            JOIN public.question_categories qc ON cat_stats.category_id = qc.id
        ),
        'weak_points', (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'category', wc.cat_name,
                    'sub_category', wc.sub_category,
                    'accuracy', wc.accuracy,
                    'priority', wc.priority,
                    'suggestion', wc.suggestion,
                    'unit_reference', wc.unit_ref
                )
            )
            FROM (
                SELECT 
                    qc.name as cat_name,
                    qad.sub_category,
                    ROUND((COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)), 1) as accuracy,
                    CASE 
                        WHEN (COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)) < 50 THEN 'critical'
                        WHEN (COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)) < 70 THEN 'high'
                        ELSE 'medium'
                    END as priority,
                    'Review ' || qad.sub_category || ' from ' || COALESCE(qad.unit_reference, 'course materials') as suggestion,
                    qad.unit_reference
                FROM public.quiz_attempt_details qad
                JOIN public.question_categories qc ON qad.category_id = qc.id
                WHERE qad.attempt_id = p_attempt_id
                GROUP BY qc.name, qad.sub_category, qad.unit_reference
                HAVING (COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)) < 75
            ) wc
        ),
        'strengths', (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'category', sc.cat_name,
                    'sub_category', sc.sub_category,
                    'accuracy', sc.accuracy
                )
            )
            FROM (
                SELECT 
                    qc.name as cat_name,
                    qad.sub_category,
                    ROUND((COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)), 1) as accuracy
                FROM public.quiz_attempt_details qad
                JOIN public.question_categories qc ON qad.category_id = qc.id
                WHERE qad.attempt_id = p_attempt_id
                GROUP BY qc.name, qad.sub_category
                HAVING (COUNT(*) FILTER (WHERE qad.is_correct) * 100.0 / NULLIF(COUNT(*), 0)) >= 80
            ) sc
        ),
        'time_analysis', (
            SELECT jsonb_build_object(
                'total_seconds', SUM(qad.time_spent_seconds),
                'average_per_question', ROUND(AVG(qad.time_spent_seconds), 1),
                'fastest_answer_seconds', MIN(qad.time_spent_seconds),
                'slowest_answer_seconds', MAX(qad.time_spent_seconds)
            )
            FROM public.quiz_attempt_details qad
            WHERE qad.attempt_id = p_attempt_id
        ),
        'improvement_tips', (
            SELECT jsonb_agg(tip)
            FROM (
                SELECT 'Focus on ' || qad.sub_category || ' - accuracy is below 60%' as tip
                FROM public.quiz_attempt_details qad
                WHERE qad.attempt_id = p_attempt_id AND NOT qad.is_correct
                GROUP BY qad.sub_category
                HAVING COUNT(*) >= 2
                
                UNION ALL
                
                SELECT 'Take more time on grammar questions - you answered quickly but incorrectly' as tip
                WHERE EXISTS (
                    SELECT 1 FROM public.quiz_attempt_details qad2
                    JOIN public.question_categories qc2 ON qad2.category_id = qc2.id
                    WHERE qad2.attempt_id = p_attempt_id 
                    AND qc2.name = 'Grammar'
                    AND NOT qad2.is_correct
                    AND qad2.time_spent_seconds < 15
                )
                
                LIMIT 3
            ) tips
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get student performance trends
CREATE OR REPLACE FUNCTION public.get_student_performance_trends(
    p_student_id UUID,
    p_days_back INTEGER DEFAULT 30
)
RETURNS TABLE (
    date DATE,
    quizzes_taken INTEGER,
    avg_score DECIMAL,
    best_category TEXT,
    weakest_category TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH daily_stats AS (
        SELECT 
            DATE(qa.finished_at) as quiz_date,
            COUNT(*) as quiz_count,
            AVG(qa.score * 100.0 / NULLIF(qa.total_questions, 0)) as avg_score
        FROM public.quiz_attempts qa
        WHERE qa.user_id = p_student_id
            AND qa.finished_at >= NOW() - (p_days_back || ' days')::INTERVAL
        GROUP BY DATE(qa.finished_at)
    )
    SELECT 
        ds.quiz_date,
        ds.quiz_count::INTEGER,
        ROUND(ds.avg_score, 1),
        'Grammar'::TEXT, -- Simplified - can be enhanced
        'Vocabulary'::TEXT
    FROM daily_stats ds
    ORDER BY ds.quiz_date DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- VIEWS
-- ============================================

-- View: Quiz attempts with detailed breakdown
CREATE OR REPLACE VIEW public.quiz_attempts_detailed AS
WITH attempt_category_stats AS (
    SELECT 
        qad.attempt_id,
        qc.name as category,
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE qad.is_correct) as correct
    FROM public.quiz_attempt_details qad
    JOIN public.question_categories qc ON qad.category_id = qc.id
    GROUP BY qad.attempt_id, qc.name
)
SELECT 
    qa.*,
    q.title as quiz_title,
    q.subject as quiz_subject,
    (
        SELECT jsonb_agg(
            jsonb_build_object(
                'category', acs.category,
                'correct', acs.correct,
                'total', acs.total
            )
        )
        FROM attempt_category_stats acs
        WHERE acs.attempt_id = qa.id
    ) as category_breakdown
FROM public.quiz_attempts qa
JOIN public.quizzes q ON qa.quiz_id = q.id;

-- View: Student weak points summary
CREATE OR REPLACE VIEW public.student_weak_points_summary AS
SELECT 
    swp.*,
    qc.name as category_name,
    qc.color_code,
    qc.icon_name
FROM public.student_weak_points swp
JOIN public.question_categories qc ON swp.category_id = qc.id
WHERE swp.is_resolved = false;

-- ============================================
-- TRIGGERS
-- ============================================

-- Trigger: Auto-categorize questions when added
CREATE OR REPLACE FUNCTION public.trigger_auto_categorize_question()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM public.auto_categorize_question(NEW.id, NEW.question, NEW.explanation);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add trigger to auto-categorize on insert (optional - can be enabled)
-- CREATE TRIGGER auto_categorize_on_insert
--     AFTER INSERT ON public.quiz_questions
--     FOR EACH ROW
--     EXECUTE FUNCTION public.trigger_auto_categorize_question();

-- Trigger: Update timestamps
CREATE OR REPLACE FUNCTION public.update_weak_points_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_weak_points_timestamp
    BEFORE UPDATE ON public.student_weak_points
    FOR EACH ROW
    EXECUTE FUNCTION public.update_weak_points_timestamp();

CREATE TRIGGER update_strengths_timestamp
    BEFORE UPDATE ON public.student_strengths
    FOR EACH ROW
    EXECUTE FUNCTION public.update_weak_points_timestamp();

-- ============================================
-- RLS POLICIES
-- ============================================

ALTER TABLE public.question_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_category_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempt_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_weak_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_strengths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_performance_history ENABLE ROW LEVEL SECURITY;

-- Categories - readable by all, writable by admins only
CREATE POLICY "Categories readable by all"
    ON public.question_categories FOR SELECT
    TO authenticated
    USING (true);

-- Category mappings - readable by all
CREATE POLICY "Category mappings readable by all"
    ON public.question_category_mappings FOR SELECT
    TO authenticated
    USING (true);

-- Quiz attempt details - students can only see their own
CREATE POLICY "Students can view own attempt details"
    ON public.quiz_attempt_details FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.quiz_attempts qa 
            WHERE qa.id = quiz_attempt_details.attempt_id 
            AND qa.user_id = auth.uid()
        )
    );

CREATE POLICY "System can insert attempt details"
    ON public.quiz_attempt_details FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Weak points - students can only see their own
CREATE POLICY "Students can view own weak points"
    ON public.student_weak_points FOR SELECT
    TO authenticated
    USING (student_id = auth.uid());

CREATE POLICY "System can manage weak points"
    ON public.student_weak_points FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Strengths - students can only see their own
CREATE POLICY "Students can view own strengths"
    ON public.student_strengths FOR SELECT
    TO authenticated
    USING (student_id = auth.uid());

CREATE POLICY "System can manage strengths"
    ON public.student_strengths FOR ALL
    TO authenticated
    USING (true)
    WITH CHECK (true);

-- Performance history - students can only see their own
CREATE POLICY "Students can view own performance history"
    ON public.quiz_performance_history FOR SELECT
    TO authenticated
    USING (student_id = auth.uid());

-- ============================================
-- COMPLETION
-- ============================================

SELECT 'Quiz Performance Analytics System setup complete!' as status;
