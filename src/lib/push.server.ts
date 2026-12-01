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

// FCM registration tokens are stored in push_subscriptions.endpoint (the column
// is unique). Legacy VAPID web-push rows are URLs and are skipped.
const LEGACY_ENDPOINT = "://";

function isFcmToken(endpoint: string) {
  return Boolean(endpoint) && !endpoint.includes(LEGACY_ENDPOINT);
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

export type AudienceTargets = { tokens: string[]; users: number };

/** Resolves an audience to the FCM tokens of opted-in devices. */
export async function audienceTargets(audience: Audience): Promise<AudienceTargets> {
  const db = await admin();
  const userIds = await audienceUserIds(audience);
  if (userIds && userIds.length === 0) return { tokens: [], users: 0 };

  const tokens: string[] = [];
  const users = new Set<string>();
  const collect = (rows: { user_id: string; endpoint: string }[] | null) => {
    for (const row of rows ?? []) {
      if (!isFcmToken(row.endpoint)) continue;
      tokens.push(row.endpoint);
      users.add(row.user_id);
    }
  };

  if (!userIds) {
    const { data } = await db.from("push_subscriptions").select("user_id,endpoint");
    collect(data as { user_id: string; endpoint: string }[] | null);
    return { tokens, users: users.size };
  }

  for (const chunk of chunks(userIds)) {
    const { data } = await db
      .from("push_subscriptions")
      .select("user_id,endpoint")
      .in("user_id", chunk);
    collect(data as { user_id: string; endpoint: string }[] | null);
  }
  return { tokens, users: users.size };
}

export type DeliveryResult = { sent: number; failed: number; removed: number; errors: string[] };

/** Sends one message to FCM tokens and prunes tokens FCM reports as dead. */
export async function deliverToTokens(
  tokens: string[],
  message: PushMessage,
): Promise<DeliveryResult> {
  const { sendFcm } = await import("@/lib/fcm.server");
  const result = await sendFcm(tokens, message);
  if (result.invalidTokens.length) {
    const db = await admin();
    await db.from("push_subscriptions").delete().in("endpoint", result.invalidTokens);
  }
  return {
    sent: result.sent,
    failed: result.failed,
    removed: result.invalidTokens.length,
    errors: result.errors,
  };
}

/** Sends one message to every opted-in device of a single user. */
export async function deliverToUser(userId: string, message: PushMessage): Promise<DeliveryResult> {
  const db = await admin();
  const { data } = await db.from("push_subscriptions").select("endpoint").eq("user_id", userId);
  const tokens = (data ?? [])
    .map((row) => row.endpoint as string)
    .filter(isFcmToken);
  if (!tokens.length) return { sent: 0, failed: 0, removed: 0, errors: [] };
  return deliverToTokens(tokens, message);
}
