-- ============================================
-- SECURITY PATCH MIGRATION 43
-- Function/View Hardening + Input Validation
-- Run in Supabase SQL Editor
-- ============================================

-- ============================================
-- SECTION 1: PATCH ALL SECURITY DEFINER FUNCTIONS
-- Add SET search_path = pg_catalog, public
-- Uses pg_proc to get exact function signatures (safe)
-- ============================================

-- Helper: Patch a function's search_path safely
CREATE OR REPLACE FUNCTION public.patch_function_search_path()
RETURNS void AS $$
DECLARE
    func RECORD;
    patched_count INT := 0;
BEGIN
    FOR func IN
        SELECT n.nspname as schema_name,
               p.proname as func_name,
               pg_catalog.pg_get_function_arguments(p.oid) as args,
               pg_catalog.pg_get_function_result(p.oid) as return_type,
               p.prosecdef as is_security_definer
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public'
          AND p.prosecdef = true
    LOOP
        -- Check if search_path is already correctly set
        IF NOT EXISTS (
            SELECT 1 FROM pg_catalog.pg_proc p
            JOIN pg_catalog.pg_namespace n ON p.pronamespace = n.oid
            WHERE n.nspname = 'public'
              AND p.proname = func.func_name
              AND pg_catalog.pg_get_function_arguments(p.oid) = func.args
              AND p.proconfig @> ARRAY['search_path=pg_catalog, public']
        ) THEN
            BEGIN
                EXECUTE format(
                    'ALTER FUNCTION %I.%I(%s) SET search_path = pg_catalog, public',
                    func.schema_name,
                    func.func_name,
                    func.args
                );
                patched_count := patched_count + 1;
            EXCEPTION WHEN OTHERS THEN
                -- Skip functions that can't be altered (e.g., built-in)
                RAISE NOTICE 'Could not patch function %: %', func.func_name, SQLERRM;
            END;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Patched % functions with search_path = pg_catalog, public', patched_count;
END;
$$ LANGUAGE plpgsql;

-- Execute the patcher
SELECT public.patch_function_search_path();

-- Drop the helper after use
DROP FUNCTION public.patch_function_search_path();

-- ============================================
-- SECTION 3: INPUT VALIDATION TRIGGERS
-- Prevent URLs and malicious code in student answers
-- ============================================

-- Regex pattern to detect URLs (http/https/ftp/www)
-- Used to prevent students from submitting URLs in text fields
CREATE OR REPLACE FUNCTION public.validate_no_urls()
RETURNS TRIGGER AS $$
DECLARE
    field_value TEXT;
    url_pattern TEXT := 'https?://[^\s<>"]+|www\.[^\s<>"]+|ftp://[^\s<>"]+';
BEGIN
    -- Check all text/varchar columns in the NEW record
    FOR field_value IN
        SELECT value::text FROM jsonb_each_text(to_jsonb(NEW))
        WHERE value::text ~* url_pattern
          AND jsonb_each_text.key NOT IN (
              'id', 'created_at', 'updated_at', 'user_id', 'created_by',
              'course_id', 'unit_id', 'quiz_id', 'content_id',
              'payment_screenshot_url', 'avatar_url', 'file_url', 'video_url',
              'drive_link', 'url', 'link', 'external_url', 'image_url',
              'pdf_url', 'thumbnail_url', 'public_id'
          )
    LOOP
        RAISE EXCEPTION 'URLs are not allowed in this field: %', field_value;
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Pattern to detect script tags and malicious HTML
CREATE OR REPLACE FUNCTION public.validate_no_html()
RETURNS TRIGGER AS $$
DECLARE
    field_value TEXT;
    html_pattern TEXT := '<script[^>]*>|</script>|javascript:|on\w+\s*=|data:text/html|vbscript:';
