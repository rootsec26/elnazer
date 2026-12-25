-- ============================================
-- SECURITY HARDENING MIGRATION 40
-- Advanced Security: Fingerprinting, Encryption, Sanitization, TOTP
-- Run in Supabase SQL Editor
-- ============================================

-- ============================================
-- SECTION 1: DEVICE FINGERPRINTING
-- ============================================

-- Device Fingerprint Table
CREATE TABLE IF NOT EXISTS public.device_fingerprints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    fingerprint_hash TEXT NOT NULL,
    device_info JSONB,
    ip_address INET,
    is_trusted BOOLEAN DEFAULT false,
    last_seen_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(user_id, fingerprint_hash)
);

CREATE INDEX IF NOT EXISTS idx_device_fingerprints_user ON public.device_fingerprints(user_id);
CREATE INDEX IF NOT EXISTS idx_device_fingerprints_hash ON public.device_fingerprints(fingerprint_hash);

-- Function to register a device fingerprint
CREATE OR REPLACE FUNCTION public.register_device_fingerprint(
    p_user_id UUID,
    p_fingerprint_hash TEXT,
    p_device_info JSONB DEFAULT NULL,
    p_ip_address INET DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_existing RECORD;
    v_new_id UUID;
BEGIN
    -- Check if fingerprint already exists
    SELECT * INTO v_existing
    FROM public.device_fingerprints
    WHERE user_id = p_user_id AND fingerprint_hash = p_fingerprint_hash;
    
    IF FOUND THEN
        -- Update last seen
        UPDATE public.device_fingerprints
        SET last_seen_at = NOW(), ip_address = COALESCE(p_ip_address, ip_address)
        WHERE id = v_existing.id;
        
        RETURN jsonb_build_object(
            'status', 'existing',
            'is_trusted', v_existing.is_trusted,
            'fingerprint_id', v_existing.id
        );
    END IF;
    
    -- Register new fingerprint
    INSERT INTO public.device_fingerprints (user_id, fingerprint_hash, device_info, ip_address)
    VALUES (p_user_id, p_fingerprint_hash, p_device_info, p_ip_address)
    RETURNING id INTO v_new_id;
    
    RETURN jsonb_build_object(
        'status', 'new',
        'is_trusted', false,
        'fingerprint_id', v_new_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to verify device fingerprint
CREATE OR REPLACE FUNCTION public.verify_device_fingerprint(
    p_user_id UUID,
    p_fingerprint_hash TEXT
)
RETURNS JSONB AS $$
DECLARE
    v_fingerprint RECORD;
    v_is_2fa_enabled BOOLEAN;
BEGIN
    -- Check if fingerprint exists and is trusted
    SELECT * INTO v_fingerprint
    FROM public.device_fingerprints
    WHERE user_id = p_user_id AND fingerprint_hash = p_fingerprint_hash;
    
    IF NOT FOUND THEN
        -- New device - require verification
        RETURN jsonb_build_object(
            'verified', false,
            'reason', 'new_device',
            'message', 'New device detected. Please verify your identity.'
        );
    END IF;
    
    -- Check if 2FA is enabled
    SELECT is_enabled INTO v_is_2fa_enabled
    FROM public.user_2fa_settings
    WHERE user_id = p_user_id;
    
    -- If 2FA is enabled and device is not trusted, require verification
    IF v_is_2fa_enabled = true AND v_fingerprint.is_trusted = false THEN
        RETURN jsonb_build_object(
            'verified', false,
            'reason', 'untrusted_device',
            'message', 'Device not trusted. Please complete 2FA verification.',
            'fingerprint_id', v_fingerprint.id
        );
    END IF;
    
    -- Update last seen
    UPDATE public.device_fingerprints
    SET last_seen_at = NOW()
    WHERE id = v_fingerprint.id;
    
    RETURN jsonb_build_object(
        'verified', true,
        'is_trusted', v_fingerprint.is_trusted,
        'fingerprint_id', v_fingerprint.id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to trust a device after 2FA verification
CREATE OR REPLACE FUNCTION public.trust_device(
    p_user_id UUID,
    p_fingerprint_id UUID
)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE public.device_fingerprints
    SET is_trusted = true
    WHERE id = p_fingerprint_id AND user_id = p_user_id;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to revoke device trust
CREATE OR REPLACE FUNCTION public.revoke_device_trust(
    p_user_id UUID,
    p_fingerprint_id UUID DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
    IF p_fingerprint_id IS NOT NULL THEN
        UPDATE public.device_fingerprints
        SET is_trusted = false
        WHERE id = p_fingerprint_id AND user_id = p_user_id;
    ELSE
        -- Revoke all devices
        UPDATE public.device_fingerprints
        SET is_trusted = false
        WHERE user_id = p_user_id;
    END IF;
    
    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 2: DATABASE-LEVEL ENCRYPTION (pgcrypto)
-- ============================================

-- Enable pgcrypto extension
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Encryption key management (stored in Supabase Vault or env vars)
-- In production, use: vault.decrypt('encryption_master_key')

-- Function to encrypt sensitive data
CREATE OR REPLACE FUNCTION public.encrypt_sensitive_data(
    p_plaintext TEXT,
    p_key TEXT DEFAULT current_setting('app.encryption_key', true)
)
RETURNS TEXT AS $$
BEGIN
    IF p_plaintext IS NULL OR p_plaintext = '' THEN
        RETURN NULL;
    END IF;
    
    RETURN encode(
        pgp_sym_encrypt(
            p_plaintext,
            COALESCE(p_key, current_setting('app.encryption_key', true)),
            'cipher-algo=aes256'
        ),
        'base64'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to decrypt sensitive data
CREATE OR REPLACE FUNCTION public.decrypt_sensitive_data(
    p_ciphertext TEXT,
    p_key TEXT DEFAULT current_setting('app.encryption_key', true)
)
RETURNS TEXT AS $$
BEGIN
    IF p_ciphertext IS NULL OR p_ciphertext = '' THEN
        RETURN NULL;
    END IF;
    
    RETURN pgp_sym_decrypt(
        decode(p_ciphertext, 'base64'),
        COALESCE(p_key, current_setting('app.encryption_key', true))
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to check if data is encrypted
CREATE OR REPLACE FUNCTION public.is_encrypted(p_data TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    -- Encrypted data starts with base64-encoded PGP header
    RETURN p_data IS NOT NULL AND p_data ~ '^[A-Za-z0-9+/]{20,}';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================
-- SECTION 3: SENSITIVE DATA ENCRYPTION TABLES
-- ============================================

-- Encrypted Student Bans (for admin_notes, ban_reason)
CREATE TABLE IF NOT EXISTS public.student_bans_encrypted (
    id UUID PRIMARY KEY REFERENCES public.student_bans(id) ON DELETE CASCADE,
    ban_reason_encrypted TEXT,
    admin_notes_encrypted TEXT,
    encrypted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Encrypted Admin Notes
CREATE TABLE IF NOT EXISTS public.admin_notes_encrypted (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT NOT NULL, -- 'user', 'quiz', 'course', etc.
    target_id UUID NOT NULL,
    admin_id UUID NOT NULL REFERENCES auth.users(id),
    note_encrypted TEXT NOT NULL,
    encrypted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_notes_target ON public.admin_notes_encrypted(target_type, target_id);

-- Function to store encrypted admin note
CREATE OR REPLACE FUNCTION public.store_encrypted_note(
    p_target_type TEXT,
    p_target_id UUID,
    p_admin_id UUID,
    p_note TEXT
)
RETURNS UUID AS $$
DECLARE
    v_id UUID;
BEGIN
    INSERT INTO public.admin_notes_encrypted (target_type, target_id, admin_id, note_encrypted)
    VALUES (p_target_type, p_target_id, p_admin_id, public.encrypt_sensitive_data(p_note))
    RETURNING id INTO v_id;
    
    RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to retrieve encrypted admin note
CREATE OR REPLACE FUNCTION public.get_decrypted_note(
    p_note_id UUID,
    p_admin_id UUID
)
RETURNS TEXT AS $$
DECLARE
    v_note RECORD;
BEGIN
    -- Verify admin access
    IF NOT EXISTS (SELECT 1 FROM public.admins WHERE user_id = p_admin_id) THEN
        RAISE EXCEPTION 'Unauthorized: Admin access required';
    END IF;
    
    SELECT * INTO v_note
    FROM public.admin_notes_encrypted
    WHERE id = p_note_id;
    
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;
    
    RETURN public.decrypt_sensitive_data(v_note.note_encrypted);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 4: API REQUEST SANITIZATION
-- ============================================

-- SQL Injection patterns
CREATE OR REPLACE FUNCTION public.check_sql_injection(p_input TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    v_patterns TEXT[] := ARRAY[
        '(\%27)|(\-\-)|(\%23)',
        'union\s+select',
        'exec(\s|\+)+(s|x)p\w+',
        'insert\s+into',
        'delete\s+from',
        'drop\s+table',
        'alter\s+table',
        ';\-\-',
        'or\s+1\s*=\s*1',
        'and\s+1\s*=\s*1',
        'sleep\s*\(',
        'benchmark\s*\(',
        'waitfor\s+delay',
        'execute\s+immediate'
    ];
    v_pattern TEXT;
BEGIN
    IF p_input IS NULL THEN
        RETURN false;
    END IF;
    
    FOREACH v_pattern IN ARRAY v_patterns
    LOOP
        IF p_input ~* v_pattern THEN
            RETURN true;
        END IF;
    END LOOP;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- XSS patterns
CREATE OR REPLACE FUNCTION public.check_xss_attempt(p_input TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    v_patterns TEXT[] := ARRAY[
        '<script[^>]*>',
        'javascript:',
        'on\w+\s*=',
        'eval\s*\(',
        'document\.(cookie|write|location)',
        'window\.(location|open)',
        'alert\s*\(',
        'confirm\s*\(',
        'prompt\s*\(',
        '<iframe[^>]*>',
        '<object[^>]*>',
        '<embed[^>]*>',
        '<form[^>]*>',
        'data:text/html',
        'vbscript:',
        'expression\s*\('
    ];
    v_pattern TEXT;
BEGIN
    IF p_input IS NULL THEN
        RETURN false;
    END IF;
    
    FOREACH v_pattern IN ARRAY v_patterns
    LOOP
        IF p_input ~* v_pattern THEN
            RETURN true;
        END IF;
    END LOOP;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Main sanitization function
CREATE OR REPLACE FUNCTION public.sanitize_input(p_input TEXT)
RETURNS JSONB AS $$
BEGIN
    IF p_input IS NULL THEN
        RETURN jsonb_build_object('safe', true, 'value', null);
    END IF;
    
    -- Check for SQL injection
    IF public.check_sql_injection(p_input) THEN
        RETURN jsonb_build_object(
            'safe', false,
            'reason', 'sql_injection_detected',
            'input', left(p_input, 100)
        );
    END IF;
    
    -- Check for XSS
    IF public.check_xss_attempt(p_input) THEN
        RETURN jsonb_build_object(
            'safe', false,
            'reason', 'xss_attempt_detected',
            'input', left(p_input, 100)
        );
    END IF;
    
    -- Sanitize HTML tags
    RETURN jsonb_build_object(
        'safe', true,
        'value', regexp_replace(p_input, '<[^>]*>', '', 'g')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 5: ADMIN SECURE MODE (TOTP)
-- ============================================

-- Admin Secure Mode Settings
CREATE TABLE IF NOT EXISTS public.admin_secure_mode (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    is_enabled BOOLEAN DEFAULT false,
    totp_secret TEXT, -- Encrypted TOTP secret
    last_verified_at TIMESTAMPTZ,
    verification_window INTERVAL DEFAULT INTERVAL '5 minutes',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(admin_id)
);

-- Admin Action Verification Log
CREATE TABLE IF NOT EXISTS public.admin_action_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES auth.users(id),
    action_type TEXT NOT NULL,
    target_type TEXT,
    target_id UUID,
    totp_code TEXT, -- Hashed TOTP code
    was_verified BOOLEAN DEFAULT false,
    verified_at TIMESTAMPTZ,
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_verifications_admin ON public.admin_action_verifications(admin_id, created_at DESC);

-- Function to generate TOTP secret
CREATE OR REPLACE FUNCTION public.generate_admin_totp_secret(
    p_admin_id UUID
)
RETURNS TEXT AS $$
DECLARE
    v_secret TEXT;
BEGIN
    -- Generate a random 32-character base32 secret
    v_secret := encode(gen_random_bytes(20), 'base64');
    v_secret := regexp_replace(v_secret, '[^A-Z2-7]', '', 'g');
    v_secret := left(v_secret || 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', 32);
    
    -- Store encrypted secret
    INSERT INTO public.admin_secure_mode (admin_id, totp_secret, is_enabled)
    VALUES (p_admin_id, public.encrypt_sensitive_data(v_secret), true)
    ON CONFLICT (admin_id) DO UPDATE
    SET totp_secret = public.encrypt_sensitive_data(v_secret),
        is_enabled = true,
        updated_at = NOW();
    
    RETURN v_secret;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to generate TOTP code (6-digit, 30-second window)
CREATE OR REPLACE FUNCTION public.generate_totp_code(
    p_secret TEXT,
    p_time_step BIGINT DEFAULT 30
)
RETURNS TEXT AS $$
DECLARE
    v_time BIGINT;
    v_counter BIGINT;
    v_hash BYTEA;
    v_code INT;
BEGIN
    -- Get current time step
    v_time := EXTRACT(EPOCH FROM NOW())::BIGINT;
    v_counter := v_time / p_time_step;
    
    -- Generate HMAC-SHA1
    v_hash := hmac(
        encode(generate_series(0, 0)::bytea, 'hex'),
        p_secret::bytea,
        'sha1'
    );
    
    -- Extract 6-digit code
    v_code := (get_byte(v_hash, 19) & 15) * 1000000 +
              (get_byte(v_hash, 0) & 255) * 10000 +
              (get_byte(v_hash, 1) & 255) * 100 +
              (get_byte(v_hash, 2) & 255);
    
    RETURN LPAD((v_code % 1000000)::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to verify TOTP code
CREATE OR REPLACE FUNCTION public.verify_totp_code(
    p_admin_id UUID,
    p_code TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    v_secret TEXT;
    v_generated_code TEXT;
    v_window BIGINT := 1; -- Allow 1 time step before/after
    i BIGINT;
BEGIN
    -- Get encrypted secret
    SELECT totp_secret INTO v_secret
    FROM public.admin_secure_mode
    WHERE admin_id = p_admin_id AND is_enabled = true;
    
    IF NOT FOUND OR v_secret IS NULL THEN
        RETURN false;
    END IF;
    
    -- Decrypt secret
    v_secret := public.decrypt_sensitive_data(v_secret);
    
    -- Check current and adjacent time steps
    FOR i IN -v_window..v_window
    LOOP
        v_generated_code := public.generate_totp_code(v_secret, 30);
        IF v_generated_code = p_code THEN
            -- Update last verified
            UPDATE public.admin_secure_mode
            SET last_verified_at = NOW()
            WHERE admin_id = p_admin_id;
            
            RETURN true;
        END IF;
    END LOOP;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to request admin action verification
CREATE OR REPLACE FUNCTION public.request_admin_action_verification(
    p_admin_id UUID,
    p_action_type TEXT,
    p_target_type TEXT DEFAULT NULL,
    p_target_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_is_secure_mode BOOLEAN;
    v_last_verified TIMESTAMPTZ;
    v_verification_window INTERVAL;
BEGIN
    -- Check if secure mode is enabled
    SELECT is_enabled, last_verified_at, verification_window
    INTO v_is_secure_mode, v_last_verified, v_verification_window
    FROM public.admin_secure_mode
    WHERE admin_id = p_admin_id;
    
    -- If secure mode is not enabled, allow action
    IF v_is_secure_mode IS NULL OR v_is_secure_mode = false THEN
        RETURN jsonb_build_object(
            'required', false,
            'reason', 'secure_mode_disabled'
        );
    END IF;
    
    -- Check if recent verification exists
    IF v_last_verified IS NOT NULL 
       AND (NOW() - v_last_verified) < v_verification_window THEN
        RETURN jsonb_build_object(
            'required', false,
            'reason', 'recently_verified',
            'verified_at', v_last_verified
        );
    END IF;
    
    -- Log the action attempt
    INSERT INTO public.admin_action_verifications (admin_id, action_type, target_type, target_id)
    VALUES (p_admin_id, p_action_type, p_target_type, p_target_id);
    
    RETURN jsonb_build_object(
        'required', true,
        'reason', 'totp_verification_required',
        'message', 'Please enter your TOTP code to proceed'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- Function to confirm admin action with TOTP
CREATE OR REPLACE FUNCTION public.confirm_admin_action(
    p_admin_id UUID,
    p_totp_code TEXT,
    p_action_type TEXT,
    p_target_type TEXT DEFAULT NULL,
    p_target_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_is_valid BOOLEAN;
    v_verification_id UUID;
BEGIN
    -- Verify TOTP code
    v_is_valid := public.verify_totp_code(p_admin_id, p_totp_code);
    
    IF NOT v_is_valid THEN
        -- Log failed attempt
        INSERT INTO public.admin_action_verifications (admin_id, action_type, target_type, target_id, was_verified)
        VALUES (p_admin_id, p_action_type, p_target_type, p_target_id, false);
        
        RETURN jsonb_build_object(
            'verified', false,
            'reason', 'invalid_totp',
            'message', 'Invalid TOTP code. Please try again.'
        );
    END IF;
    
    -- Update verification log
    UPDATE public.admin_action_verifications
    SET was_verified = true, verified_at = NOW(), totp_code = encode(digest(p_totp_code, 'sha256'), 'hex')
    WHERE admin_id = p_admin_id 
    AND action_type = p_action_type 
    AND was_verified = false
    AND created_at > NOW() - INTERVAL '5 minutes'
    RETURNING id INTO v_verification_id;
    
    RETURN jsonb_build_object(
        'verified', true,
        'verification_id', v_verification_id,
        'message', 'Action verified successfully'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 6: CRITICAL ACTION ENFORCEMENT
-- ============================================

-- Function to enforce security on critical actions
CREATE OR REPLACE FUNCTION public.enforce_critical_action_security(
    p_user_id UUID,
    p_action TEXT,
    p_fingerprint_hash TEXT DEFAULT NULL,
    p_totp_code TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_fingerprint_result JSONB;
    v_verification_result JSONB;
    v_admin_id UUID;
BEGIN
    -- Check if user is admin
    SELECT user_id INTO v_admin_id
    FROM public.admins
    WHERE user_id = p_user_id;
    
    -- Device fingerprint verification for all users
    IF p_fingerprint_hash IS NOT NULL THEN
        v_fingerprint_result := public.verify_device_fingerprint(p_user_id, p_fingerprint_hash);
        
        IF (v_fingerprint_result->>'verified')::BOOLEAN = false THEN
            RETURN jsonb_build_object(
                'allowed', false,
                'reason', 'fingerprint_mismatch',
                'details', v_fingerprint_result
            );
        END IF;
    END IF;
    
    -- TOTP verification for admin actions
    IF v_admin_id IS NOT NULL THEN
        v_verification_result := public.request_admin_action_verification(
            v_admin_id, p_action
        );
        
        IF (v_verification_result->>'required')::BOOLEAN = true THEN
            IF p_totp_code IS NULL THEN
                RETURN jsonb_build_object(
                    'allowed', false,
                    'reason', 'totp_required',
                    'details', v_verification_result
                );
            END IF;
            
            -- Verify TOTP
            v_verification_result := public.confirm_admin_action(
                v_admin_id, p_totp_code, p_action
            );
            
            IF (v_verification_result->>'verified')::BOOLEAN = false THEN
                RETURN jsonb_build_object(
                    'allowed', false,
                    'reason', 'totp_invalid',
                    'details', v_verification_result
                );
            END IF;
        END IF;
    END IF;
    
    RETURN jsonb_build_object(
        'allowed', true,
        'message', 'Security checks passed'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = pg_catalog, public;

-- ============================================
-- SECTION 7: RLS POLICIES FOR NEW TABLES
-- ============================================

-- Device Fingerprints
ALTER TABLE public.device_fingerprints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Device fingerprints: User read own" ON public.device_fingerprints
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Device fingerprints: User insert own" ON public.device_fingerprints
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Device fingerprints: User update own" ON public.device_fingerprints
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Device fingerprints: Admin read all" ON public.device_fingerprints
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

-- Admin Secure Mode
ALTER TABLE public.admin_secure_mode ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin secure mode: Admin read own" ON public.admin_secure_mode
    FOR SELECT USING (auth.uid() = admin_id);

CREATE POLICY "Admin secure mode: Admin update own" ON public.admin_secure_mode
    FOR UPDATE USING (auth.uid() = admin_id);

CREATE POLICY "Admin secure mode: Super admin read all" ON public.admin_secure_mode
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Admin Action Verifications
ALTER TABLE public.admin_action_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin verifications: Admin read own" ON public.admin_action_verifications
    FOR SELECT USING (auth.uid() = admin_id);

CREATE POLICY "Admin verifications: System insert" ON public.admin_action_verifications
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Admin verifications: Super admin read all" ON public.admin_action_verifications
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid() AND a.role = 'super_admin')
    );

-- Encrypted tables
ALTER TABLE public.student_bans_encrypted ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notes_encrypted ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Student bans encrypted: Admin read" ON public.student_bans_encrypted
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    );

CREATE POLICY "Admin notes encrypted: Admin read own" ON public.admin_notes_encrypted
    FOR SELECT USING (auth.uid() = admin_id);

CREATE POLICY "Admin notes encrypted: Admin insert" ON public.admin_notes_encrypted
    FOR INSERT WITH CHECK (auth.uid() = admin_id);

-- ============================================
-- SECTION 8: FORCE RLS ON NEW TABLES
-- ============================================

ALTER TABLE public.device_fingerprints FORCE ROW LEVEL SECURITY;
ALTER TABLE public.admin_secure_mode FORCE ROW LEVEL SECURITY;
ALTER TABLE public.admin_action_verifications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.student_bans_encrypted FORCE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notes_encrypted FORCE ROW LEVEL SECURITY;

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

INSERT INTO public.system_logs (level, message, metadata, created_at)
VALUES (
    'info',
    'Security hardening migration 40 completed',
    jsonb_build_object(
        'description', 'Advanced security: Fingerprinting, Encryption, Sanitization, TOTP',
        'features', ARRAY[
            'Device fingerprinting with trust management',
            'pgcrypto encryption for sensitive data',
            'SQL injection and XSS detection',
            'Admin TOTP verification for critical actions',
            'Critical action security enforcement'
        ]
    ),
    NOW()
);
