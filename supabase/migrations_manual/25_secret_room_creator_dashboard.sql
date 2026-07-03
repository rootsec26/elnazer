-- 25_secret_room_creator_dashboard.sql
-- Run this script in the Supabase SQL Editor

-- 1. DROP EXISTING TABLES IF EXISTS FOR CLEAN SETUP
DROP TABLE IF EXISTS public.secret_videos CASCADE;
DROP TABLE IF EXISTS public.secret_quizzes CASCADE;
DROP TABLE IF EXISTS public.secret_documents CASCADE;
DROP TABLE IF EXISTS public.secret_flashcards CASCADE;
DROP TABLE IF EXISTS public.secret_tips CASCADE;

-- 2. CREATE TABLES

-- A. Video Lectures Table
CREATE TABLE public.secret_videos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT,
    video_url TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    duration_mins INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- B. Interactive Quizzes Table
CREATE TABLE public.secret_quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT,
    option_d TEXT,
    correct_answer TEXT NOT NULL CHECK (correct_answer IN ('A', 'B', 'C', 'D')),
    points_rewarded INTEGER DEFAULT 10,
    academic_year TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- C. Exam & PDF Summaries Table
CREATE TABLE public.secret_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    subtitle TEXT,
    pdf_url TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- D. Flashcards Table
CREATE TABLE public.secret_flashcards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    word TEXT NOT NULL,
    definition TEXT NOT NULL,
    example_sentence TEXT,
    academic_year TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- E. Tips & Homework Table (Overhauled)
CREATE TABLE public.secret_tips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    priority_level TEXT DEFAULT 'Normal' CHECK (priority_level IN ('Normal', 'High')),
    academic_year TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- 3. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.secret_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secret_tips ENABLE ROW LEVEL SECURITY;

-- 4. RLS SELECT POLICIES (Everyone can read)
CREATE POLICY "Everyone can read secret_videos" ON public.secret_videos FOR SELECT USING (true);
CREATE POLICY "Everyone can read secret_quizzes" ON public.secret_quizzes FOR SELECT USING (true);
CREATE POLICY "Everyone can read secret_documents" ON public.secret_documents FOR SELECT USING (true);
CREATE POLICY "Everyone can read secret_flashcards" ON public.secret_flashcards FOR SELECT USING (true);
CREATE POLICY "Everyone can read secret_tips" ON public.secret_tips FOR SELECT USING (true);

-- 5. RLS WRITE POLICIES (Admins can manage)
CREATE POLICY "Admins can manage secret_videos" ON public.secret_videos FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

CREATE POLICY "Admins can manage secret_quizzes" ON public.secret_quizzes FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

CREATE POLICY "Admins can manage secret_documents" ON public.secret_documents FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

CREATE POLICY "Admins can manage secret_flashcards" ON public.secret_flashcards FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

CREATE POLICY "Admins can manage secret_tips" ON public.secret_tips FOR ALL TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

-- 6. GRANT PRIVILEGES
GRANT ALL ON public.secret_videos TO authenticated;
GRANT ALL ON public.secret_quizzes TO authenticated;
GRANT ALL ON public.secret_documents TO authenticated;
GRANT ALL ON public.secret_flashcards TO authenticated;
GRANT ALL ON public.secret_tips TO authenticated;
