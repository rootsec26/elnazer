-- ============================================
-- Smart Search support indexes (Al-Nazir)
-- Safe & additive only: no DROP / DELETE / ALTER of data.
-- Enables fast ILIKE substring matching used by the
-- SmartSearch component across lessons, subjects,
-- teachers and topics.
-- ============================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- units: unit_name / description / secondary_level
CREATE INDEX IF NOT EXISTS idx_units_unit_name_trgm
  ON public.units USING gin (unit_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_units_description_trgm
  ON public.units USING gin (description gin_trgm_ops);

-- content_items: title / description / url (file names)
CREATE INDEX IF NOT EXISTS idx_content_items_title_trgm
  ON public.content_items USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_content_items_description_trgm
  ON public.content_items USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_content_items_url_trgm
  ON public.content_items USING gin (url gin_trgm_ops);

-- summaries: title / subject / contributor_name
CREATE INDEX IF NOT EXISTS idx_summaries_title_trgm
  ON public.summaries USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_summaries_subject_trgm
  ON public.summaries USING gin (subject gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_summaries_contributor_trgm
  ON public.summaries USING gin (contributor_name gin_trgm_ops);

-- quizzes: title / description / subject
CREATE INDEX IF NOT EXISTS idx_quizzes_title_trgm
  ON public.quizzes USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_quizzes_description_trgm
  ON public.quizzes USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_quizzes_subject_trgm
  ON public.quizzes USING gin (subject gin_trgm_ops);

-- courses: title / description
CREATE INDEX IF NOT EXISTS idx_courses_title_trgm
  ON public.courses USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_courses_description_trgm
  ON public.courses USING gin (description gin_trgm_ops);

-- course_videos / course_files / course_summaries: lesson content
-- (keyed by secondary_level + unit_name, rendered by UnitContentPage)
CREATE INDEX IF NOT EXISTS idx_course_videos_title_trgm
  ON public.course_videos USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_videos_unit_trgm
  ON public.course_videos USING gin (unit_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_files_title_trgm
  ON public.course_files USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_files_unit_trgm
  ON public.course_files USING gin (unit_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_files_url_trgm
  ON public.course_files USING gin (file_url gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_summaries_title_trgm
  ON public.course_summaries USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_course_summaries_unit_trgm
  ON public.course_summaries USING gin (unit_name gin_trgm_ops);
