import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function preview(body: string) {
  const text = (body || "").trim();
  return text.length > 140 ? `${text.slice(0, 140)}…` : text || "New message";
}

/**
 * Alerts the other members' devices when a message lands in the community room.
 * The sender's own devices are skipped, exactly like the support chat.
 */
export const notifyGroupMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { messageId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverToEveryoneExcept } = await import("@/lib/push.server");

    const { data: message } = await supabaseAdmin
      .from("group_messages")
      .select("id,sender_id,sender_name,body,kind")
      .eq("id", data.messageId)
      .maybeSingle();
    if (!message) return { sent: 0 };
    if (message.sender_id !== context.userId) throw new Error("Forbidden");

    const result = await deliverToEveryoneExcept(context.userId, {
      title: ((message.sender_name as string | null) ?? "").trim() || "Group chat",
      body: preview(message.body as string),
      url: "/dashboard/group-chat",
      tag: "group-chat",
      icon: "/jumbocm-app-icon-192.png",
      renotify: true,
      timestamp: Date.now(),
      conversationId: "group-chat",
      kind: "message",
    });
    return { sent: result.sent };
  });

/** Announces a freshly scheduled group call to every other member's device. */
export const notifyGroupCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { callId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverToEveryoneExcept } = await import("@/lib/push.server");

    const { data: call } = await supabaseAdmin
      .from("group_calls")
      .select("id,created_by,title,scheduled_at")
      .eq("id", data.callId)
      .maybeSingle();
    if (!call) return { sent: 0 };
    if (call.created_by !== context.userId) throw new Error("Forbidden");

    // The schedule is stored in UTC; members read it in Cameroon time.
    const when = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Douala",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(call.scheduled_at as string));

    const result = await deliverToEveryoneExcept(context.userId, {
      title: "Group call scheduled",
      body: `${call.title ?? "Group call"} — ${when}`,
      url: "/dashboard/group-chat",
      tag: `group-call-${call.id}`,
      icon: "/jumbocm-app-icon-192.png",
      renotify: true,
      timestamp: Date.now(),
      kind: "message",
    });
    return { sent: result.sent };
  });
