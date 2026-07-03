-- ============================================
-- SYNCHRONIZED VIDEO NOTES SYSTEM
-- Personal notes with timestamp navigation
-- ============================================

-- ============================================
-- TABLES
-- ============================================

-- Video Notes Table - Stores student notes with timestamps
CREATE TABLE IF NOT EXISTS public.video_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    video_id UUID NOT NULL, -- Can reference content_videos or be generic
    video_title TEXT NOT NULL,
    course_id UUID, -- Optional reference to course
    course_name TEXT, -- Course name for display
    chapter_id UUID, -- Optional reference to chapter/unit
    chapter_name TEXT, -- Chapter/Unit name for organization
    
    -- Timestamp data
    timestamp_seconds INTEGER NOT NULL, -- Video position in seconds
    timestamp_formatted TEXT GENERATED ALWAYS AS (
        FLOOR(timestamp_seconds / 3600)::TEXT || ':' || 
        LPAD(FLOOR((timestamp_seconds % 3600) / 60)::TEXT, 2, '0') || ':' || 
        LPAD((timestamp_seconds % 60)::TEXT, 2, '0')
    ) STORED, -- HH:MM:SS format
    
    -- Note content
    note_text TEXT NOT NULL,
    note_title TEXT, -- Optional title/summary
    
    -- Metadata
    color_tag TEXT DEFAULT 'blue' CHECK (color_tag IN ('blue', 'green', 'yellow', 'orange', 'red', 'purple', 'pink')),
    is_pinned BOOLEAN DEFAULT false,
    is_important BOOLEAN DEFAULT false,
    is_public BOOLEAN DEFAULT false, -- Can be shared with other students
    
    -- Tracking
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    viewed_count INTEGER DEFAULT 0 -- How many times student viewed this note
);

-- Video Note Tags - For organizing notes
CREATE TABLE IF NOT EXISTS public.video_note_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    note_id UUID NOT NULL REFERENCES public.video_notes(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(note_id, tag)
);

