// Admin request alerts: pushes a new deposit or withdrawal request to every
// admin device so a payment is reviewed the moment it lands, not when an admin
// happens to open the console.
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { formatXAF } from "@/lib/format";

export type AdminRequestType = "deposit" | "withdrawal";

const REVIEW_URL: Record<AdminRequestType, string> = {
  deposit: "/admin/deposits",
  withdrawal: "/admin/withdrawals",
};

async function isAdmin(context: {
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> };
  userId: string;
}) {
  const { data } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  return Boolean(data);
}

/**
 * Sends one high-urgency push to the admin devices for a request the customer
 * just created. The request is read server-side, so the alert can never be
 * spoofed with a made-up amount.
 */
export const notifyAdminsOfRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { type: AdminRequestType; id: string }) => data)
  .handler(async ({ data, context }) => {
    if (data.type !== "deposit" && data.type !== "withdrawal") {
      throw new Error("Unknown request type");
    }
    if (!/^[0-9a-f-]{36}$/i.test(data.id)) throw new Error("Invalid request id");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    let ownerId = "";
    let amount = 0;
    let method = "";
    let account = "";

    if (data.type === "deposit") {
      const { data: deposit } = await supabaseAdmin
        .from("deposits")
        .select("user_id, amount, status, payment_methods(label)")
        .eq("id", data.id)
        .maybeSingle();
      if (!deposit) return { sent: 0, devices: 0 };
      const row = deposit as unknown as {
        user_id: string;
        amount: number;
        payment_methods: { label: string } | null;
      };
      ownerId = row.user_id;
      amount = Number(row.amount);
      method = row.payment_methods?.label ?? "Mobile money";
    } else {
      const { data: withdrawal } = await supabaseAdmin
        .from("withdrawals")
        .select("user_id, amount, method, account_name, account_number")
        .eq("id", data.id)
        .maybeSingle();
      if (!withdrawal) return { sent: 0, devices: 0 };
      ownerId = withdrawal.user_id as string;
      amount = Number(withdrawal.amount);
      method = String(withdrawal.method).replace(/_/g, " ");
      account = `${withdrawal.account_name} · ${withdrawal.account_number}`;
    }

    // Only the customer who created the request, or an admin, may ring the admins.
    if (ownerId !== context.userId && !(await isAdmin(context as never))) {
      throw new Error("Forbidden");
    }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("full_name, phone")
      .eq("id", ownerId)
      .maybeSingle();
    const name =
      ((profile?.full_name as string | null) ?? "").trim() ||
      (profile?.phone as string | null) ||
      "Customer";

    const { audienceTargets, deliverToTargets } = await import("@/lib/push.server");
    const targets = await audienceTargets("admins");
    if (!targets.targets.length) return { sent: 0, devices: 0 };

    const result = await deliverToTargets(targets.targets, {
      title:
        data.type === "deposit"
          ? `New deposit · ${formatXAF(amount)}`
          : `Withdrawal request · ${formatXAF(amount)}`,
      body: [name, method, account].filter(Boolean).join(" · ") + " — tap to review",
      url: REVIEW_URL[data.type],
      tag: `admin-${data.type}-${data.id}`,
      kind: "admin-request",
      renotify: true,
      requireInteraction: true,
      vibrate: [400, 160, 400, 160, 900],
      timestamp: Date.now(),
    });

    return { sent: result.sent, devices: targets.targets.length };
  });
