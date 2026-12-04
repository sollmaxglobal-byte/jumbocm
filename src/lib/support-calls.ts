// Client-side call helper: writes the call entry both sides see in the thread.
import { supabase } from "@/integrations/supabase/client";
import { notifySupportMessage } from "@/lib/support.functions";
import type { CallRole } from "@/lib/call-topics";

/** The "Voice call · 0m 42s" line both sides see in the thread afterwards. */
export async function logCallMessage(conversationId: string, role: CallRole, body: string) {
  const { data: auth } = await supabase.auth.getUser();
  const senderId = auth.user?.id;
  if (!senderId) return;
  const { data, error } = await supabase
    .from("support_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      sender_role: role,
      body,
      kind: "call",
      read_by_user: role === "user",
      read_by_admin: role === "admin",
    } as never)
    .select("id")
    .single();
  if (error || !data) return;
  // The thread already shows the row from Realtime; the push is for the other
  // device, which may be closed.
  notifySupportMessage({ data: { messageId: (data as { id: string }).id } }).catch(() => {});
}
