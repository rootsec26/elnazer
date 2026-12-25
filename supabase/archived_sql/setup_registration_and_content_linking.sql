-- ====================================================================
-- MASAR-X: SIGNUP, WELCOME NOTIFICATION, AND ACADEMIC YEAR LINKING SETUP
-- Run this script in your Supabase SQL Editor.
-- ====================================================================

-- 1. Ensure public.profiles has the necessary columns
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS academic_level TEXT;

-- 2. Create index on academic_level for optimized lookups
CREATE INDEX IF NOT EXISTS idx_profiles_academic_level ON public.profiles(academic_level);

-- 3. Optimized trigger function for handle_new_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    v_full_name TEXT;
    v_academic_level TEXT;
BEGIN
    -- Extract full name from raw user metadata or default to email prefix
    v_full_name := COALESCE(
        NEW.raw_user_meta_data->>'full_name',
        NEW.raw_user_meta_data->>'name',
        NEW.raw_user_meta_data->>'display_name',
        split_part(NEW.email, '@', 1)
    );

    -- Extract academic level or year from metadata
    v_academic_level := COALESCE(
        NEW.raw_user_meta_data->>'academic_level',
        NEW.raw_user_meta_data->>'academic_year'
    );

    -- Insert or update the user's profile details
    INSERT INTO public.profiles (
        id, 
        email,
        username, 
        full_name, 
        display_name, 
        avatar_url, 
        academic_level,
        role
    )
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
        v_full_name,
        v_full_name,
        NEW.raw_user_meta_data->>'avatar_url',
        v_academic_level,
        COALESCE(NEW.raw_user_meta_data->>'role', 'student')
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        display_name = EXCLUDED.display_name,
        avatar_url = EXCLUDED.avatar_url,
        academic_level = COALESCE(profiles.academic_level, EXCLUDED.academic_level),
        role = COALESCE(profiles.role, EXCLUDED.role),
        updated_at = NOW();

    -- Create English Welcome Notification for the user
    IF NOT EXISTS (
        SELECT 1 FROM public.notifications 
        WHERE user_id = NEW.id AND title = 'Welcome!'
    ) THEN
        INSERT INTO public.notifications (user_id, title, message, type, read)
        VALUES (
            NEW.id,
            'Welcome!',
            'Welcome, ' || v_full_name || '!',
            'success',
            false
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Re-create the trigger on auth.users to ensure it executes handles_new_user()
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- ====================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES FOR ACADEMIC LEVEL LINKING
-- ====================================================================

-- --- UNITS ---
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Units are viewable by academic level" ON public.units;
DROP POLICY IF EXISTS "Units are viewable by everyone" ON public.units;
CREATE POLICY "Units are viewable by academic level" ON public.units
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
        OR secondary_level = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
    );

-- --- COURSE SUMMARIES ---
ALTER TABLE public.course_summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Course content viewable by academic level" ON public.course_summaries;
DROP POLICY IF EXISTS "Course content viewable with course" ON public.course_summaries;
CREATE POLICY "Course content viewable by academic level" ON public.course_summaries
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
        OR secondary_level = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
    );

-- --- COURSE VIDEOS ---
ALTER TABLE public.course_videos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Course videos viewable by academic level" ON public.course_videos;
DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
CREATE POLICY "Course videos viewable by academic level" ON public.course_videos
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
        OR secondary_level = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
    );

-- --- COURSE FILES ---
ALTER TABLE public.course_files ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Course files viewable by academic level" ON public.course_files;
DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
CREATE POLICY "Course files viewable by academic level" ON public.course_files
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
        OR secondary_level = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
    );

-- --- QUIZZES ---
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Published quizzes are viewable by academic level" ON public.quizzes;
DROP POLICY IF EXISTS "Published quizzes are viewable by everyone" ON public.quizzes;
CREATE POLICY "Published quizzes are viewable by academic level" ON public.quizzes
    FOR SELECT USING (
        status = 'published' AND (
            EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
            OR year = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
        )
    );

-- --- GENERAL SUMMARIES ---
ALTER TABLE public.summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Approved summaries are viewable by academic level" ON public.summaries;
DROP POLICY IF EXISTS "Approved summaries are viewable by everyone" ON public.summaries;
CREATE POLICY "Approved summaries are viewable by academic level" ON public.summaries
    FOR SELECT USING (
        status = 'approved' AND (
            EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid())
            OR year = (SELECT academic_level FROM public.profiles WHERE id = auth.uid())
        )
    );
