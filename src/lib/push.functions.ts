import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type DeviceInput = {
  endpoint: string;
  p256dh?: string;
  auth?: string;
  platform?: string;
  userAgent?: string;
};

/** Stores (or refreshes) this device for the signed-in user: FCM token or browser endpoint. */
export const registerPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: DeviceInput) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // push_subscriptions.endpoint is the unique per-device key.
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        user_id: context.userId,
        endpoint: data.endpoint,
        p256dh: data.p256dh ?? data.platform ?? "",
        auth: data.auth ?? "",
        user_agent: data.userAgent ?? null,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** What this deployment can deliver: Firebase tokens, browser web push, or both. */
export const getPushConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { fcmConfigured } = await import("@/lib/fcm.server");
    const { webPushPublicKey } = await import("@/lib/webpush.server");
    return { fcm: fcmConfigured(), webPushKey: await webPushPublicKey() };
  });

export const unregisterPushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { endpoint: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", data.endpoint)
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
        return { ...audience, devices: targets.targets.length, users: targets.users };
      }),
    );
    const { webPushPublicKey } = await import("@/lib/webpush.server");
    return { configured: fcmConfigured() || Boolean(await webPushPublicKey()), audiences };
  });

/** Admin composer: sends one notification to a user group. */
export const sendPushNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { title: string; body: string; url?: string; audience: string }) => data)
  .handler(async ({ data, context }) => {
    const { assertAdmin, audienceTargets, deliverToTargets, AUDIENCES } = await import(
      "@/lib/push.server"
    );
    await assertAdmin(context as never);

    const audience = AUDIENCES.find((item) => item.value === data.audience);
    if (!audience) throw new Error("Unknown audience");

    const targets = await audienceTargets(audience.value);
    if (!targets.targets.length) {
      throw new Error("No devices in this group have notifications enabled yet");
    }

    const result = await deliverToTargets(targets.targets, {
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
      devices: targets.targets.length,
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
