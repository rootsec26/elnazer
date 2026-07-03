-- Access Codes System Migration
-- For generating access codes for lectures, videos, quizzes, and files
-- Codes are linked to student emails, displayed as PDF for teachers

-- 1. Access Codes Table
CREATE TABLE IF NOT EXISTS access_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL, -- The actual access code (e.g., "LNZR-2026-ABC123")
    
    -- Content reference
    content_type TEXT NOT NULL CHECK (content_type IN ('lecture', 'video', 'quiz', 'file', 'summary')),
    content_id TEXT NOT NULL, -- ID of the lecture/video/quiz/file
    
    -- Course/Unit reference for context
    course_id TEXT,
    unit_id TEXT,
    level_id TEXT,
    
    -- Student linkage (email-based)
    student_email TEXT NOT NULL,
    student_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    student_name TEXT, -- Cached name for PDF display
    
    -- Usage settings
    max_uses INTEGER DEFAULT 1, -- How many times student can access
    current_uses INTEGER DEFAULT 0,
    
    -- Status
    is_active BOOLEAN DEFAULT true,
    expires_at TIMESTAMPTZ,
    
    -- Generation metadata
    generated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL, -- Teacher who generated
    generated_at TIMESTAMPTZ DEFAULT now(),
    batch_id TEXT, -- Group codes generated together
    
    -- Usage tracking
    first_used_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    use_history JSONB DEFAULT '[]'::jsonb, -- [{used_at, ip_address, user_agent}]
    
    -- Notes
    notes TEXT,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Content Access Settings Table
-- Stores which content requires access codes
CREATE TABLE IF NOT EXISTS content_access_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    content_type TEXT NOT NULL CHECK (content_type IN ('lecture', 'video', 'quiz', 'file', 'summary')),
    content_id TEXT NOT NULL,
    
    -- Access control
    requires_code BOOLEAN DEFAULT false,
    code_required_for TEXT DEFAULT 'all' CHECK (code_required_for IN ('all', 'students', 'guests')), -- Who needs code
    
    -- Default settings for new codes
    default_max_uses INTEGER DEFAULT 1,
    default_expiry_days INTEGER DEFAULT 30,
    
    -- Content identification for display
    content_title TEXT,
    course_name TEXT,
    unit_name TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    -- Unique constraint
    UNIQUE(content_type, content_id)
);

-- 3. Access Code Verification Logs
CREATE TABLE IF NOT EXISTS access_code_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_id UUID REFERENCES access_codes(id) ON DELETE CASCADE,
    code TEXT NOT NULL,
    
    -- Verification details
    was_successful BOOLEAN NOT NULL,
    failure_reason TEXT, -- 'invalid', 'expired', 'max_uses_reached', 'inactive'
    
    -- User attempting access
    attempted_by_email TEXT,
    attempted_by_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Request details
    ip_address TEXT,
    user_agent TEXT,
    content_type TEXT,
    content_id TEXT,
    
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_access_codes_code ON access_codes(code);
CREATE INDEX IF NOT EXISTS idx_access_codes_content ON access_codes(content_type, content_id);
CREATE INDEX IF NOT EXISTS idx_access_codes_student_email ON access_codes(student_email);
CREATE INDEX IF NOT EXISTS idx_access_codes_batch ON access_codes(batch_id);
CREATE INDEX IF NOT EXISTS idx_access_codes_generated_by ON access_codes(generated_by);
CREATE INDEX IF NOT EXISTS idx_access_codes_active ON access_codes(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_content_settings ON content_access_settings(content_type, content_id);

CREATE INDEX IF NOT EXISTS idx_verifications_code ON access_code_verifications(code_id);
CREATE INDEX IF NOT EXISTS idx_verifications_attempted ON access_code_verifications(attempted_by_email);

-- Enable RLS
ALTER TABLE access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_access_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_code_verifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Access Codes Policies
CREATE POLICY "Teachers can manage codes for their content"
    ON access_codes
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    );

CREATE POLICY "Students can view their own codes"
    ON access_codes
    FOR SELECT
    TO authenticated
    USING (
        student_id = auth.uid()
        OR student_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    );

-- Content Access Settings Policies
CREATE POLICY "Teachers can manage access settings"
    ON content_access_settings
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM admins
            WHERE user_id = auth.uid()
            AND role IN ('admin', 'super_admin', 'doctor')
        )
    );

