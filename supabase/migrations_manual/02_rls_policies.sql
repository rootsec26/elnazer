-- ============================================
-- PART 2: RLS POLICIES
-- Run this after Part 1 in Supabase SQL Editor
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

-- ============================================
-- POLICIES
-- ============================================

-- Profiles: Users can read all, update own
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Admins: Only admins can access
DROP POLICY IF EXISTS "Admins are viewable by authenticated users" ON public.admins;
CREATE POLICY "Admins are viewable by authenticated users" ON public.admins
    FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Only super admins can manage admins" ON public.admins;
CREATE POLICY "Only super admins can manage admins" ON public.admins
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Subjects: Readable by all, writable by admins
DROP POLICY IF EXISTS "Subjects are viewable by everyone" ON public.subjects;
CREATE POLICY "Subjects are viewable by everyone" ON public.subjects
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Only admins can manage subjects" ON public.subjects;
CREATE POLICY "Only admins can manage subjects" ON public.subjects
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Summaries: Readable by all, writable by owner or admin
DROP POLICY IF EXISTS "Approved summaries are viewable by everyone" ON public.summaries;
CREATE POLICY "Approved summaries are viewable by everyone" ON public.summaries
    FOR SELECT USING (status = 'approved' OR auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete summaries
DROP POLICY IF EXISTS "Only admins can create summaries" ON public.summaries;
CREATE POLICY "Only admins can create summaries" ON public.summaries
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update summaries" ON public.summaries;
CREATE POLICY "Only admins can update summaries" ON public.summaries
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete summaries" ON public.summaries;
CREATE POLICY "Only admins can delete summaries" ON public.summaries
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quizzes: Readable by all (if published), writable by owner or admin
DROP POLICY IF EXISTS "Published quizzes are viewable by everyone" ON public.quizzes;
CREATE POLICY "Published quizzes are viewable by everyone" ON public.quizzes
    FOR SELECT USING (status = 'published' OR auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete quizzes
DROP POLICY IF EXISTS "Only admins can create quizzes" ON public.quizzes;
CREATE POLICY "Only admins can create quizzes" ON public.quizzes
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update quizzes" ON public.quizzes;
CREATE POLICY "Only admins can update quizzes" ON public.quizzes
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete quizzes" ON public.quizzes;
CREATE POLICY "Only admins can delete quizzes" ON public.quizzes
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quiz questions: Follow quiz permissions
DROP POLICY IF EXISTS "Quiz questions viewable with quiz" ON public.quiz_questions;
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
DROP POLICY IF EXISTS "Only admins can insert quiz questions" ON public.quiz_questions;
CREATE POLICY "Only admins can insert quiz questions" ON public.quiz_questions
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update quiz questions" ON public.quiz_questions;
CREATE POLICY "Only admins can update quiz questions" ON public.quiz_questions
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete quiz questions" ON public.quiz_questions;
CREATE POLICY "Only admins can delete quiz questions" ON public.quiz_questions
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Quiz attempts: Users see own, admins see all
DROP POLICY IF EXISTS "Users can view own quiz attempts" ON public.quiz_attempts;
CREATE POLICY "Users can view own quiz attempts" ON public.quiz_attempts
    FOR SELECT USING (auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users can create own quiz attempts" ON public.quiz_attempts;
CREATE POLICY "Users can create own quiz attempts" ON public.quiz_attempts
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Reviews: Readable by all, writable by owner or admin
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;
CREATE POLICY "Reviews are viewable by everyone" ON public.reviews
    FOR SELECT USING (true);

-- Only admins can create, update, or delete reviews
DROP POLICY IF EXISTS "Only admins can create reviews" ON public.reviews;
CREATE POLICY "Only admins can create reviews" ON public.reviews
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update reviews" ON public.reviews;
CREATE POLICY "Only admins can update reviews" ON public.reviews
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete reviews" ON public.reviews;
CREATE POLICY "Only admins can delete reviews" ON public.reviews
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- News: Readable by all (if active), writable by admin
DROP POLICY IF EXISTS "Active news viewable by everyone" ON public.news;
CREATE POLICY "Active news viewable by everyone" ON public.news
    FOR SELECT USING (is_active = true OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Only admins can manage news" ON public.news;
CREATE POLICY "Only admins can manage news" ON public.news
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role IN ('admin', 'super_admin'))
    );

-- Appeals: Owner sees own, admins see all
DROP POLICY IF EXISTS "Users can view own appeals" ON public.appeals;
CREATE POLICY "Users can view own appeals" ON public.appeals
    FOR SELECT USING (auth.uid() = created_by OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can create appeals" ON public.appeals;
CREATE POLICY "Authenticated users can create appeals" ON public.appeals
    FOR INSERT WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can update own pending appeals" ON public.appeals;
CREATE POLICY "Users can update own pending appeals" ON public.appeals
    FOR UPDATE USING (auth.uid() = created_by AND status = 'pending');

DROP POLICY IF EXISTS "Admins can manage all appeals" ON public.appeals;
CREATE POLICY "Admins can manage all appeals" ON public.appeals
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Courses: Published readable by all, writable by instructor or admin
DROP POLICY IF EXISTS "Published courses viewable by everyone" ON public.courses;
CREATE POLICY "Published courses viewable by everyone" ON public.courses
    FOR SELECT USING (is_published = true OR auth.uid() = instructor_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

-- Only admins can create, update, or delete courses
DROP POLICY IF EXISTS "Only admins can create courses" ON public.courses;
CREATE POLICY "Only admins can create courses" ON public.courses
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update courses" ON public.courses;
CREATE POLICY "Only admins can update courses" ON public.courses
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete courses" ON public.courses;
CREATE POLICY "Only admins can delete courses" ON public.courses
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Enrollments: Student sees own, instructor sees course enrollments
DROP POLICY IF EXISTS "Students can view own enrollments" ON public.enrollments;
CREATE POLICY "Students can view own enrollments" ON public.enrollments
    FOR SELECT USING (auth.uid() = student_id OR 
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = enrollments.course_id AND c.instructor_id = auth.uid()
        ) OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Students can create enrollments" ON public.enrollments;
CREATE POLICY "Students can create enrollments" ON public.enrollments
    FOR INSERT WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Instructors can update course enrollments" ON public.enrollments;
CREATE POLICY "Instructors can update course enrollments" ON public.enrollments
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.courses c 
            WHERE c.id = enrollments.course_id AND c.instructor_id = auth.uid()
        ) OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Course content: Follow course permissions
DROP POLICY IF EXISTS "Course content viewable with course" ON public.course_summaries;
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
DROP POLICY IF EXISTS "Only admins can manage course summaries" ON public.course_summaries;
CREATE POLICY "Only admins can manage course summaries" ON public.course_summaries
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Course videos viewable with course" ON public.course_videos;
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
DROP POLICY IF EXISTS "Only admins can manage course videos" ON public.course_videos;
CREATE POLICY "Only admins can manage course videos" ON public.course_videos
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Course files viewable with course" ON public.course_files;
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
DROP POLICY IF EXISTS "Only admins can manage course files" ON public.course_files;
CREATE POLICY "Only admins can manage course files" ON public.course_files
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Chats: Participants can view
DROP POLICY IF EXISTS "Chat participants can view chats" ON public.chats;
CREATE POLICY "Chat participants can view chats" ON public.chats
    FOR SELECT USING (
        auth.uid() = created_by OR 
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = id AND cp.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Authenticated users can create chats" ON public.chats;
CREATE POLICY "Authenticated users can create chats" ON public.chats
    FOR INSERT WITH CHECK (auth.uid() = created_by);

-- Messages: Chat participants can view
DROP POLICY IF EXISTS "Chat participants can view messages" ON public.messages;
CREATE POLICY "Chat participants can view messages" ON public.messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = messages.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = sender_id
    );

DROP POLICY IF EXISTS "Chat participants can send messages" ON public.messages;
CREATE POLICY "Chat participants can send messages" ON public.messages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = messages.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = sender_id
    );

DROP POLICY IF EXISTS "Users can update own messages" ON public.messages;
CREATE POLICY "Users can update own messages" ON public.messages
    FOR UPDATE USING (auth.uid() = sender_id);

-- Chat participants: Participants can view
DROP POLICY IF EXISTS "Chat participants can view participants" ON public.chat_participants;
CREATE POLICY "Chat participants can view participants" ON public.chat_participants
    FOR SELECT USING (
        user_id = auth.uid() OR 
        EXISTS (
            SELECT 1 FROM public.chat_participants cp2 
            WHERE cp2.chat_id = chat_participants.chat_id AND cp2.user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Chat members can add participants" ON public.chat_participants;
CREATE POLICY "Chat members can add participants" ON public.chat_participants
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = chat_participants.chat_id AND cp.user_id = auth.uid()
        ) OR auth.uid() = user_id
    );

-- AI summaries: Chat participants can view
DROP POLICY IF EXISTS "Chat participants can view AI summaries" ON public.ai_summaries;
CREATE POLICY "Chat participants can view AI summaries" ON public.ai_summaries
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.chat_participants cp 
            WHERE cp.chat_id = ai_summaries.chat_id AND cp.user_id = auth.uid()
        )
    );

