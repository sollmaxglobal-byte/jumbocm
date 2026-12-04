// Server-only push delivery helpers. Never imported by client code directly.
import type { FcmPayload } from "./fcm.server";

export type PushMessage = FcmPayload;

export type Audience = "all" | "investors" | "new" | "admins";

export const AUDIENCES: { value: Audience; label: string; description: string }[] = [
  {
    value: "all",
    label: "All app users",
    description: "Everyone who installed the app and turned alerts on.",
  },
  {
    value: "investors",
    label: "Active investors",
    description: "Users with at least one running investment.",
  },
  {
    value: "new",
    label: "No deposit yet",
    description: "Registered users who have never had a deposit approved.",
  },
  {
    value: "admins",
    label: "Admins",
    description: "Team accounts with admin access.",
  },
];

// push_subscriptions.endpoint is unique and holds either an FCM token (installed
// app) or a browser push endpoint URL (website). Both are delivered to.
export type PushTarget = {
  endpoint: string;
  p256dh: string | null;
  auth: string | null;
};

function isWebPushEndpoint(endpoint: string) {
  return endpoint.startsWith("https://");
}

function usable(target: PushTarget) {
  return isWebPushEndpoint(target.endpoint)
    ? Boolean(target.p256dh && target.auth)
    : Boolean(target.endpoint);
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function assertAdmin(context: {
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> };
  userId: string;
}) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!data) throw new Error("Forbidden: admin access required");
}

function chunks<T>(items: T[], size = 200) {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function audienceUserIds(audience: Audience): Promise<string[] | null> {
  const db = await admin();
  if (audience === "all") return null;

  if (audience === "admins") {
    const { data } = await db.from("user_roles").select("user_id").eq("role", "admin");
    return [...new Set((data ?? []).map((row) => row.user_id as string))];
  }

  if (audience === "investors") {
    const { data } = await db.from("investments").select("user_id").eq("status", "active");
    return [...new Set((data ?? []).map((row) => row.user_id as string))];
  }

  // "new": every registered profile that has never had a deposit approved.
  const [{ data: profiles }, { data: deposits }] = await Promise.all([
    db.from("profiles").select("id"),
    db.from("deposits").select("user_id").eq("status", "approved"),
  ]);
  const funded = new Set((deposits ?? []).map((row) => row.user_id as string));
  return (profiles ?? []).map((row) => row.id as string).filter((id) => !funded.has(id));
}

export type AudienceTargets = { targets: PushTarget[]; users: number };

/** Resolves an audience to the devices that opted in. */
export async function audienceTargets(audience: Audience): Promise<AudienceTargets> {
  const db = await admin();
  const userIds = await audienceUserIds(audience);
  if (userIds && userIds.length === 0) return { targets: [], users: 0 };

  const targets: PushTarget[] = [];
  const users = new Set<string>();
  const collect = (
    rows:
      { user_id: string; endpoint: string; p256dh: string | null; auth: string | null }[] | null,
  ) => {
    for (const row of rows ?? []) {
      const target = { endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth };
      if (!usable(target)) continue;
      targets.push(target);
      users.add(row.user_id);
    }
  };

  if (!userIds) {
    const { data } = await db.from("push_subscriptions").select("user_id,endpoint,p256dh,auth");
    collect(data as never);
    return { targets, users: users.size };
  }

  for (const chunk of chunks(userIds)) {
    const { data } = await db
      .from("push_subscriptions")
      .select("user_id,endpoint,p256dh,auth")
      .in("user_id", chunk);
    collect(data as never);
  }
  return { targets, users: users.size };
}

export type DeliveryResult = { sent: number; failed: number; removed: number; errors: string[] };

/** Sends one notification to app tokens (FCM) and website subscriptions (web push). */
export async function deliverToTargets(
  targets: PushTarget[],
  message: PushMessage,
): Promise<DeliveryResult> {
  const result: DeliveryResult = { sent: 0, failed: 0, removed: 0, errors: [] };
  const valid = targets.filter(usable);
  const tokens = valid.filter((t) => !isWebPushEndpoint(t.endpoint)).map((t) => t.endpoint);
  const web = valid.filter((t) => isWebPushEndpoint(t.endpoint));

  if (tokens.length) {
    const { sendFcm } = await import("@/lib/fcm.server");
    const sent = await sendFcm(tokens, message);
    result.sent += sent.sent;
    result.failed += sent.failed;
    result.errors.push(...sent.errors);
    if (sent.invalidTokens.length) {
      const db = await admin();
      await db.from("push_subscriptions").delete().in("endpoint", sent.invalidTokens);
      result.removed += sent.invalidTokens.length;
    }
  }

  if (web.length) {
    const { sendWebPush } = await import("@/lib/webpush.server");
    const sent = await sendWebPush(
      web.map((t) => ({ endpoint: t.endpoint, p256dh: t.p256dh ?? "", auth: t.auth ?? "" })),
      message,
    );
    result.sent += sent.sent;
    result.errors.push(...sent.errors);
    if (sent.invalid.length) {
      const db = await admin();
      await db.from("push_subscriptions").delete().in("endpoint", sent.invalid);
      result.removed += sent.invalid.length;
    }
  }

  // Delivery failures used to disappear: nothing logged them, so a broken key or
  // an unreachable push service looked exactly like "the user muted the app".
  if (result.errors.length) console.error("[push] delivery errors:", result.errors);

  return result;
}

/** Sends one notification to every opted-in device of a single user. */
export async function deliverToUser(userId: string, message: PushMessage): Promise<DeliveryResult> {
  const db = await admin();
  const { data } = await db
    .from("push_subscriptions")
    .select("endpoint,p256dh,auth")
    .eq("user_id", userId);
  const targets = (data ?? []) as PushTarget[];
  if (!targets.length) {
    console.warn(`[push] no registered device for user ${userId}`);
    return { sent: 0, failed: 0, removed: 0, errors: [] };
  }
  return deliverToTargets(targets, message);
}

/**
 * Sends one notification to every opted-in device except the sender's own, which
 * is what a shared room needs: the person who just posted is not alerted.
 */
export async function deliverToEveryoneExcept(
  userId: string | null,
  message: PushMessage,
): Promise<DeliveryResult> {
  const db = await admin();
  const { data, error } = await db
    .from("push_subscriptions")
    .select("user_id,endpoint,p256dh,auth");
  if (error) return { sent: 0, failed: 0, removed: 0, errors: [error.message] };

  const targets = (data ?? [])
    .filter((row) => row.user_id !== userId)
    .map((row) => ({
      endpoint: row.endpoint as string,
      p256dh: row.p256dh as string | null,
      auth: row.auth as string | null,
    }));
  if (!targets.length) {
    console.warn("[push] no other device is registered for this room");
    return { sent: 0, failed: 0, removed: 0, errors: [] };
  }
  return deliverToTargets(targets, message);
}
