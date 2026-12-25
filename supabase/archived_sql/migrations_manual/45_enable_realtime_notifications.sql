-- Enable Realtime for the notifications table so clients can listen to INSERT broadcasts
-- Idempotent: skips if already a member of the publication

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
  END IF;
END;
$$;

ALTER TABLE notifications REPLICA IDENTITY FULL;

-- Verify
SELECT
  pubname,
  schemaname,
  tablename
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
  AND tablename = 'notifications'
ORDER BY tablename;
