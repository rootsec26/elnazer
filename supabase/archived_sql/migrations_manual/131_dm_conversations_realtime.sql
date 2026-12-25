-- 131: dm_conversations must join the realtime publication so DM request
-- status changes (pending -> approved_waiting_code -> active/rejected/blocked)
-- reach open panels instantly. private_messages was already added in 129.

BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        BEGIN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.dm_conversations;
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END IF;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