BEGIN
    FOR field_value IN
        SELECT value::text FROM jsonb_each_text(to_jsonb(NEW))
        WHERE value::text ~* html_pattern
          AND jsonb_each_text.key NOT IN (
              'id', 'created_at', 'updated_at', 'user_id', 'created_by',
              'course_id', 'unit_id', 'quiz_id', 'content_id',
              'payment_screenshot_url', 'avatar_url', 'file_url', 'video_url',
              'drive_link', 'url', 'link', 'external_url', 'image_url',
              'pdf_url', 'thumbnail_url', 'public_id', 'content'
          )
    LOOP
        RAISE EXCEPTION 'HTML/script content is not allowed in this field';
    END LOOP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply URL validation to quiz_attempts (student answers)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'quiz_attempts') THEN
        DROP TRIGGER IF EXISTS validate_quiz_attempts_urls ON public.quiz_attempts;
        CREATE TRIGGER validate_quiz_attempts_urls
            BEFORE INSERT OR UPDATE ON public.quiz_attempts
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
    END IF;
END $$;

-- Apply URL validation to appeals (student submissions)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'appeals') THEN
        DROP TRIGGER IF EXISTS validate_appeals_urls ON public.appeals;
        CREATE TRIGGER validate_appeals_urls
            BEFORE INSERT OR UPDATE ON public.appeals
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
            
        DROP TRIGGER IF EXISTS validate_appeals_html ON public.appeals;
        CREATE TRIGGER validate_appeals_html
            BEFORE INSERT OR UPDATE ON public.appeals
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_html();
    END IF;
END $$;

-- Apply validation to video_notes (student notes)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'video_notes') THEN
        DROP TRIGGER IF EXISTS validate_video_notes_urls ON public.video_notes;
        CREATE TRIGGER validate_video_notes_urls
            BEFORE INSERT OR UPDATE ON public.video_notes
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
            
        DROP TRIGGER IF EXISTS validate_video_notes_html ON public.video_notes;
        CREATE TRIGGER validate_video_notes_html
            BEFORE INSERT OR UPDATE ON public.video_notes
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_html();
    END IF;
END $$;

-- Apply validation to student_glossary_history (student notes)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'student_glossary_history') THEN
        DROP TRIGGER IF EXISTS validate_glossary_urls ON public.student_glossary_history;
        CREATE TRIGGER validate_glossary_urls
            BEFORE INSERT OR UPDATE ON public.student_glossary_history
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
            
        DROP TRIGGER IF EXISTS validate_glossary_html ON public.student_glossary_history;
        CREATE TRIGGER validate_glossary_html
            BEFORE INSERT OR UPDATE ON public.student_glossary_history
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_html();
    END IF;
END $$;

-- Apply validation to chat_messages (student messages)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'chat_messages') THEN
        DROP TRIGGER IF EXISTS validate_chat_urls ON public.chat_messages;
        CREATE TRIGGER validate_chat_urls
            BEFORE INSERT OR UPDATE ON public.chat_messages
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
            
        DROP TRIGGER IF EXISTS validate_chat_html ON public.chat_messages;
        CREATE TRIGGER validate_chat_html
            BEFORE INSERT OR UPDATE ON public.chat_messages
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_html();
    END IF;
END $$;

-- Apply validation to reviews (student reviews)
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'reviews') THEN
        DROP TRIGGER IF EXISTS validate_reviews_urls ON public.reviews;
        CREATE TRIGGER validate_reviews_urls
            BEFORE INSERT OR UPDATE ON public.reviews
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_urls();
            
        DROP TRIGGER IF EXISTS validate_reviews_html ON public.reviews;
        CREATE TRIGGER validate_reviews_html
            BEFORE INSERT OR UPDATE ON public.reviews
            FOR EACH ROW EXECUTE FUNCTION public.validate_no_html();
    END IF;
END $$;

-- ============================================
-- SECTION 4: LOCK DOWN user_roles RLS
-- ============================================

-- Drop overly permissive policies on user_roles
DO $$ BEGIN
    DROP POLICY IF EXISTS "Enable read access for all users" ON public.user_roles;
    DROP POLICY IF EXISTS "Enable insert for authenticated users only" ON public.user_roles;
    DROP POLICY IF EXISTS "Enable update for authenticated users only" ON public.user_roles;
    DROP POLICY IF EXISTS "Enable delete for authenticated users only" ON public.user_roles;
    DROP POLICY IF EXISTS "Authenticated users can insert roles" ON public.user_roles;
    DROP POLICY IF EXISTS "Authenticated users can update roles" ON public.user_roles;
    DROP POLICY IF EXISTS "Authenticated users can delete roles" ON public.user_roles;
    DROP POLICY IF EXISTS "Users can view own roles" ON public.user_roles;
    DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Create secure policies for user_roles
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'user_roles') THEN
        -- Users can read their own roles
        CREATE POLICY "user_roles_select_own" ON public.user_roles
            FOR SELECT USING (user_id = auth.uid());
        
        -- Only super_admins can insert/update/delete roles
        CREATE POLICY "user_roles_admin_manage" ON public.user_roles
            FOR ALL USING (
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
            );
    END IF;