-- Video Note Reactions - For shared notes
CREATE TABLE IF NOT EXISTS public.video_note_reactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    note_id UUID NOT NULL REFERENCES public.video_notes(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reaction_type TEXT NOT NULL CHECK (reaction_type IN ('like', 'helpful', 'insightful')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(note_id, student_id)
);

-- Note Sharing/Links - When notes reference each other
CREATE TABLE IF NOT EXISTS public.video_note_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_note_id UUID NOT NULL REFERENCES public.video_notes(id) ON DELETE CASCADE,
    target_note_id UUID NOT NULL REFERENCES public.video_notes(id) ON DELETE CASCADE,
    link_type TEXT DEFAULT 'related' CHECK (link_type IN ('related', 'follow_up', 'reference')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(source_note_id, target_note_id)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_video_notes_student ON public.video_notes(student_id);
CREATE INDEX IF NOT EXISTS idx_video_notes_video ON public.video_notes(video_id);
CREATE INDEX IF NOT EXISTS idx_video_notes_course ON public.video_notes(course_id);
CREATE INDEX IF NOT EXISTS idx_video_notes_chapter ON public.video_notes(chapter_id);
CREATE INDEX IF NOT EXISTS idx_video_notes_timestamp ON public.video_notes(timestamp_seconds);
CREATE INDEX IF NOT EXISTS idx_video_notes_pinned ON public.video_notes(student_id, is_pinned) WHERE is_pinned = true;
CREATE INDEX IF NOT EXISTS idx_video_notes_important ON public.video_notes(student_id, is_important) WHERE is_important = true;
CREATE INDEX IF NOT EXISTS idx_video_notes_created ON public.video_notes(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_notes_search ON public.video_notes USING gin(to_tsvector('english', note_text || ' ' || COALESCE(note_title, '')));

-- ============================================
-- VIEWS
-- ============================================

-- Student Notes Summary View - Organized by course/chapter
CREATE OR REPLACE VIEW public.student_notes_summary AS
SELECT 
    vn.student_id,
    vn.course_id,
    vn.course_name,
    vn.chapter_id,
    vn.chapter_name,
    COUNT(*) as total_notes,
    COUNT(*) FILTER (WHERE vn.is_pinned) as pinned_notes,
    COUNT(*) FILTER (WHERE vn.is_important) as important_notes,
    MAX(vn.created_at) as last_note_date,
    MIN(vn.timestamp_seconds) as first_timestamp,
    MAX(vn.timestamp_seconds) as last_timestamp
FROM public.video_notes vn
GROUP BY vn.student_id, vn.course_id, vn.course_name, vn.chapter_id, vn.chapter_name;

-- Notes with reactions count (for public notes)
CREATE OR REPLACE VIEW public.video_notes_with_reactions AS
SELECT 
    vn.*,
    COUNT(vnr.id) FILTER (WHERE vnr.reaction_type = 'like') as likes_count,
    COUNT(vnr.id) FILTER (WHERE vnr.reaction_type = 'helpful') as helpful_count,
    COUNT(vnr.id) FILTER (WHERE vnr.reaction_type = 'insightful') as insightful_count
FROM public.video_notes vn
LEFT JOIN public.video_note_reactions vnr ON vn.id = vnr.note_id
WHERE vn.is_public = true
GROUP BY vn.id;

-- ============================================
-- FUNCTIONS
-- ============================================

-- Add or update video note
CREATE OR REPLACE FUNCTION public.add_video_note(
    p_student_id UUID,
    p_video_id UUID,
    p_video_title TEXT,
    p_course_id UUID,
    p_course_name TEXT,
    p_chapter_id UUID,
    p_chapter_name TEXT,
    p_timestamp_seconds INTEGER,
    p_note_text TEXT,
    p_note_title TEXT DEFAULT NULL,
    p_color_tag TEXT DEFAULT 'blue'
)
RETURNS UUID AS $$
DECLARE
    new_note_id UUID;
BEGIN
    INSERT INTO public.video_notes (
        student_id, video_id, video_title, course_id, course_name,
        chapter_id, chapter_name, timestamp_seconds, note_text,
        note_title, color_tag
    ) VALUES (
        p_student_id, p_video_id, p_video_title, p_course_id, p_course_name,
        p_chapter_id, p_chapter_name, p_timestamp_seconds, p_note_text,
        p_note_title, p_color_tag
    )
    RETURNING id INTO new_note_id;
    
    RETURN new_note_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get student notes by course/chapter
CREATE OR REPLACE FUNCTION public.get_student_notes(
    p_student_id UUID,
    p_course_id UUID DEFAULT NULL,
    p_chapter_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    id UUID,
    video_id UUID,
    video_title TEXT,
    course_id UUID,
    course_name TEXT,
    chapter_id UUID,
    chapter_name TEXT,
    timestamp_seconds INTEGER,
    timestamp_formatted TEXT,
    note_text TEXT,
    note_title TEXT,
    color_tag TEXT,
    is_pinned BOOLEAN,
    is_important BOOLEAN,
    is_public BOOLEAN,
    created_at TIMESTAMPTZ,
    tags TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        vn.id,
        vn.video_id,
        vn.video_title,
        vn.course_id,
        vn.course_name,
        vn.chapter_id,
        vn.chapter_name,
        vn.timestamp_seconds,
        vn.timestamp_formatted,
        vn.note_text,
        vn.note_title,
        vn.color_tag,
        vn.is_pinned,
        vn.is_important,
        vn.is_public,
        vn.created_at,
        COALESCE(
            (SELECT ARRAY_AGG(vnt.tag) 
             FROM public.video_note_tags vnt 
             WHERE vnt.note_id = vn.id),
            ARRAY[]::TEXT[]
        ) as tags
    FROM public.video_notes vn
    WHERE vn.student_id = p_student_id
        AND (p_course_id IS NULL OR vn.course_id = p_course_id)
        AND (p_chapter_id IS NULL OR vn.chapter_id = p_chapter_id)
    ORDER BY vn.is_pinned DESC, vn.is_important DESC, vn.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Search student notes
CREATE OR REPLACE FUNCTION public.search_video_notes(
    p_student_id UUID,
    p_search_query TEXT,
    p_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
    id UUID,
    video_id UUID,
    video_title TEXT,
    timestamp_seconds INTEGER,
    timestamp_formatted TEXT,
    note_text TEXT,
    note_title TEXT,
    color_tag TEXT,
    rank REAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        vn.id,
        vn.video_id,
        vn.video_title,
        vn.timestamp_seconds,
        vn.timestamp_formatted,
        vn.note_text,
        vn.note_title,
        vn.color_tag,
        ts_rank(to_tsvector('english', vn.note_text || ' ' || COALESCE(vn.note_title, '')), plainto_tsquery('english', p_search_query)) as rank
    FROM public.video_notes vn
    WHERE vn.student_id = p_student_id
        AND (
            vn.note_text ILIKE '%' || p_search_query || '%'
            OR vn.note_title ILIKE '%' || p_search_query || '%'
            OR to_tsvector('english', vn.note_text || ' ' || COALESCE(vn.note_title, '')) @@ plainto_tsquery('english', p_search_query)
        )
    ORDER BY rank DESC, vn.created_at DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Toggle note pin status
CREATE OR REPLACE FUNCTION public.toggle_note_pin(p_note_id UUID, p_student_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    new_status BOOLEAN;
BEGIN
    UPDATE public.video_notes
    SET is_pinned = NOT is_pinned,
        updated_at = NOW()
    WHERE id = p_note_id AND student_id = p_student_id
    RETURNING is_pinned INTO new_status;
    
    RETURN new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Toggle note important status
CREATE OR REPLACE FUNCTION public.toggle_note_important(p_note_id UUID, p_student_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    new_status BOOLEAN;
BEGIN
    UPDATE public.video_notes
    SET is_important = NOT is_important,
        updated_at = NOW()
    WHERE id = p_note_id AND student_id = p_student_id
    RETURNING is_important INTO new_status;
    
    RETURN new_status;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get notes at specific timestamp (for jumping to notes)
CREATE OR REPLACE FUNCTION public.get_notes_at_timestamp(
    p_video_id UUID,
    p_timestamp INTEGER,
    p_window_seconds INTEGER DEFAULT 5
)
RETURNS TABLE (
    id UUID,
    student_id UUID,
    note_text TEXT,
    timestamp_seconds INTEGER,
    timestamp_formatted TEXT,
    seconds_diff INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        vn.id,
        vn.student_id,
        vn.note_text,
        vn.timestamp_seconds,
        vn.timestamp_formatted,
        ABS(vn.timestamp_seconds - p_timestamp) as seconds_diff
    FROM public.video_notes vn
    WHERE vn.video_id = p_video_id
        AND ABS(vn.timestamp_seconds - p_timestamp) <= p_window_seconds
    ORDER BY seconds_diff ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get note statistics for student
CREATE OR REPLACE FUNCTION public.get_student_note_stats(p_student_id UUID)
RETURNS JSONB AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'total_notes', COUNT(*),
        'pinned_notes', COUNT(*) FILTER (WHERE is_pinned),
        'important_notes', COUNT(*) FILTER (WHERE is_important),
        'public_notes', COUNT(*) FILTER (WHERE is_public),
        'courses_with_notes', COUNT(DISTINCT course_id),
        'chapters_with_notes', COUNT(DISTINCT chapter_id),
        'notes_this_week', COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days'),
        'notes_this_month', COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days'),
        'favorite_color', (
            SELECT color_tag 
            FROM public.video_notes 
            WHERE student_id = p_student_id 
            GROUP BY color_tag 
            ORDER BY COUNT(*) DESC 
            LIMIT 1
        ),
        'most_active_course', (
            SELECT jsonb_build_object('id', course_id, 'name', course_name, 'count', COUNT(*))
            FROM public.video_notes 
            WHERE student_id = p_student_id AND course_id IS NOT NULL
            GROUP BY course_id, course_name
            ORDER BY COUNT(*) DESC
            LIMIT 1
        )
    ) INTO result
    FROM public.video_notes
    WHERE student_id = p_student_id;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- TRIGGERS
-- ============================================

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION public.update_video_note_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_video_note_timestamp
    BEFORE UPDATE ON public.video_notes
    FOR EACH ROW
    EXECUTE FUNCTION public.update_video_note_timestamp();

-- ============================================
-- RLS POLICIES
-- ============================================

ALTER TABLE public.video_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_note_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_note_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_note_links ENABLE ROW LEVEL SECURITY;

-- Video Notes - Students can only see their own notes OR public notes from others
CREATE POLICY "Students can view own notes"
    ON public.video_notes FOR SELECT
    TO authenticated
    USING (student_id = auth.uid() OR is_public = true);

CREATE POLICY "Students can create own notes"
    ON public.video_notes FOR INSERT
    TO authenticated
    WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own notes"
    ON public.video_notes FOR UPDATE
    TO authenticated
    USING (student_id = auth.uid());

CREATE POLICY "Students can delete own notes"
    ON public.video_notes FOR DELETE
    TO authenticated
    USING (student_id = auth.uid());

-- Note Tags - Students can manage tags for their own notes
CREATE POLICY "Students can view tags for accessible notes"
    ON public.video_note_tags FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.video_notes vn 
            WHERE vn.id = video_note_tags.note_id 
            AND (vn.student_id = auth.uid() OR vn.is_public = true)
        )
    );

CREATE POLICY "Students can manage tags for own notes"
    ON public.video_note_tags FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.video_notes vn 
            WHERE vn.id = video_note_tags.note_id 
            AND vn.student_id = auth.uid()
        )
    );

-- Note Reactions - Students can view all, but only react once
CREATE POLICY "Anyone can view reactions"
    ON public.video_note_reactions FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Students can add reactions"
    ON public.video_note_reactions FOR INSERT
    TO authenticated
    WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can remove own reactions"
    ON public.video_note_reactions FOR DELETE
    TO authenticated
    USING (student_id = auth.uid());

-- Note Links - Viewable if source note is accessible
CREATE POLICY "Students can view note links"
    ON public.video_note_links FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.video_notes vn 
            WHERE vn.id = video_note_links.source_note_id 
            AND (vn.student_id = auth.uid() OR vn.is_public = true)
        )
    );

CREATE POLICY "Students can create links from own notes"
    ON public.video_note_links FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.video_notes vn 
            WHERE vn.id = video_note_links.source_note_id 
            AND vn.student_id = auth.uid()
        )
    );

-- ============================================
-- COMPLETION
-- ============================================

SELECT 'Video Notes System setup complete!' as status;
