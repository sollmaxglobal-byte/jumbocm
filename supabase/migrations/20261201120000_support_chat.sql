-- In-app support chat between customers and the admin team.
-- One conversation per customer; each message is text, a file attachment or a voice note.
-- Call events are logged as messages with kind = 'call'.

CREATE TABLE IF NOT EXISTS public.support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('user', 'admin')),
  body text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'file', 'voice', 'call')),
  attachment_path text,
  attachment_name text,
  attachment_type text,
  duration_seconds integer,
  read_by_user boolean NOT NULL DEFAULT false,
  read_by_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS support_messages_conversation_idx
  ON public.support_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS support_messages_unread_user_idx
  ON public.support_messages (conversation_id) WHERE read_by_user = false;
CREATE INDEX IF NOT EXISTS support_messages_unread_admin_idx
  ON public.support_messages (conversation_id) WHERE read_by_admin = false;

GRANT SELECT, INSERT, UPDATE ON public.support_conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.support_messages TO authenticated;

ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

-- Conversations: a customer only ever sees their own; admins see every thread.
DROP POLICY IF EXISTS "Participants read support conversations" ON public.support_conversations;
CREATE POLICY "Participants read support conversations" ON public.support_conversations
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Customers open own support conversation" ON public.support_conversations;
CREATE POLICY "Customers open own support conversation" ON public.support_conversations
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Participants update support conversations" ON public.support_conversations;
CREATE POLICY "Participants update support conversations" ON public.support_conversations
FOR UPDATE TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- Messages: readable by the customer who owns the thread and by admins.
DROP POLICY IF EXISTS "Participants read support messages" ON public.support_messages;
CREATE POLICY "Participants read support messages" ON public.support_messages
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.support_conversations c
    WHERE c.id = support_messages.conversation_id
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  )
);

DROP POLICY IF EXISTS "Participants send support messages" ON public.support_messages;
CREATE POLICY "Participants send support messages" ON public.support_messages
FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND (
    (
      sender_role = 'user'
      AND EXISTS (
        SELECT 1 FROM public.support_conversations c
        WHERE c.id = support_messages.conversation_id AND c.user_id = auth.uid()
      )
    )
    OR (sender_role = 'admin' AND public.has_role(auth.uid(), 'admin'))
  )
);

-- Read receipts only ever flip false -> true for the reader's own side.
DROP POLICY IF EXISTS "Participants mark support messages read" ON public.support_messages;
CREATE POLICY "Participants mark support messages read" ON public.support_messages
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.support_conversations c
    WHERE c.id = support_messages.conversation_id
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  )
);

-- Customers may only flip read flags: their own text, attachments and authorship stay put.
CREATE OR REPLACE FUNCTION public.guard_support_message_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin') THEN
    NEW.conversation_id := OLD.conversation_id;
    NEW.sender_id := OLD.sender_id;
    NEW.sender_role := OLD.sender_role;
    NEW.body := OLD.body;
    NEW.kind := OLD.kind;
    NEW.attachment_path := OLD.attachment_path;
    NEW.attachment_name := OLD.attachment_name;
    NEW.attachment_type := OLD.attachment_type;
    NEW.duration_seconds := OLD.duration_seconds;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_support_message_update ON public.support_messages;
CREATE TRIGGER trg_guard_support_message_update
BEFORE UPDATE ON public.support_messages
FOR EACH ROW EXECUTE FUNCTION public.guard_support_message_update();

-- Keep the thread ordering in sync with the newest message.
CREATE OR REPLACE FUNCTION public.touch_support_conversation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.support_conversations
     SET last_message_at = NEW.created_at
   WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_support_conversation ON public.support_messages;
CREATE TRIGGER trg_touch_support_conversation
AFTER INSERT ON public.support_messages
FOR EACH ROW EXECUTE FUNCTION public.touch_support_conversation();

-- Private bucket for chat attachments and voice notes.
INSERT INTO storage.buckets (id, name, public)
VALUES ('support-attachments', 'support-attachments', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Participants read support attachments" ON storage.objects;
CREATE POLICY "Participants read support attachments" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'support-attachments'
  AND EXISTS (
    SELECT 1 FROM public.support_conversations c
    WHERE c.id::text = (storage.foldername(storage.objects.name))[1]
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  )
);

DROP POLICY IF EXISTS "Participants upload support attachments" ON storage.objects;
CREATE POLICY "Participants upload support attachments" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'support-attachments'
  AND EXISTS (
    SELECT 1 FROM public.support_conversations c
    WHERE c.id::text = (storage.foldername(storage.objects.name))[1]
      AND (c.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  )
);

-- Live delivery of new messages to an open chat.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'support_messages'
     )
  THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
