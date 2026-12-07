-- Live delivery of new deposit and withdrawal requests to an open admin
-- console, so the request banner appears the moment it is created.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'deposits'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.deposits;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'withdrawals'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.withdrawals;
    END IF;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
