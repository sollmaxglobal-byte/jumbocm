import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type DeviceInput = { token: string; platform?: string; userAgent?: string };

/** Stores (or refreshes) this device's FCM token for the signed-in user. */
export const registerPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: DeviceInput) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // push_subscriptions.endpoint is the unique per-device key; FCM tokens live there.
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        user_id: context.userId,
        endpoint: data.token,
        p256dh: data.platform ?? "",
        auth: "",
        user_agent: data.userAgent ?? null,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const unregisterPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { token: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.token)
      .eq("user_id", context.userId);
    return { ok: true };
  });

/** Recipient counts per audience for the admin composer. */
export const getPushAudienceStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin, AUDIENCES, audienceTargets } = await import("@/lib/push.server");
    const { fcmConfigured } = await import("@/lib/fcm.server");
    await assertAdmin(context as never);

    const audiences = await Promise.all(
      AUDIENCES.map(async (audience) => {
        const targets = await audienceTargets(audience.value);
        return { ...audience, devices: targets.tokens.length, users: targets.users };
      }),
    );
    return { configured: fcmConfigured(), audiences };
  });

/** Admin composer: sends one notification to a user group. */
export const sendPushNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { title: string; body: string; url?: string; audience: string }) => data)
  .handler(async ({ data, context }) => {
    const { assertAdmin, audienceTargets, deliverToTokens, AUDIENCES } = await import(
      "@/lib/push.server"
    );
    await assertAdmin(context as never);

    const audience = AUDIENCES.find((item) => item.value === data.audience);
    if (!audience) throw new Error("Unknown audience");

    const targets = await audienceTargets(audience.value);
    if (!targets.tokens.length) {
      throw new Error("No devices in this group have notifications enabled yet");
    }

    const result = await deliverToTokens(targets.tokens, {
      title: data.title,
      body: data.body,
      url: data.url || "/dashboard",
      tag: `broadcast-${Date.now()}`,
    });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("push_broadcasts").insert({
      title: data.title,
      body: data.body,
      url: data.url ?? null,
      created_by: context.userId,
      sent_count: result.sent,
    });

    return {
      sent: result.sent,
      failed: result.failed,
      devices: targets.tokens.length,
      users: targets.users,
    };
  });

/** Notifies a single customer (used by deposit/withdrawal review actions). */
export const sendPushToUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (data: { userId: string; title: string; body: string; url?: string; tag?: string }) => data,
  )
  .handler(async ({ data, context }) => {
    const { assertAdmin, deliverToUser } = await import("@/lib/push.server");
    await assertAdmin(context as never);
    const result = await deliverToUser(data.userId, {
      title: data.title,
      body: data.body,
      url: data.url || "/dashboard/wallet",
      tag: data.tag || `tx-${Date.now()}`,
    });
    return { sent: result.sent };
  });
