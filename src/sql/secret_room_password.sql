-- Secret Room Password Settings and RPC Functions

-- Table to store the secret room password (single row).
CREATE TABLE IF NOT EXISTS secret_room_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  password TEXT -- stored as SHA‑256 hash
);

-- Ensure a single row exists (initialize with NULL password if empty).
INSERT INTO secret_room_settings (id, password)
SELECT gen_random_uuid(), NULL
WHERE NOT EXISTS (SELECT 1 FROM secret_room_settings);

-- Function to retrieve the current password hash.
CREATE OR REPLACE FUNCTION get_secret_room_password()
RETURNS TABLE (password TEXT) AS $$
BEGIN
  RETURN QUERY SELECT password FROM secret_room_settings LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to set/update the password hash.
CREATE OR REPLACE FUNCTION set_secret_room_password(p_password TEXT)
RETURNS VOID AS $$
BEGIN
  UPDATE secret_room_settings SET password = p_password;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