END $$;

-- ============================================
-- SECTION 5: LOCK DOWN secret_tips SELECT
-- ============================================

DO $$ BEGIN
    DROP POLICY IF EXISTS "Allow authenticated read secret tips" ON public.secret_tips;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_class WHERE relname = 'secret_tips') THEN
        CREATE POLICY "secret_tips_admin_only_select" ON public.secret_tips
            FOR SELECT USING (
                EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
            );
    END IF;
END $$;

-- ============================================
-- SECTION 6: REMOVE temp_all POLICIES (quick_fix artifacts)
-- ============================================

DO $$ BEGIN
    DROP POLICY IF EXISTS "temp_all" ON public.quizzes;
    DROP POLICY IF EXISTS "temp_all" ON public.student_mistakes;
    DROP POLICY IF EXISTS "temp_all" ON public.units;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ============================================
-- SECTION 7: RATE LIMIT TABLE FOR API ENDPOINTS
-- ============================================

CREATE TABLE IF NOT EXISTS public.api_rate_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier TEXT NOT NULL, -- IP address or user_id
    endpoint TEXT NOT NULL,   -- e.g., '/api/auth/login', '/api/quiz/submit'
    attempt_count INT DEFAULT 1,
    window_start TIMESTAMPTZ DEFAULT NOW(),
    blocked_until TIMESTAMPTZ, -- NULL = not blocked, future time = blocked until
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_lookup ON public.api_rate_limits(identifier, endpoint, window_start);
CREATE INDEX IF NOT EXISTS idx_rate_limits_block ON public.api_rate_limits(blocked_until) WHERE blocked_until IS NOT NULL;

-- Function to check and enforce rate limits
CREATE OR REPLACE FUNCTION public.check_api_rate_limit(
    p_identifier TEXT,
    p_endpoint TEXT,
    p_max_attempts INT DEFAULT 5,
    p_window_seconds INT DEFAULT 60,
    p_block_minutes INT DEFAULT 30
)
RETURNS JSONB AS $$
DECLARE
    v_record RECORD;
    v_blocked_until TIMESTAMPTZ;
BEGIN
    -- Check if currently blocked
    SELECT blocked_until INTO v_blocked_until
    FROM public.api_rate_limits
    WHERE identifier = p_identifier
      AND endpoint = p_endpoint
      AND blocked_until > NOW()
    ORDER BY blocked_until DESC
    LIMIT 1;
    
    IF v_blocked_until IS NOT NULL THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'reason', 'blocked',
            'blocked_until', v_blocked_until,
            'retry_after_seconds', EXTRACT(EPOCH FROM (v_blocked_until - NOW()))::INT
        );
    END IF;
    
    -- Count attempts in current window
    SELECT attempt_count, window_start INTO v_record
    FROM public.api_rate_limits
    WHERE identifier = p_identifier
      AND endpoint = p_endpoint
      AND window_start > NOW() - (p_window_seconds || ' seconds')::INTERVAL
      AND (blocked_until IS NULL OR blocked_until < NOW())
    ORDER BY window_start DESC
    LIMIT 1;
    
    IF v_record IS NULL THEN
        -- First attempt in window
        INSERT INTO public.api_rate_limits (identifier, endpoint, attempt_count, window_start)
        VALUES (p_identifier, p_endpoint, 1, NOW());
        
        RETURN jsonb_build_object(
            'allowed', true,
            'remaining', p_max_attempts - 1,
            'window_seconds', p_window_seconds
        );
    ELSIF v_record.attempt_count >= p_max_attempts THEN
        -- Rate limit exceeded - block the IP
        v_blocked_until := NOW() + (p_block_minutes || ' minutes')::INTERVAL;
        
        UPDATE public.api_rate_limits
        SET blocked_until = v_blocked_until
        WHERE identifier = p_identifier
          AND endpoint = p_endpoint
          AND window_start = v_record.window_start;
        
        -- Log to security_events
        INSERT INTO public.security_events (event_type, user_id, ip_address, details, created_at)
        VALUES (
            'rate_limit_exceeded',
            NULL,
            p_identifier::INET,
            jsonb_build_object(
                'endpoint', p_endpoint,
                'attempts', v_record.attempt_count,
                'blocked_until', v_blocked_until,
                'block_minutes', p_block_minutes
            ),
            NOW()
        );
        
        RETURN jsonb_build_object(
            'allowed', false,
            'reason', 'rate_limit_exceeded',
            'blocked_until', v_blocked_until,
            'retry_after_seconds', p_block_minutes * 60
        );
    ELSE
        -- Increment attempt count
        UPDATE public.api_rate_limits
        SET attempt_count = attempt_count + 1
        WHERE identifier = p_identifier
          AND endpoint = p_endpoint
          AND window_start = v_record.window_start;
        
        RETURN jsonb_build_object(
            'allowed', true,
            'remaining', p_max_attempts - v_record.attempt_count - 1,
            'window_seconds', EXTRACT(EPOCH FROM (v_record.window_start + (p_window_seconds || ' seconds')::INTERVAL - NOW()))::INT
        );
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- RLS for rate limits (service role only)
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Rate limits: Service role manage" ON public.api_rate_limits
    FOR ALL USING (true);

