-- Two-Factor Authentication (2FA) Migration for Platform
-- 5-digit numeric code, verification every 15 days

-- ============================================================================
-- 1. 2FA SETTINGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_2fa_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    
    -- 2FA Configuration
    is_enabled BOOLEAN DEFAULT false,
    secret_key TEXT, -- Encrypted TOTP secret (or 5-digit hash for simple 2FA)
    
    -- Verification tracking
    last_verified_at TIMESTAMPTZ,
    verified_device_fingerprint TEXT, -- To avoid re-verification on same device
    
    -- 5-digit code settings
    temp_5digit_code TEXT, -- Temporary 5-digit code (hashed)
    temp_code_expires_at TIMESTAMPTZ,
    
    -- Backup codes (hashed)
    backup_codes JSONB DEFAULT '[]'::jsonb,
    
    -- Metadata
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    
    UNIQUE(user_id)
);

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_user_2fa_user_id ON user_2fa_settings(user_id);
CREATE INDEX IF NOT EXISTS idx_user_2fa_enabled ON user_2fa_settings(is_enabled) WHERE is_enabled = true;

-- ============================================================================
-- 2. 2FA VERIFICATION ATTEMPTS (Security)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_2fa_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_fingerprint TEXT,
    attempted_at TIMESTAMPTZ DEFAULT now(),
    was_successful BOOLEAN DEFAULT false,
    ip_address INET,
    
    -- Rate limiting
    attempt_count INTEGER DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_2fa_attempts_user ON user_2fa_attempts(user_id, attempted_at DESC);

-- ============================================================================
-- 3. 2FA VERIFICATION LOG
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_2fa_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL, -- 'enabled', 'disabled', 'verified', 'failed', 'backup_used'
    device_info TEXT,
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_2fa_log_user ON user_2fa_log(user_id, created_at DESC);

-- ============================================================================
-- 4. FUNCTIONS FOR 2FA
-- ============================================================================

-- Function to generate 5-digit code
CREATE OR REPLACE FUNCTION generate_5digit_code()
RETURNS TEXT AS $$
BEGIN
    RETURN LPAD(floor(random() * 100000)::text, 5, '0');
END;
$$ LANGUAGE plpgsql;

-- Function to hash code (simple hash for 5-digit codes)
CREATE OR REPLACE FUNCTION hash_5digit_code(code TEXT)
RETURNS TEXT AS $$
BEGIN
    -- Using simple hashing with salt (in production, use proper crypto)
    RETURN encode(digest(code || 'nazer_2fa_salt_2024', 'sha256'), 'hex');
END;
$$ LANGUAGE plpgsql;

