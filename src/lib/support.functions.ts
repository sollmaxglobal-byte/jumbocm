import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** The signed-in customer's support thread, created on first use. */
export const ensureSupportConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("support_conversations")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (existing) return { id: existing.id as string };

    const { data, error } = await supabaseAdmin
      .from("support_conversations")
      .insert({ user_id: context.userId })
      .select("id")
      .single();
    if (!error && data) return { id: data.id as string };

    // Two requests can race the first time; the unique index keeps one row.
    const { data: retry } = await supabaseAdmin
      .from("support_conversations")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (retry) return { id: retry.id as string };
    throw new Error(error?.message ?? "Could not open a support conversation");
  });

function preview(kind: string, body: string) {
  if (kind === "voice") return "Voice message";
  if (kind === "file") return "Attachment";
  return body.length > 140 ? `${body.slice(0, 140)}…` : body || "New message";
}

/** Pushes a freshly sent message to the other side of the conversation. */
export const notifySupportMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { messageId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverToUser } = await import("@/lib/push.server");

    const { data: message } = await supabaseAdmin
      .from("support_messages")
      .select("conversation_id,sender_id,sender_role,body,kind")
      .eq("id", data.messageId)
      .maybeSingle();
    if (!message) return { sent: 0 };
    if (message.sender_id !== context.userId) throw new Error("Forbidden");

    const { data: conversation } = await supabaseAdmin
      .from("support_conversations")
      .select("user_id")
      .eq("id", message.conversation_id)
      .maybeSingle();
    if (!conversation) return { sent: 0 };

    const text = preview(message.kind as string, message.body as string);

    if (message.sender_role === "admin") {
      // Same shape as a WhatsApp message alert: the contact name, the message
      // text, one notification per chat that replaces the previous one.
      const result = await deliverToUser(conversation.user_id as string, {
        title: "JumboCM Support",
        body: text,
        url: "/dashboard/support",
        tag: `support-${message.conversation_id}`,
        icon: "/jumbocm-app-icon-192.png",
        renotify: true,
        timestamp: Date.now(),
        conversationId: message.conversation_id as string,
        kind: "message",
      });
      return { sent: result.sent };
    }

    const { data: admins } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", conversation.user_id)
      .maybeSingle();
    const customer = ((profile?.full_name as string | null) ?? "").trim() || "Customer";

    let sent = 0;
    for (const admin of adminIds(admins)) {
      const result = await deliverToUser(admin, {
        title: customer,
        body: text,
        url: "/admin/support",
        tag: `support-${message.conversation_id}`,
        icon: "/jumbocm-app-icon-192.png",
        renotify: true,
        timestamp: Date.now(),
        conversationId: message.conversation_id as string,
        kind: "message",
      });
      sent += result.sent;
    }
    return { sent };
  });

/** Rings the other side of the conversation when a voice call starts. */
export const notifySupportCall = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { conversationId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverToUser } = await import("@/lib/push.server");

    const { data: conversation } = await supabaseAdmin
      .from("support_conversations")
      .select("user_id")
      .eq("id", data.conversationId)
      .maybeSingle();
    if (!conversation) return { sent: 0 };

    const isAdminCaller = conversation.user_id !== context.userId;
    let sent = 0;

    if (isAdminCaller) {
      const { data: admins } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");
      if (!adminIds(admins).includes(context.userId)) throw new Error("Forbidden");
      const result = await deliverToUser(conversation.user_id as string, {
        title: "JumboCM Support",
        body: "Incoming voice call…",
        url: "/dashboard/support",
        tag: `support-call-${data.conversationId}`,
        icon: "/jumbocm-app-icon-192.png",
        renotify: true,
        requireInteraction: true,
        vibrate: [400, 200, 400, 200, 400],
        timestamp: Date.now(),
        conversationId: data.conversationId,
        kind: "call",
      });
      sent = result.sent;
    } else {
      const { data: admins } = await supabaseAdmin
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");
      for (const admin of adminIds(admins)) {
        const result = await deliverToUser(admin, {
          title: "Customer",
          body: "Incoming voice call…",
          url: "/admin/support",
          tag: `support-call-${data.conversationId}`,
          icon: "/jumbocm-app-icon-192.png",
          renotify: true,
          requireInteraction: true,
          vibrate: [400, 200, 400, 200, 400],
          timestamp: Date.now(),
          conversationId: data.conversationId,
          kind: "call",
        });
        sent += result.sent;
      }
    }
    return { sent };
  });

function adminIds(rows: { user_id: string }[] | null) {
  return [...new Set((rows ?? []).map((row) => row.user_id))];
}
