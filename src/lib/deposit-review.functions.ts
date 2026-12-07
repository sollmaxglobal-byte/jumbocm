import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const reviewSchema = z.object({
  depositId: z.string().uuid(),
  approve: z.boolean(),
});

/**
 * Manual deposit review for the admin console.
 *
 * The SQL function `review_deposit` is the primary path, but a database that never
 * received `20261207120000_create_review_deposit.sql` answers PGRST202 and the
 * admin cannot approve anything. The console calls this server function in that
 * case: it runs the same steps with the service role (flip the deposit, credit the
 * wallet, write the ledger row) so approval keeps working without a migration.
 */
export const reviewDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => reviewSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: isAdmin, error: roleError } = await (supabaseAdmin as any).rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError) throw new Error(roleError.message);
    if (!isAdmin) throw new Error("Forbidden");

    const { data: deposit, error: readError } = await supabaseAdmin
      .from("deposits")
      .select("id,user_id,amount,status")
      .eq("id", data.depositId)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!deposit) throw new Error("Deposit not found");
    if (deposit.status !== "pending") {
      return { ok: false, reason: "Deposit already reviewed" };
    }

    const status = data.approve ? "approved" : "rejected";
    const { data: updated, error: updateError } = await supabaseAdmin
      .from("deposits")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", deposit.id)
      .eq("status", "pending")
      .select("id");
    if (updateError) throw new Error(updateError.message);
    if (!updated?.length) return { ok: false, reason: "Deposit already reviewed" };

    if (data.approve) {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("balance")
        .eq("id", deposit.user_id)
        .maybeSingle();
      const balance = Number(profile?.balance ?? 0) + Number(deposit.amount);
      const { error: balanceError } = await supabaseAdmin
        .from("profiles")
        .update({ balance })
        .eq("id", deposit.user_id);
      if (balanceError) throw new Error(balanceError.message);

      const { error: ledgerError } = await supabaseAdmin.from("transactions").insert({
        user_id: deposit.user_id,
        type: "deposit",
        amount: deposit.amount,
        description: "Deposit approved",
        ref_id: deposit.id,
      });
      if (ledgerError) throw new Error(ledgerError.message);
    }

    return { ok: true, status };
  });
