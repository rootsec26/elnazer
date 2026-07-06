-- Performance indexes for slow queries
-- courses: title lookups and sorting
CREATE INDEX IF NOT EXISTS idx_courses_title ON public.courses (title);

-- quizzes: title and subject lookups
CREATE INDEX IF NOT EXISTS idx_quizzes_title ON public.quizzes (title);
CREATE INDEX IF NOT EXISTS idx_quizzes_subject ON public.quizzes (subject);

-- secret_room_codes: academic year and creation date lookups
CREATE INDEX IF NOT EXISTS idx_secret_room_codes_academic_year ON public.secret_room_codes (academic_year);
CREATE INDEX IF NOT EXISTS idx_secret_room_codes_created_at ON public.secret_room_codes (created_at);
CREATE INDEX IF NOT EXISTS idx_secret_room_codes_year_created ON public.secret_room_codes (academic_year, created_at);