CREATE POLICY "Everyone can view access settings"
    ON content_access_settings
    FOR SELECT
    TO authenticated
    USING (true);

-- Verification Logs Policies
CREATE POLICY "Teachers can view verification logs for their content"
    ON access_code_verifications
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM access_codes ac
            JOIN admins a ON a.user_id = auth.uid()
            WHERE ac.id = access_code_verifications.code_id
            AND a.role IN ('admin', 'super_admin', 'doctor')
        )
    );

CREATE POLICY "System can insert verification logs"
    ON access_code_verifications
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Functions

-- Function to generate unique access code
CREATE OR REPLACE FUNCTION generate_access_code(p_prefix TEXT DEFAULT 'LNZR')
RETURNS TEXT AS $$
DECLARE
    v_code TEXT;
    v_year TEXT;
    v_random TEXT;
    v_exists BOOLEAN;
BEGIN
    v_year := EXTRACT(YEAR FROM CURRENT_DATE)::TEXT;
    
    LOOP
        -- Generate random part (6 alphanumeric characters)
        v_random := substr(md5(random()::TEXT), 1, 6);
        v_code := p_prefix || '-' || v_year || '-' || upper(v_random);
        
        -- Check if code exists
        SELECT EXISTS(
            SELECT 1 FROM access_codes WHERE code = v_code
        ) INTO v_exists;
        
        EXIT WHEN NOT v_exists;
    END LOOP;
    
    RETURN v_code;
END;
$$ LANGUAGE plpgsql;

-- Function to verify access code
CREATE OR REPLACE FUNCTION verify_access_code(
    p_code TEXT,
    p_content_type TEXT,
    p_content_id TEXT,
    p_user_email TEXT DEFAULT NULL
)
RETURNS TABLE (
    is_valid BOOLEAN,
    can_access BOOLEAN,
    reason TEXT,
    remaining_uses INTEGER,
    code_id UUID,
    student_name TEXT
) AS $$
DECLARE
    v_code_record access_codes%ROWTYPE;
    v_user_email TEXT;
BEGIN
    -- Get user email if not provided
    v_user_email := COALESCE(p_user_email, (
        SELECT email FROM auth.users WHERE id = auth.uid()
    ));
    
    -- Find the code
    SELECT * INTO v_code_record
    FROM access_codes
    WHERE code = p_code
    AND content_type = p_content_type
    AND content_id = p_content_id
    LIMIT 1;
    
    -- Code not found
    IF v_code_record IS NULL THEN
        -- Log failed attempt
        INSERT INTO access_code_verifications (code, was_successful, failure_reason, attempted_by_email)
        VALUES (p_code, false, 'invalid', v_user_email);
        
        RETURN QUERY SELECT false, false, 'الكود غير صالح أو غير موجود', 0, NULL::UUID, NULL::TEXT;
        RETURN;
    END IF;
    
    v_code_record := v_code_record;
    
    -- Check if code is active
    IF NOT v_code_record.is_active THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'inactive', v_user_email);
        
        RETURN QUERY SELECT false, false, 'الكود غير مفعل', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;
    
    -- Check if expired
    IF v_code_record.expires_at IS NOT NULL AND v_code_record.expires_at < now() THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'expired', v_user_email);
        
        RETURN QUERY SELECT false, false, 'انتهت صلاحية الكود', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;
    
    -- Check if max uses reached
    IF v_code_record.current_uses >= v_code_record.max_uses THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'max_uses_reached', v_user_email);
        
        RETURN QUERY SELECT false, false, 'تم استنفاد عدد مرات الاستخدام', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;
    
    -- Check if email matches (if code is linked to specific student)
    IF v_code_record.student_email IS NOT NULL AND v_code_record.student_email != v_user_email THEN
        INSERT INTO access_code_verifications (code_id, code, was_successful, failure_reason, attempted_by_email)
        VALUES (v_code_record.id, p_code, false, 'email_mismatch', v_user_email);
        
        RETURN QUERY SELECT false, false, 'هذا الكود مخصص لطالب آخر', 0, v_code_record.id, v_code_record.student_name;
        RETURN;
    END IF;
    
    -- Success! Update usage
    UPDATE access_codes
    SET 
        current_uses = current_uses + 1,
        last_used_at = now(),
        first_used_at = COALESCE(first_used_at, now()),
        use_history = use_history || jsonb_build_object(
            'used_at', now(),
            'ip_address', inet_client_addr()::TEXT,
            'user_agent', current_setting('request.headers', true)::jsonb->>'user-agent'
        )
    WHERE id = v_code_record.id;
    
    -- Log successful verification
    INSERT INTO access_code_verifications (
        code_id, code, was_successful, attempted_by_email, attempted_by_id,
        content_type, content_id
    )
    VALUES (
        v_code_record.id, p_code, true, v_user_email, auth.uid(),
        p_content_type, p_content_id
    );
    
    RETURN QUERY SELECT 
        true, 
        true, 
        'الكود صالح',
        v_code_record.max_uses - v_code_record.current_uses - 1,
        v_code_record.id,
        v_code_record.student_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate multiple codes for a batch of students
