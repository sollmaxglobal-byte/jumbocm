-- Community group chat: one shared room for every signed-in member.
-- Admins can also schedule group calls; each call is announced in the room and
-- opens a shared meeting room so everybody can join at the scheduled time.

CREATE TABLE IF NOT EXISTS public.group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name text NOT NULL DEFAULT '',
  sender_role text NOT NULL DEFAULT 'user' CHECK (sender_role IN ('user', 'admin')),
  body text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'call')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS group_messages_created_at_idx
  ON public.group_messages (created_at);

CREATE TABLE IF NOT EXISTS public.group_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Group call',
  note text NOT NULL DEFAULT '',
  room text NOT NULL,
  scheduled_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS group_calls_scheduled_at_idx
  ON public.group_calls (scheduled_at);

GRANT SELECT, INSERT, DELETE ON public.group_messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.group_calls TO authenticated;

ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_calls ENABLE ROW LEVEL SECURITY;

-- Every member reads the shared room; anyone posts as themselves, and the role
-- is taken from user_roles so a customer can never post as an admin.
DROP POLICY IF EXISTS "Members read group messages" ON public.group_messages;
CREATE POLICY "Members read group messages" ON public.group_messages
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Members post group messages" ON public.group_messages;
CREATE POLICY "Members post group messages" ON public.group_messages
FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND (
    sender_role = 'user'
    OR (sender_role = 'admin' AND public.has_role(auth.uid(), 'admin'))
  )
);

DROP POLICY IF EXISTS "Authors and admins delete group messages" ON public.group_messages;
CREATE POLICY "Authors and admins delete group messages" ON public.group_messages
FOR DELETE TO authenticated
USING (sender_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Calls: everyone sees the schedule, only admins create or cancel them.
DROP POLICY IF EXISTS "Members read group calls" ON public.group_calls;
CREATE POLICY "Members read group calls" ON public.group_calls
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "Admins schedule group calls" ON public.group_calls;
CREATE POLICY "Admins schedule group calls" ON public.group_calls
FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin') AND created_by = auth.uid());

DROP POLICY IF EXISTS "Admins cancel group calls" ON public.group_calls;
CREATE POLICY "Admins cancel group calls" ON public.group_calls
FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Live delivery of new messages and scheduled calls.
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.group_messages;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.group_calls;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- PostgREST caches the schema; refresh it so the new tables are usable at once.
SELECT public.reload_schema_cache();
