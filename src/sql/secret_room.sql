-- Secret Room Access Table
CREATE TABLE IF NOT EXISTS secret_room_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_title TEXT NOT NULL,
  room_description TEXT,
  code TEXT UNIQUE NOT NULL,
  remaining_uses INT DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Super Admin role is handled in application logic; no additional DB changes needed.

-- Optional: grant appropriate privileges (PostgreSQL example)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE secret_room_access TO app_user;