-- Assistant messages: User sees own
DROP POLICY IF EXISTS "Users can view own assistant messages" ON public.assistant_messages;
CREATE POLICY "Users can view own assistant messages" ON public.assistant_messages
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own assistant messages" ON public.assistant_messages;
CREATE POLICY "Users can create own assistant messages" ON public.assistant_messages
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Notifications: User sees own
DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
CREATE POLICY "Users can view own notifications" ON public.notifications
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can create notifications" ON public.notifications;
CREATE POLICY "Only admins can create notifications" ON public.notifications
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
CREATE POLICY "Users can update own notifications" ON public.notifications
    FOR UPDATE USING (auth.uid() = user_id);

-- Password reset tokens: System only
DROP POLICY IF EXISTS "System can manage password reset tokens" ON public.password_reset_tokens;
CREATE POLICY "System can manage password reset tokens" ON public.password_reset_tokens
    FOR ALL USING (false);

-- Analytics: Users see own, admins see all
DROP POLICY IF EXISTS "Users can view own analytics" ON public.analytics;
CREATE POLICY "Users can view own analytics" ON public.analytics
    FOR SELECT USING (auth.uid() = user_id OR 
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid()));

DROP POLICY IF EXISTS "Authenticated users can create analytics" ON public.analytics;
CREATE POLICY "Authenticated users can create analytics" ON public.analytics
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- System logs: Admin only
DROP POLICY IF EXISTS "Only admins can view system logs" ON public.system_logs;
CREATE POLICY "Only admins can view system logs" ON public.system_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only system can create logs" ON public.system_logs;
CREATE POLICY "Only system can create logs" ON public.system_logs
    FOR INSERT WITH CHECK (false);

-- Audit logs: Admin only
DROP POLICY IF EXISTS "Only admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Only admins can view audit logs" ON public.audit_logs
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- ============================================
-- UNITS (Secondary Education Structure)
-- ============================================

-- Enable RLS on units table
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;

-- Units: Readable by all, writable by admins only
DROP POLICY IF EXISTS "Units are viewable by everyone" ON public.units;
CREATE POLICY "Units are viewable by everyone" ON public.units
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Only admins can insert units" ON public.units;
CREATE POLICY "Only admins can insert units" ON public.units
    FOR INSERT WITH CHECK (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can update units" ON public.units;
CREATE POLICY "Only admins can update units" ON public.units
    FOR UPDATE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Only admins can delete units" ON public.units;
CREATE POLICY "Only admins can delete units" ON public.units
    FOR DELETE USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );
