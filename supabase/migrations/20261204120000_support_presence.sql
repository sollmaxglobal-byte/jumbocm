-- Support chat presence: who is online right now, and when the other side was
-- last seen. "Online" streams over Realtime; this table only keeps the latest
-- heartbeat so "Last seen …" still shows after a reload.

CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.user_presence TO authenticated;

ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;

-- Presence is public to signed-in users: the chat only needs "online / last seen".
DROP POLICY IF EXISTS "Signed-in users read presence" ON public.user_presence;
CREATE POLICY "Signed-in users read presence" ON public.user_presence
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Users record own presence" ON public.user_presence;
CREATE POLICY "Users record own presence" ON public.user_presence
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users refresh own presence" ON public.user_presence;
CREATE POLICY "Users refresh own presence" ON public.user_presence
FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Realtime keeps the other side's "last seen" fresh when someone leaves.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presence;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
