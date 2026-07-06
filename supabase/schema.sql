-- Masar X Database Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE,
    full_name TEXT,
    display_name TEXT,
    avatar_url TEXT,
    website TEXT,
    academic_level TEXT,
    department TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ADMINS
-- ============================================
CREATE TABLE IF NOT EXISTS public.admins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('super_admin', 'admin', 'doctor', 'viewer')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================
-- SUBJECTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.subjects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    show_on_home BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SUMMARIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    subject TEXT NOT NULL,
    year TEXT NOT NULL,
    department TEXT NOT NULL,
    content TEXT NOT NULL,
    pdf_url TEXT,
    contributor_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- QUIZZES
-- ============================================
CREATE TABLE IF NOT EXISTS public.quizzes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'ai', 'summary')),
    summary_id UUID REFERENCES public.summaries(id) ON DELETE SET NULL,
    subject TEXT,
    department TEXT,
    year TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    duration_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- QUIZ QUESTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS public.quiz_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    options JSONB NOT NULL,
    correct_answer INTEGER NOT NULL,
    explanation TEXT,
    image_url TEXT,
    order_index INTEGER
);

-- ============================================
-- QUIZ ATTEMPTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.quiz_attempts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    answers JSONB,
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    time_taken_seconds INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- REVIEWS
-- ============================================
CREATE TABLE IF NOT EXISTS public.reviews (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    content TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    summary_id UUID REFERENCES public.summaries(id) ON DELETE CASCADE,
    quiz_id UUID REFERENCES public.quizzes(id) ON DELETE CASCADE,
    course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    -- Ensure at least one content type is referenced
    CONSTRAINT check_content_type CHECK (
        (summary_id IS NOT NULL)::integer +
        (quiz_id IS NOT NULL)::integer +
        (course_id IS NOT NULL)::integer = 1
    )
);

-- ============================================
-- NEWS
-- ============================================
CREATE TABLE IF NOT EXISTS public.news (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'general' CHECK (type IN ('general', 'academic', 'urgent', 'custom')),
    is_active BOOLEAN DEFAULT true,
    priority INTEGER NOT NULL DEFAULT 0,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    subject TEXT,
    department TEXT,
    year TEXT,
    custom_category TEXT,
    file_url TEXT,
    image_urls TEXT[],
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- APPEALS
-- ============================================
CREATE TABLE IF NOT EXISTS public.appeals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    content_id UUID NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('summary', 'quiz', 'course', 'news')),
    content_title TEXT,
    reason TEXT NOT NULL,
    description TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'rejected')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- COURSES
-- ============================================
CREATE TABLE IF NOT EXISTS public.courses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT,
    instructor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    price NUMERIC(10, 2),
    is_published BOOLEAN DEFAULT false,
    academic_level TEXT,
    course_image TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ENROLLMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.enrollments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'rejected')),
    payment_screenshot_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(student_id, course_id)
);

-- ============================================
-- COURSE SUMMARIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    order_index INTEGER DEFAULT 0,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- COURSE VIDEOS
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_videos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'ar' CHECK (language IN ('ar', 'en')),
    duration INTEGER,
    order_index INTEGER DEFAULT 0,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- COURSE FILES
-- ============================================
CREATE TABLE IF NOT EXISTS public.course_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    file_url TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_size INTEGER,
    order_index INTEGER DEFAULT 0,
    secondary_level TEXT,
    unit_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- UNITS (Secondary Education Structure)
-- ============================================
CREATE TABLE IF NOT EXISTS public.units (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    secondary_level TEXT NOT NULL,
    unit_name TEXT NOT NULL,
    unit_number INTEGER,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(secondary_level, unit_name)
);

-- ============================================
-- CHATS
-- ============================================
CREATE TABLE IF NOT EXISTS public.chats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT,
    type TEXT NOT NULL DEFAULT 'group' CHECK (type IN ('direct', 'group', 'course')),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- MESSAGES
