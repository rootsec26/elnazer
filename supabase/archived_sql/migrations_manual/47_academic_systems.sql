-- ============================================================================
-- 47_academic_systems.sql
-- Add system column to all content tables and profiles for multi-system support
-- Non-breaking: DEFAULT 'general' ensures zero data breakage
-- ============================================================================

-- --------------------------------------------------------------------------
-- 1) إضافة عمود system (إلزامي بقيمة افتراضية 'general') على جداول المحتوى
-- --------------------------------------------------------------------------

ALTER TABLE public.units            ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_videos    ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_summaries ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.course_files     ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.unit_videos      ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.unit_files       ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.quizzes          ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.summaries        ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';
ALTER TABLE public.courses          ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';

-- --------------------------------------------------------------------------
-- 2) إضافة عمود academic_system على profiles
-- --------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS academic_system TEXT NOT NULL DEFAULT 'general';

-- --------------------------------------------------------------------------
-- 3) توسيع جدول grades لدعم الأنظمة الأربعة
-- --------------------------------------------------------------------------
-- adding system column to grades table
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS system TEXT NOT NULL DEFAULT 'general';

-- صفوف grades الحالية (1st/2nd/3rd Secondary) النظام 'general' مضاف تلقائياً
-- rows الجديدة للأنظمة الأخرى:
INSERT INTO public.grades (name, slug, system, order_index) VALUES
  ('Azhari 1st Secondary', 'azhari-1st-secondary', 'azhari', 1),
  ('Azhari 2nd Secondary', 'azhari-2nd-secondary', 'azhari', 2),
  ('Azhari 3rd Secondary', 'azhari-3rd-secondary', 'azhari', 3),
  ('Baccalaureate 2nd Secondary', 'baccalaureate-2nd-secondary', 'baccalaureate', 2)
ON CONFLICT (name) DO NOTHING;

-- --------------------------------------------------------------------------
-- 4) قيود سلامة (Check constraints) لضمان القيم المسموحة فقط
-- --------------------------------------------------------------------------

-- profiles.academic_system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_academic_system') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT chk_profiles_academic_system
      CHECK (academic_system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- units.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_units_system') THEN
    ALTER TABLE public.units ADD CONSTRAINT chk_units_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- course_videos.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_course_videos_system') THEN
    ALTER TABLE public.course_videos ADD CONSTRAINT chk_course_videos_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- course_summaries.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_course_summaries_system') THEN
    ALTER TABLE public.course_summaries ADD CONSTRAINT chk_course_summaries_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- quizzes.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_quizzes_system') THEN
    ALTER TABLE public.quizzes ADD CONSTRAINT chk_quizzes_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- summaries.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_summaries_system') THEN
    ALTER TABLE public.summaries ADD CONSTRAINT chk_summaries_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- courses.system
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_courses_system') THEN
    ALTER TABLE public.courses ADD CONSTRAINT chk_courses_system CHECK (system IN ('general','azhari','baccalaureate','preparatory'));
  END IF;
END$$;

-- --------------------------------------------------------------------------
-- 5) فهارس للأداء على (system, secondary_level / year)
-- --------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_units_system_level ON public.units(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_videos_system_level ON public.course_videos(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_course_summaries_system_year ON public.course_summaries(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_quizzes_system_level ON public.quizzes(system, secondary_level);
CREATE INDEX IF NOT EXISTS idx_summaries_system_year ON public.summaries(system, year);
CREATE INDEX IF NOT EXISTS idx_courses_system ON public.courses(system);

-- --------------------------------------------------------------------------
-- 6) ملاحظة: القيم الحالية (system='general') لا تتأثر
--    - جميع الصفوف القديمة ستحصل على system='general' افتراضياً
--    - الاستعلامات القديمة بدون فلتر system ستعمل كما كانت
-- --------------------------------------------------------------------------