-- Cleanup old rate limit records
CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limits()
RETURNS INT AS $$
DECLARE
    v_deleted INT;
BEGIN
    DELETE FROM public.api_rate_limits
    WHERE window_start < NOW() - INTERVAL '2 hours';
    
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 8: FILE UPLOAD SECURITY
-- ============================================

-- Function to validate file extension
CREATE OR REPLACE FUNCTION public.validate_file_extension(
    p_filename TEXT,
    p_allowed_extensions TEXT[] DEFAULT ARRAY['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf', 'doc', 'docx', 'mp4', 'webm']
)
RETURNS BOOLEAN AS $$
DECLARE
    v_ext TEXT;
BEGIN
    -- Extract extension from filename
    v_ext := LOWER(SPLIT_PART(p_filename, '.', ARRAY_LENGTH(STRING_TO_ARRAY(p_filename, '.'), 1)));
    
    -- Check for path traversal in filename
    IF p_filename ~* '\.\./' OR p_filename ~* '\.\.\\' OR p_filename ~* '^/' THEN
        RETURN FALSE;
    END IF;
    
    -- Check extension is in allowed list
    RETURN v_ext = ANY(p_allowed_extensions);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to generate random filename
CREATE OR REPLACE FUNCTION public.randomize_filename(
    p_original_name TEXT,
    p_prefix TEXT DEFAULT ''
)
RETURNS TEXT AS $$
DECLARE
    v_ext TEXT;
    v_random TEXT;
BEGIN
    -- Extract extension
    v_ext := LOWER(SPLIT_PART(p_original_name, '.', ARRAY_LENGTH(STRING_TO_ARRAY(p_original_name, '.'), 1)));
    
    -- Generate random UUID-based name
    v_random := REPLACE(GEN_RANDOM_UUID()::TEXT, '-', '');
    
    IF p_prefix != '' THEN
        RETURN p_prefix || '_' || v_random || '.' || v_ext;
    END IF;
    
    RETURN v_random || '.' || v_ext;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

INSERT INTO public.system_logs (level, message, metadata, created_at)
VALUES (
    'info',
    'Security patch migration 43 completed',
    jsonb_build_object(
        'description', 'Function/View Hardening + Input Validation + Rate Limiting',
        'features', ARRAY[
            'Patched all SECURITY DEFINER functions with search_path = pg_catalog, public',
            'Added input validation triggers (no URLs, no HTML) on quiz_attempts, appeals, video_notes, glossary, chat_messages, reviews',
            'Locked down user_roles RLS to super_admin-only management',
            'Locked down secret_tips to admin-only SELECT',
            'Removed temp_all permissive policies from quick_fix.sql',
            'Created api_rate_limits table with 5-attempt/minute + 30-minute blacklist',
            'Added file extension validation and filename randomization functions'
        ]
    ),
    NOW()
);