-- Function to check if 2FA verification is needed (every 15 days)
CREATE OR REPLACE FUNCTION is_2fa_verification_needed(
    p_user_id UUID,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_settings RECORD;
    v_days_since_verified INTEGER;
BEGIN
    -- Get user 2FA settings
    SELECT * INTO v_settings
    FROM user_2fa_settings
    WHERE user_id = p_user_id;
    
    -- If 2FA not enabled, no verification needed
    IF v_settings IS NULL OR NOT v_settings.is_enabled THEN
        RETURN false;
    END IF;
    
    -- If same device and verified within 15 days, skip
    IF v_settings.verified_device_fingerprint = p_device_fingerprint 
       AND v_settings.last_verified_at > now() - INTERVAL '15 days' THEN
        RETURN false;
    END IF;
    
    -- Check if 15 days passed since last verification
    IF v_settings.last_verified_at IS NULL THEN
        RETURN true;
    END IF;
    
    v_days_since_verified := EXTRACT(DAY FROM (now() - v_settings.last_verified_at));
    
    RETURN v_days_since_verified >= 15;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to verify 5-digit code
CREATE OR REPLACE FUNCTION verify_5digit_code(
    p_user_id UUID,
    p_code TEXT,
    p_device_fingerprint TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_settings RECORD;
    v_hashed_code TEXT;
    v_max_attempts CONSTANT INTEGER := 5;
    v_recent_attempts INTEGER;
BEGIN
    -- Rate limiting check
    SELECT COUNT(*) INTO v_recent_attempts
    FROM user_2fa_attempts
    WHERE user_id = p_user_id 
    AND attempted_at > now() - INTERVAL '15 minutes'
    AND was_successful = false;
    
    IF v_recent_attempts >= v_max_attempts THEN
        RAISE EXCEPTION 'Too many failed attempts. Please try again in 15 minutes.';
    END IF;
    
    -- Get user 2FA settings
    SELECT * INTO v_settings
    FROM user_2fa_settings
    WHERE user_id = p_user_id;
    
    -- Check if 2FA enabled
    IF v_settings IS NULL OR NOT v_settings.is_enabled THEN
        RETURN false;
    END IF;
    
    -- Hash the provided code
    v_hashed_code := hash_5digit_code(p_code);
    
    -- Check against temporary code
    IF v_settings.temp_5digit_code = v_hashed_code 
       AND v_settings.temp_code_expires_at > now() THEN
        
        -- Update last verified
        UPDATE user_2fa_settings
        SET last_verified_at = now(),
            verified_device_fingerprint = p_device_fingerprint,
            temp_5digit_code = NULL,
            temp_code_expires_at = NULL,
            updated_at = now()
        WHERE user_id = p_user_id;
        
        -- Log successful verification
        INSERT INTO user_2fa_log (user_id, event_type, device_info)
        VALUES (p_user_id, 'verified', p_device_fingerprint);
        
        -- Log attempt
        INSERT INTO user_2fa_attempts (user_id, device_fingerprint, was_successful)
        VALUES (p_user_id, p_device_fingerprint, true);
        
        RETURN true;
    END IF;
    
    -- Check against backup codes
    IF v_settings.backup_codes @> to_jsonb(ARRAY[v_hashed_code]) THEN
        -- Remove used backup code
        UPDATE user_2fa_settings
        SET backup_codes = backup_codes - to_jsonb(v_hashed_code),
            last_verified_at = now(),
            verified_device_fingerprint = p_device_fingerprint,
            updated_at = now()
        WHERE user_id = p_user_id;
        
        -- Log backup code usage
        INSERT INTO user_2fa_log (user_id, event_type, device_info)
        VALUES (p_user_id, 'backup_used', p_device_fingerprint);
        
        RETURN true;
    END IF;
    
    -- Log failed attempt
    INSERT INTO user_2fa_attempts (user_id, device_fingerprint, was_successful)
    VALUES (p_user_id, p_device_fingerprint, false);
    
    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to enable 2FA
CREATE OR REPLACE FUNCTION enable_2fa(p_user_id UUID)
RETURNS TABLE(
    five_digit_code TEXT,
    backup_codes TEXT[]
) AS $$
DECLARE
    v_code TEXT;
    v_hashed_code TEXT;
    v_backup_codes TEXT[] := ARRAY[]::TEXT[];
    v_hashed_backup TEXT;
BEGIN
    -- Generate 5-digit code
    v_code := generate_5digit_code();
    v_hashed_code := hash_5digit_code(v_code);
    
    -- Generate 5 backup codes
    FOR i IN 1..5 LOOP
        v_hashed_backup := hash_5digit_code(generate_5digit_code());
        v_backup_codes := array_append(v_backup_codes, v_hashed_backup);
    END LOOP;
    
    -- Insert or update 2FA settings
    INSERT INTO user_2fa_settings (
        user_id, 
        is_enabled, 
        temp_5digit_code, 
        temp_code_expires_at,
        backup_codes,
        last_verified_at
    ) VALUES (
        p_user_id,
        true,
        v_hashed_code,
        now() + INTERVAL '24 hours', -- Code valid for 24 hours for initial setup
        to_jsonb(v_backup_codes),
        now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
        is_enabled = true,
        temp_5digit_code = EXCLUDED.temp_5digit_code,
        temp_code_expires_at = EXCLUDED.temp_code_expires_at,
        backup_codes = EXCLUDED.backup_codes,
        updated_at = now();
    
    -- Log event
    INSERT INTO user_2fa_log (user_id, event_type)
    VALUES (p_user_id, 'enabled');
    
    -- Return plain code for user (they must save it)
    RETURN QUERY SELECT v_code, v_backup_codes;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to disable 2FA
CREATE OR REPLACE FUNCTION disable_2fa(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
    UPDATE user_2fa_settings
    SET is_enabled = false,
        secret_key = NULL,
        temp_5digit_code = NULL,
        temp_code_expires_at = NULL,
        backup_codes = '[]'::jsonb,
        updated_at = now()
    WHERE user_id = p_user_id;
    
    -- Log event
    INSERT INTO user_2fa_log (user_id, event_type)
    VALUES (p_user_id, 'disabled');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate new 5-digit code (for periodic change)
CREATE OR REPLACE FUNCTION generate_new_2fa_code(p_user_id UUID)
RETURNS TEXT AS $$
DECLARE
    v_code TEXT;
    v_hashed_code TEXT;
BEGIN
    v_code := generate_5digit_code();
    v_hashed_code := hash_5digit_code(v_code);
    
    UPDATE user_2fa_settings
    SET temp_5digit_code = v_hashed_code,
        temp_code_expires_at = now() + INTERVAL '24 hours',
        updated_at = now()
    WHERE user_id = p_user_id AND is_enabled = true;
    
    RETURN v_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 5. RLS POLICIES
-- ============================================================================

ALTER TABLE user_2fa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_2fa_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_2fa_log ENABLE ROW LEVEL SECURITY;

-- Users can only see their own 2FA settings
CREATE POLICY user_own_2fa ON user_2fa_settings
    FOR ALL
    USING (user_id = auth.uid());

-- Users can only see their own attempts
CREATE POLICY user_own_attempts ON user_2fa_attempts
    FOR SELECT
    USING (user_id = auth.uid());

-- Users can only see their own logs
CREATE POLICY user_own_logs ON user_2fa_log
    FOR SELECT
    USING (user_id = auth.uid());

-- ============================================================================
-- 6. TRIGGER TO UPDATE updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION update_2fa_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_2fa_timestamp ON user_2fa_settings;
CREATE TRIGGER update_2fa_timestamp
    BEFORE UPDATE ON user_2fa_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_2fa_updated_at();

-- ============================================================================
-- NOTES
-- ============================================================================

/*
USAGE:

-- Enable 2FA for user
SELECT * FROM enable_2fa('user-uuid-here');

-- Check if verification needed
SELECT is_2fa_verification_needed('user-uuid-here', 'device-fingerprint');

-- Verify code
SELECT verify_5digit_code('user-uuid-here', '12345', 'device-fingerprint');

-- Disable 2FA
SELECT disable_2fa('user-uuid-here');

MONITORING:

-- Check 2FA enabled users
SELECT COUNT(*) FROM user_2fa_settings WHERE is_enabled = true;

-- Recent failed attempts
SELECT user_id, COUNT(*) 
FROM user_2fa_attempts 
WHERE was_successful = false 
AND attempted_at > now() - INTERVAL '1 hour'
GROUP BY user_id;

-- 2FA activity log
SELECT * FROM user_2fa_log 
WHERE user_id = 'user-uuid' 
ORDER BY created_at DESC 
LIMIT 10;
*/