-- ============================================
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CHAT PARTICIPANTS
-- ============================================
CREATE TABLE IF NOT EXISTS public.chat_participants (
    chat_id UUID NOT NULL REFERENCES public.chats(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (chat_id, user_id)
);

-- ============================================
-- AI SUMMARIES
-- ============================================
CREATE TABLE IF NOT EXISTS public.ai_summaries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    chat_id UUID REFERENCES public.chats(id) ON DELETE CASCADE,
    summary_content TEXT,
    important_messages JSONB,
    last_message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ASSISTANT MESSAGES
-- ============================================
CREATE TABLE IF NOT EXISTS public.assistant_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    user_message TEXT NOT NULL,
    assistant_response TEXT NOT NULL,
    response_time_ms INTEGER,
    ai_model_used TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'success', 'warning', 'error', 'enrollment', 'appeal', 'review')),
    read BOOLEAN DEFAULT false,
    related_id UUID,
    related_type TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PASSWORD RESET TOKENS
-- ============================================
CREATE TABLE IF NOT EXISTS public.password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    token TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ANALYTICS
-- ============================================
CREATE TABLE IF NOT EXISTS public.analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action_type TEXT NOT NULL CHECK (action_type IN ('view', 'click', 'download', 'share', 'enroll', 'quiz_attempt')),
    content_type TEXT NOT NULL CHECK (content_type IN ('summary', 'quiz', 'course', 'video', 'file', 'news')),
    content_id UUID,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SYSTEM LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS public.system_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error', 'debug')),
    message TEXT NOT NULL,
    status_code INTEGER,
    request_id TEXT,
    endpoint TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- AUDIT LOGS
-- ============================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    operation_name TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    changed_data JSONB NOT NULL
);

-- ============================================
-- INDEXES
-- ============================================

-- Profiles indexes
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_profiles_academic_level ON public.profiles(academic_level);
CREATE INDEX IF NOT EXISTS idx_profiles_department ON public.profiles(department);

-- Admins indexes
CREATE INDEX IF NOT EXISTS idx_admins_user_id ON public.admins(user_id);
CREATE INDEX IF NOT EXISTS idx_admins_role ON public.admins(role);

-- Summaries indexes
CREATE INDEX IF NOT EXISTS idx_summaries_user_id ON public.summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_summaries_status ON public.summaries(status);
CREATE INDEX IF NOT EXISTS idx_summaries_subject ON public.summaries(subject);
CREATE INDEX IF NOT EXISTS idx_summaries_department ON public.summaries(department);
CREATE INDEX IF NOT EXISTS idx_summaries_year ON public.summaries(year);