CREATE OR REPLACE FUNCTION generate_access_codes_batch(
    p_content_type TEXT,
    p_content_id TEXT,
    p_course_id TEXT,
    p_unit_id TEXT,
    p_student_emails TEXT[], -- Array of student emails
    p_max_uses INTEGER DEFAULT 1,
    p_expiry_days INTEGER DEFAULT 30,
    p_notes TEXT DEFAULT NULL
)
RETURNS TABLE (
    code_id UUID,
    code TEXT,
    student_email TEXT,
    student_name TEXT
) AS $$
DECLARE
    v_batch_id TEXT;
    v_student_email TEXT;
    v_generated_code TEXT;
    v_code_id UUID;
    v_student_name TEXT;
    v_student_id UUID;
BEGIN
    -- Generate unique batch ID
    v_batch_id := 'batch-' || gen_random_uuid()::TEXT;
    
    FOREACH v_student_email IN ARRAY p_student_emails
    LOOP
        -- Get student info
        SELECT id, 
               COALESCE(raw_user_meta_data->>'full_name', 
                        raw_user_meta_data->>'display_name', 
                        split_part(email, '@', 1)) as name
        INTO v_student_id, v_student_name
        FROM auth.users
        WHERE email = v_student_email
        LIMIT 1;
        
        -- Generate unique code
        v_generated_code := generate_access_code();
        
        -- Insert code
        INSERT INTO access_codes (
            code,
            content_type,
            content_id,
            course_id,
            unit_id,
            student_email,
            student_id,
            student_name,
            max_uses,
            generated_by,
            batch_id,
            expires_at,
            notes
        )
        VALUES (
            v_generated_code,
            p_content_type,
            p_content_id,
            p_course_id,
            p_unit_id,
            v_student_email,
            v_student_id,
            v_student_name,
            p_max_uses,
            auth.uid(),
            v_batch_id,
            CASE WHEN p_expiry_days > 0 THEN now() + (p_expiry_days || ' days')::INTERVAL ELSE NULL END,
            p_notes
        )
        RETURNING id INTO v_code_id;
        
        RETURN QUERY SELECT v_code_id, v_generated_code, v_student_email, v_student_name;
    END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to revoke/regenerate codes when content ID changes
CREATE OR REPLACE FUNCTION regenerate_codes_on_content_change(
    p_content_type TEXT,
    p_old_content_id TEXT,
    p_new_content_id TEXT
)
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER := 0;
    v_code_record RECORD;
    v_new_code TEXT;
BEGIN
    -- Deactivate old codes
    UPDATE access_codes
    SET is_active = false,
        notes = COALESCE(notes || '; ', '') || 'Content ID changed from ' || p_old_content_id || ' to ' || p_new_content_id
    WHERE content_type = p_content_type
    AND content_id = p_old_content_id
    AND is_active = true;
    
    GET DIAGNOSTICS v_count = ROW_COUNT;
    
    RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION update_access_codes_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_access_codes_timestamp
    BEFORE UPDATE ON access_codes
    FOR EACH ROW
    EXECUTE FUNCTION update_access_codes_updated_at();

CREATE TRIGGER update_content_settings_timestamp
    BEFORE UPDATE ON content_access_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_access_codes_updated_at();

-- Grant permissions
GRANT ALL ON access_codes TO authenticated;
GRANT ALL ON content_access_settings TO authenticated;
GRANT ALL ON access_code_verifications TO authenticated;
GRANT EXECUTE ON FUNCTION generate_access_code TO authenticated;
GRANT EXECUTE ON FUNCTION verify_access_code TO authenticated;
GRANT EXECUTE ON FUNCTION generate_access_codes_batch TO authenticated;
GRANT EXECUTE ON FUNCTION regenerate_codes_on_content_change TO authenticated;
