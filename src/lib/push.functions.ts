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
    // push_subscriptions.endpoint is the unique per-device key.
    const row = {
      user_id: context.userId,
      endpoint: data.endpoint,
      p256dh: data.p256dh ?? data.platform ?? "",
      auth: data.auth ?? "",
      user_agent: data.userAgent ?? null,
    };

    // The service-role key is optional for registration: RLS already lets a
    // signed-in user store their own device, and a device that never registers
    // is a user who never gets an alert. Try the admin client first (it also
    // handles a device that moved to another account), then the user session.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin
        .from("push_subscriptions")
        .upsert(row as never, { onConflict: "endpoint" });
      if (!error) return { ok: true };
      console.warn("[push] service-role registration rejected:", error.message);
    } catch (error) {
      console.warn("[push] service-role registration unavailable:", (error as Error).message);
    }

    const { error } = await context.supabase
      .from("push_subscriptions")
      .upsert(row as never, { onConflict: "endpoint" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** What this deployment can deliver: Firebase tokens, browser web push, or both. */
export const getPushConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { fcmConfigured } = await import("@/lib/fcm.server");
    const { webPushStatus } = await import("@/lib/webpush.server");
    const web = await webPushStatus();
    return {
      fcm: fcmConfigured(),
      webPushKey: web.publicKey,
      // Surfaced to the user instead of a bare "not available yet".
      reason: web.reason,
      keySource: web.source,
    };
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
    const { webPushStatus } = await import("@/lib/webpush.server");
    const web = await webPushStatus();
    return {
      configured: fcmConfigured() || web.configured,
      reason: web.reason,
      keySource: web.source,
      audiences,
    };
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

/** Admin panel: every user whose device is registered for notifications (PWA or browser). */
export const listPushInstalls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("@/lib/push.server");
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: devices, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("user_id,endpoint,user_agent,created_at,updated_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const byUser = new Map<
      string,
      { devices: number; installedAt: string; lastActiveAt: string; platform: string }
    >();
    for (const row of devices ?? []) {
      const userId = row.user_id as string;
      const created = row.created_at as string;
      const updated = (row.updated_at as string) ?? created;
      const current = byUser.get(userId);
      if (!current) {
        byUser.set(userId, {
          devices: 1,
          installedAt: created,
          lastActiveAt: updated,
          platform: deviceLabel(row.endpoint as string, row.user_agent as string | null),
        });
        continue;
      }
      current.devices += 1;
      if (created < current.installedAt) current.installedAt = created;
      if (updated > current.lastActiveAt) current.lastActiveAt = updated;
    }

    const ids = [...byUser.keys()];
    const profiles = new Map<string, { full_name: string | null; phone: string | null }>();
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await supabaseAdmin
        .from("profiles")
        .select("id,full_name,phone")
        .in("id", ids.slice(i, i + 200));
      for (const profile of data ?? []) {
        profiles.set(profile.id as string, {
          full_name: profile.full_name as string | null,
          phone: profile.phone as string | null,
        });
      }
    }

    const users = ids
      .map((id) => {
        const info = byUser.get(id)!;
        const profile = profiles.get(id);
        return {
          userId: id,
          name: (profile?.full_name ?? "").trim() || profile?.phone || "Customer",
          phone: profile?.phone ?? null,
          ...info,
        };
      })
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

    return { users, total: users.length, devices: devices?.length ?? 0 };
  });

/** "iOS · app" / "Android · browser" for the install list. */
function deviceLabel(endpoint: string, userAgent: string | null) {
  const ua = userAgent ?? "";
  const os = /iPhone|iPad|iPod/i.test(ua)
    ? "iOS"
    : /Android/i.test(ua)
      ? "Android"
      : "Desktop";
  const channel = endpoint.startsWith("https://") ? "browser" : "app";
  return `${os} · ${channel}`;
}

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