-- Quizzes indexes
CREATE INDEX IF NOT EXISTS idx_quizzes_user_id ON public.quizzes(user_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_summary_id ON public.quizzes(summary_id);
CREATE INDEX IF NOT EXISTS idx_quizzes_status ON public.quizzes(status);
CREATE INDEX IF NOT EXISTS idx_quizzes_subject ON public.quizzes(subject);

-- Quiz questions indexes
CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz_id ON public.quiz_questions(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_questions_order ON public.quiz_questions(quiz_id, order_index);

-- Quiz attempts indexes
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON public.quiz_attempts(user_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON public.quiz_attempts(quiz_id);

-- Reviews indexes
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON public.reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_reviews_summary_id ON public.reviews(summary_id);
CREATE INDEX IF NOT EXISTS idx_reviews_quiz_id ON public.reviews(quiz_id);
CREATE INDEX IF NOT EXISTS idx_reviews_course_id ON public.reviews(course_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON public.reviews(rating);

-- News indexes
CREATE INDEX IF NOT EXISTS idx_news_type ON public.news(type);
CREATE INDEX IF NOT EXISTS idx_news_is_active ON public.news(is_active);
CREATE INDEX IF NOT EXISTS idx_news_created_by ON public.news(created_by);
CREATE INDEX IF NOT EXISTS idx_news_priority ON public.news(priority DESC, created_at DESC);

-- Appeals indexes
CREATE INDEX IF NOT EXISTS idx_appeals_status ON public.appeals(status);
CREATE INDEX IF NOT EXISTS idx_appeals_created_by ON public.appeals(created_by);
CREATE INDEX IF NOT EXISTS idx_appeals_content ON public.appeals(content_id, content_type);

-- Courses indexes
CREATE INDEX IF NOT EXISTS idx_courses_instructor_id ON public.courses(instructor_id);
CREATE INDEX IF NOT EXISTS idx_courses_is_published ON public.courses(is_published);
CREATE INDEX IF NOT EXISTS idx_courses_price ON public.courses(price);

-- Enrollments indexes
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id ON public.enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON public.enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON public.enrollments(status);

-- Course content indexes
CREATE INDEX IF NOT EXISTS idx_course_summaries_course_id ON public.course_summaries(course_id);
CREATE INDEX IF NOT EXISTS idx_course_summaries_secondary_level ON public.course_summaries(secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_summaries_unit_name ON public.course_summaries(unit_name);
CREATE INDEX IF NOT EXISTS idx_course_videos_course_id ON public.course_videos(course_id);
CREATE INDEX IF NOT EXISTS idx_course_videos_secondary_level ON public.course_videos(secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_videos_unit_name ON public.course_videos(unit_name);
CREATE INDEX IF NOT EXISTS idx_course_files_course_id ON public.course_files(course_id);
CREATE INDEX IF NOT EXISTS idx_course_files_secondary_level ON public.course_files(secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_files_unit_name ON public.course_files(unit_name);

-- Units indexes
CREATE INDEX IF NOT EXISTS idx_units_secondary_level ON public.units(secondary_level);
CREATE INDEX IF NOT EXISTS idx_units_unit_number ON public.units(unit_number);

-- Chat indexes
CREATE INDEX IF NOT EXISTS idx_chats_created_by ON public.chats(created_by);
CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON public.messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at);
CREATE INDEX IF NOT EXISTS idx_chat_participants_chat_id ON public.chat_participants(chat_id);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user_id ON public.chat_participants(user_id);

-- Notifications indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON public.notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- Analytics indexes
CREATE INDEX IF NOT EXISTS idx_analytics_user_id ON public.analytics(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_action_type ON public.analytics(action_type);
CREATE INDEX IF NOT EXISTS idx_analytics_content ON public.analytics(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON public.analytics(created_at);

-- System logs indexes
CREATE INDEX IF NOT EXISTS idx_system_logs_level ON public.system_logs(level);
CREATE INDEX IF NOT EXISTS idx_system_logs_created_at ON public.system_logs(created_at DESC);

-- Password reset tokens indexes
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON public.password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_email ON public.password_reset_tokens(email);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires ON public.password_reset_tokens(expires_at);

-- ============================================
-- VIEWS
-- ============================================

-- View: review_details with user info
CREATE OR REPLACE VIEW public.review_details AS
SELECT 
    r.id,
    r.content,
    r.rating,
    r.user_id,
    r.summary_id,
    r.quiz_id,
    r.course_id,
    r.created_at,
    r.updated_at,
    p.full_name,
    p.avatar_url,
    p.username
FROM public.reviews r
LEFT JOIN public.profiles p ON r.user_id = p.id;

-- View: summaries with average ratings
CREATE OR REPLACE VIEW public.summaries_with_ratings AS
SELECT 
    s.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.summaries s
LEFT JOIN public.reviews r ON s.id = r.summary_id
GROUP BY s.id;

-- View: quizzes with average ratings
CREATE OR REPLACE VIEW public.quizzes_with_ratings AS
SELECT 
    q.*,
    COALESCE(AVG(r.rating), 0) AS avg_rating,
    COUNT(r.id) AS reviews_count
FROM public.quizzes q
LEFT JOIN public.reviews r ON q.id = r.quiz_id
GROUP BY q.id;

-- View: content analytics
CREATE OR REPLACE VIEW public.content_analytics AS
SELECT 
    a.content_id,
    a.content_type,
    COUNT(*) FILTER (WHERE a.action_type = 'view') AS views_count,
    COUNT(*) FILTER (WHERE a.action_type = 'click') AS clicks_count,
    COUNT(DISTINCT a.user_id) FILTER (WHERE a.action_type = 'view') AS unique_views_count,
    MAX(a.created_at) AS last_updated
FROM public.analytics a
GROUP BY a.content_id, a.content_type;

-- ============================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can read all, update own
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles
    FOR SELECT USING (true);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Admins: Only admins can access
CREATE POLICY "Admins are viewable by authenticated users" ON public.admins
    FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Only super admins can manage admins" ON public.admins
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Subjects: Readable by all, writable by admins
CREATE POLICY "Subjects are viewable by everyone" ON public.subjects
    FOR SELECT USING (true);

CREATE POLICY "Only admins can manage subjects" ON public.subjects
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Summaries: Readable by all, writable by owner or admin
CREATE POLICY "Approved summaries are viewable by everyone" ON public.summaries
    FOR SELECT USING (status = 'approved' OR auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete summaries
CREATE POLICY "Only admins can create summaries" ON public.summaries
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update summaries" ON public.summaries
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete summaries" ON public.summaries
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quizzes: Readable by all (if published), writable by owner or admin
CREATE POLICY "Published quizzes are viewable by everyone" ON public.quizzes
    FOR SELECT USING (status = 'published' OR auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete quizzes
CREATE POLICY "Only admins can create quizzes" ON public.quizzes
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update quizzes" ON public.quizzes
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete quizzes" ON public.quizzes
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quiz questions: Follow quiz permissions
CREATE POLICY "Quiz questions viewable with quiz" ON public.quiz_questions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.quizzes q 
            WHERE q.id = quiz_questions.quiz_id 
            AND (q.status = 'published' OR q.user_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- Only admins can manage quiz questions
CREATE POLICY "Only admins can insert quiz questions" ON public.quiz_questions
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update quiz questions" ON public.quiz_questions
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete quiz questions" ON public.quiz_questions
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quiz attempts: Users see own, admins see all
CREATE POLICY "Users can view own quiz attempts" ON public.quiz_attempts
    FOR SELECT USING (auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

CREATE POLICY "Users can create own quiz attempts" ON public.quiz_attempts
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Reviews: Readable by all, writable by owner or admin
CREATE POLICY "Reviews are viewable by everyone" ON public.reviews
    FOR SELECT USING (true);

-- Only admins can create, update, or delete reviews
CREATE POLICY "Only admins can create reviews" ON public.reviews
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update reviews" ON public.reviews
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete reviews" ON public.reviews
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- News: Readable by all (if active), writable by admin
CREATE POLICY "Active news viewable by everyone" ON public.news
    FOR SELECT USING (is_active = true OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

CREATE POLICY "Only admins can manage news" ON public.news
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Appeals: Owner sees own, admins see all
CREATE POLICY "Users can view own appeals" ON public.appeals
    FOR SELECT USING (auth.uid() = created_by OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

CREATE POLICY "Authenticated users can create appeals" ON public.appeals
    FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update own pending appeals" ON public.appeals
    FOR UPDATE USING (auth.uid() = created_by AND status = 'pending');

CREATE POLICY "Admins can manage all appeals" ON public.appeals
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Courses: Published readable by all, writable by instructor or admin
CREATE POLICY "Published courses viewable by everyone" ON public.courses
    FOR SELECT USING (is_published = true OR auth.uid() = instructor_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete courses
CREATE POLICY "Only admins can create courses" ON public.courses
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update courses" ON public.courses
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete courses" ON public.courses
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Enrollments: Student sees own, instructor sees course enrollments
CREATE POLICY "Students can view own enrollments" ON public.enrollments
    FOR SELECT USING (auth.uid() = student_id OR 
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = enrollments.course_id AND c.instructor_id = auth.uid()
        ) OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

CREATE POLICY "Students can create enrollments" ON public.enrollments
    FOR INSERT WITH CHECK (auth.uid() = student_id);

CREATE POLICY "Instructors can update course enrollments" ON public.enrollments
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = enrollments.course_id AND c.instructor_id = auth.uid()
        ) OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Course content: Follow course permissions
CREATE POLICY "Course content viewable with course" ON public.course_summaries
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_summaries.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- Only admins can manage course content
CREATE POLICY "Only admins can manage course summaries" ON public.course_summaries
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Course videos viewable with course" ON public.course_videos
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_videos.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- Only admins can manage course videos
CREATE POLICY "Only admins can manage course videos" ON public.course_videos
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Course files viewable with course" ON public.course_files
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = course_files.course_id 
            AND (c.is_published = true OR c.instructor_id = auth.uid() OR 
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()))
        )
    );

-- Only admins can manage course files
CREATE POLICY "Only admins can manage course files" ON public.course_files
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
        )
    );

-- Units: Readable by all, writable by admins
CREATE POLICY "Units are viewable by everyone" ON public.units
    FOR SELECT USING (true);

CREATE POLICY "Only admins can manage units" ON public.units
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Chats: Participants can view
CREATE POLICY "Chat participants can view chats" ON public.chats
    FOR SELECT USING (
        auth.uid() = created_by OR 
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = id AND cp.user_id = auth.uid()
        )
    );

CREATE POLICY "Authenticated users can create chats" ON public.chats
    FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Messages: Chat participants can view
CREATE POLICY "Chat participants can view messages" ON public.messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = messages.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = sender_id
    );

CREATE POLICY "Chat participants can send messages" ON public.messages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = messages.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = sender_id
    );

CREATE POLICY "Users can update own messages" ON public.messages
    FOR UPDATE USING (auth.uid() = sender_id);

-- Chat participants: Participants can view
CREATE POLICY "Chat participants can view participants" ON public.chat_participants
    FOR SELECT USING (
        user_id = auth.uid() OR 
        EXISTS (
            SELECT 1 FROM public.chat_participants cp2 
            WHERE cp2.chat_id = chat_participants.chat_id AND cp2.user_id = auth.uid()
        )
    );

CREATE POLICY "Chat members can add participants" ON public.chat_participants
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = chat_participants.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = user_id
    );

-- AI summaries: Chat participants can view
CREATE POLICY "Chat participants can view AI summaries" ON public.ai_summaries
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = ai_summaries.chat_id AND cp.user_id = auth.uid()
        )
    );

-- Assistant messages: User sees own
CREATE POLICY "Users can view own assistant messages" ON public.assistant_messages
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create own assistant messages" ON public.assistant_messages
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Notifications: User sees own
CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can create notifications" ON public.notifications
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can update own notifications" ON public.notifications
    FOR UPDATE USING (auth.uid() = user_id);

-- Password reset tokens: System only
CREATE POLICY "System can manage password reset tokens" ON public.password_reset_tokens
    FOR ALL USING (false);

-- Analytics: Users see own, admins see all
CREATE POLICY "Users can view own analytics" ON public.analytics
    FOR SELECT USING (auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

CREATE POLICY "Authenticated users can create analytics" ON public.analytics
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- System logs: Admin only
CREATE POLICY "Only admins can view system logs" ON public.system_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only system can create logs" ON public.system_logs
    FOR INSERT WITH CHECK (false);

-- Audit logs: Admin only
CREATE POLICY "Only admins can view audit logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Units: Readable by all, writable by admins only
CREATE POLICY "Units are viewable by everyone" ON public.units
    FOR SELECT USING (true);

CREATE POLICY "Only admins can insert units" ON public.units
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can update units" ON public.units
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Only admins can delete units" ON public.units
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function: Update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_summaries_updated_at BEFORE UPDATE ON public.summaries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_quizzes_updated_at BEFORE UPDATE ON public.quizzes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_news_updated_at BEFORE UPDATE ON public.news
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_appeals_updated_at BEFORE UPDATE ON public.appeals
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON public.courses
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_enrollments_updated_at BEFORE UPDATE ON public.enrollments
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chats_updated_at BEFORE UPDATE ON public.chats
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON public.messages
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ai_summaries_updated_at BEFORE UPDATE ON public.ai_summaries
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_assistant_messages_updated_at BEFORE UPDATE ON public.assistant_messages
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_notifications_updated_at BEFORE UPDATE ON public.notifications
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_password_reset_tokens_updated_at BEFORE UPDATE ON public.password_reset_tokens
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function: Create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, username, full_name, avatar_url)
    VALUES (
        NEW.id,
        NEW.raw_user_meta_data->>'username',
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'avatar_url'
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger: Create profile after user signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- STORAGE BUCKETS (Run separately in Storage settings)
-- ============================================
/*
Create these buckets in Supabase Storage:

1. avatars - Public bucket for user profile pictures
2. payment-proofs - Private bucket for payment screenshots
3. course-files - Private bucket for course attachments
4. summary-pdfs - Public bucket for summary PDFs
5. news-images - Public bucket for news images

Bucket policies:
- avatars: Public read, authenticated write own folder
- payment-proofs: Private, authenticated read own, authenticated write own
- course-files: Private, enrolled students read, instructors write
- summary-pdfs: Public read, authenticated write
- news-images: Public read, admins write
*/

-- ============================================
-- SEED DATA (Optional)
-- ============================================

-- Insert default subjects
INSERT INTO public.subjects (name, show_on_home) VALUES
    ('Mathematics', true),
    ('Physics', true),
    ('Chemistry', true),
    ('Biology', true),
    ('English', true),
    ('Arabic', true),
    ('History', false),
    ('Geography', false)
ON CONFLICT DO NOTHING;

-- Insert units for 1st Secondary (using INSERT with WHERE NOT EXISTS to avoid conflicts)
INSERT INTO public.units (secondary_level, unit_name, unit_number, description)
SELECT * FROM (VALUES
    ('1st Secondary', 'Unit 1: Introduction to English', 1, 'Basic greetings, alphabet, and simple vocabulary'),
    ('1st Secondary', 'Unit 2: Daily Routines', 2, 'Present simple tense and daily activities'),
    ('1st Secondary', 'Unit 3: Family and Friends', 3, 'Family relationships and describing people'),
    ('1st Secondary', 'Unit 4: Hobbies and Interests', 4, 'Talking about free time activities'),
    ('1st Secondary', 'Unit 5: School Life', 5, 'School subjects and classroom language'),
    ('1st Secondary', 'Unit 6: Food and Health', 6, 'Food vocabulary and healthy eating habits')
) AS v(secondary_level, unit_name, unit_number, description)
WHERE NOT EXISTS (
    SELECT 1 FROM public.units u
    WHERE u.secondary_level = v.secondary_level AND u.unit_name = v.unit_name
);

-- Insert units for 2nd Secondary
INSERT INTO public.units (secondary_level, unit_name, unit_number, description)
SELECT * FROM (VALUES
    ('2nd Secondary', 'Unit 1: Travel and Transport', 1, 'Transportation vocabulary and travel experiences'),
    ('2nd Secondary', 'Unit 2: Technology and Communication', 2, 'Modern technology and digital communication'),
    ('2nd Secondary', 'Unit 3: Environment and Nature', 3, 'Environmental issues and natural world'),
    ('2nd Secondary', 'Unit 4: Culture and Traditions', 4, 'Cultural practices and traditional customs'),
    ('2nd Secondary', 'Unit 5: Work and Careers', 5, 'Job descriptions and career planning'),
    ('2nd Secondary', 'Unit 6: Media and Entertainment', 6, 'Movies, music, and media influence')
) AS v(secondary_level, unit_name, unit_number, description)
WHERE NOT EXISTS (
    SELECT 1 FROM public.units u
    WHERE u.secondary_level = v.secondary_level AND u.unit_name = v.unit_name
);

-- Insert units for 3rd Secondary
INSERT INTO public.units (secondary_level, unit_name, unit_number, description)
SELECT * FROM (VALUES
    ('3rd Secondary', 'Unit 1: Advanced Grammar Review', 1, 'Complex tenses and advanced grammar structures'),
    ('3rd Secondary', 'Unit 2: Literature Analysis', 2, 'Reading comprehension and literary criticism'),
    ('3rd Secondary', 'Unit 3: Academic Writing', 3, 'Essay writing and formal composition'),
    ('3rd Secondary', 'Unit 4: Debate and Discussion', 4, 'Argumentation and persuasive language'),
    ('3rd Secondary', 'Unit 5: Exam Preparation', 5, 'Test-taking strategies and practice questions'),
    ('3rd Secondary', 'Unit 6: Future Planning', 6, 'University preparation and future goals')
) AS v(secondary_level, unit_name, unit_number, description)
WHERE NOT EXISTS (
    SELECT 1 FROM public.units u
    WHERE u.secondary_level = v.secondary_level AND u.unit_name = v.unit_name
);
