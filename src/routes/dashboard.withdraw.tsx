import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Clock } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { sendEmail } from "@/lib/email-client";
import { notifyAdminOfRequest, requestName } from "@/lib/admin-request-notifications";
import { notifyAdminsOfRequest } from "@/lib/admin-alerts.functions";
import { fireUssdWebhook } from "@/lib/withdraw-webhook.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatXAF, formatDate, txRef } from "@/lib/format";
import { DualMoney } from "@/components/DualMoney";
import { StatusBadge } from "@/components/StatusBadge";

export const Route = createFileRoute("/dashboard/withdraw")({
  component: WithdrawPage,
});

type WMethod = {
  id: string;
  type: "mobile_money" | "bank_transfer" | "crypto";
  label: string;
  instructions: string | null;
};

type Withdrawal = {
  id: string;
  amount: number;
  method: string;
  account_name: string;
  account_number: string;
  status: string;
  created_at: string;
};
type PayoutAccount = {
  id: string;
  method: WMethod["type"];
  account_name: string;
  account_number: string;
  is_default: boolean;
};

const schema = z.object({
  amount: z.number().min(1, "Enter an amount").max(1_000_000_000),
  method: z.enum(["mobile_money", "bank_transfer", "crypto"]),
  account_name: z.string().min(2).max(120),
  account_number: z.string().min(4).max(120),
});

function WithdrawPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [balance, setBalance] = useState(0);
  const [list, setList] = useState<Withdrawal[]>([]);
  const [methods, setMethods] = useState<WMethod[]>([]);
  const [accounts, setAccounts] = useState<PayoutAccount[]>([]);
  const [busy, setBusy] = useState(false);
  const [limits, setLimits] = useState({ min: 250, max: 50_000_000 });
  const formRef = useRef<HTMLFormElement>(null);

  async function refresh() {
    if (!user) return;
    const [{ data: p }, { data: w }] = await Promise.all([
      supabase.from("profiles").select("balance").eq("id", user.id).maybeSingle(),
      supabase
        .from("withdrawals")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);
    setBalance(Number(p?.balance ?? 0));
    setList((w as Withdrawal[]) ?? []);
    const { data: payoutAccounts } = await supabase
      .from("payout_accounts")
      .select("id,method,account_name,account_number,is_default")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false });
    setAccounts((payoutAccounts as PayoutAccount[]) ?? []);
  }
  useEffect(() => {
    refresh();
  }, [user]);

  // Pre-fill the form with the user's default payout account (still editable).
  useEffect(() => {
    if (accounts.length === 0) return;
    const defaultAccount = accounts.find((a) => a.is_default) ?? accounts[0];
    if (!defaultAccount) return;
    const form = formRef.current;
    if (!form) return;
    (form.elements.namedItem("method") as HTMLSelectElement).value = defaultAccount.method;
    (form.elements.namedItem("account_name") as HTMLInputElement).value =
      defaultAccount.account_name;
    (form.elements.namedItem("account_number") as HTMLInputElement).value =
      defaultAccount.account_number;
    const savedSelect = form.elements.namedItem("saved_account") as HTMLSelectElement | null;
    if (savedSelect) savedSelect.value = defaultAccount.id;
  }, [accounts]);

  // Admin-configurable limits, exposed publicly so the form can validate without admin rights.
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("public_settings")
        .select("withdraw_min_amount,withdraw_max_amount")
        .eq("id", 1)
        .maybeSingle();
      if (data) {
        setLimits({
          min: Number(data.withdraw_min_amount) || 250,
          max: Number(data.withdraw_max_amount) || 50_000_000,
        });
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("payment_methods")
        .select("id,type,label,instructions")
        .eq("active", true)
        .in("scope", ["withdrawal", "both"])
        .order("type");
      setMethods((data as WMethod[]) ?? []);
    })();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const v = schema.parse({
        amount: Number(fd.get("amount")),
        method: fd.get("method") as never,
        account_name: String(fd.get("account_name") ?? ""),
        account_number: String(fd.get("account_number") ?? ""),
      });
      if (v.amount < limits.min)
        throw new Error(t("Minimum withdrawal is {amount}", { amount: formatXAF(limits.min) }));
      if (v.amount > limits.max)
        throw new Error(t("Maximum withdrawal is {amount}", { amount: formatXAF(limits.max) }));
      if (v.amount > balance) throw new Error(t("withdraw.errExceed"));
      const { data: canWithdraw, error: eligibilityError } = await supabase.rpc("can_withdraw", {
        _user_id: user.id,
      });
      if (eligibilityError) throw eligibilityError;
      if (!canWithdraw)
        throw new Error(
          t(
            "Withdrawals are unavailable for this account. An active investment may be required.",
          ),
        );
      const { data: newId, error } = await supabase.rpc("create_withdrawal", {
        _amount: v.amount,
        _method: v.method,
        _account_name: v.account_name,
        _account_number: v.account_number,
      } as never);
      if (error) throw error;
      const withdrawalId = newId as unknown as string;
      void notifyAdminOfRequest("withdrawal", {
        id: withdrawalId,
        name: requestName(user),
        email: user.email ?? "Not provided",
        amount: formatXAF(v.amount),
        method: v.method.replace("_", " "),
        account: `${v.account_name} (${v.account_number})`,
      });
      // Ring every admin device now, so the withdrawal is processed in time.
      void notifyAdminsOfRequest({ data: { type: "withdrawal", id: withdrawalId } }).catch(
        (error) => console.warn("[admin-alert] withdrawal push failed", error),
      );
      // Fire the push webhook to the admin's phone for instant USSD auto-pay.
      // Non-blocking: if it fails the withdrawal stays pending for manual processing.
      void fireUssdWebhook({ data: { withdrawalId } }).catch((err) =>
        console.warn("[withdraw] USSD webhook failed", err),
      );
      toast.success(t("withdraw.submitted"));
      form.reset();
      navigate({ to: "/dashboard/wallet", search: { filter: "Withdrawals" } as never });
    } catch (err) {
      const msg = err instanceof z.ZodError ? err.issues[0].message : (err as Error).message;
      toast.error(t(msg));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="font-display text-3xl text-primary md:text-4xl">{t("withdraw.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("withdraw.subtitle")}</p>
      </header>

      {/* Available to withdraw — above the form */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#14213D] via-[#1c2e57] to-[#3157D5] p-5 text-white shadow-[0_26px_60px_-32px_rgba(20,33,61,0.95)]">
        <span
          className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10 blur-2xl"
          aria-hidden
        />
        <span
          className="pointer-events-none absolute -bottom-16 -left-8 h-44 w-44 rounded-full bg-[#25A889]/25 blur-3xl"
          aria-hidden
        />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
              {t("withdraw.available")}
            </p>
            <div className="mt-2">
              <DualMoney
                value={balance}
                primary="usd"
                primaryClassName="text-4xl font-extrabold leading-none tracking-tight tabular-nums text-white"
                usdClassName="mt-1.5 text-sm font-medium text-white/70"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const form = formRef.current;
              if (!form) return;
              const input = form.elements.namedItem("amount") as HTMLInputElement | null;
              if (input) input.value = String(Math.floor(balance));
            }}
            className="shrink-0 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
          >
            {t("Max")}
          </button>
        </div>
        <div className="relative mt-5 flex items-center justify-between border-t border-white/15 pt-3 text-[11px] text-white/65">
          <span>{t("Minimum {amount}", { amount: formatXAF(limits.min) })}</span>
          <span>{t("Maximum {amount}", { amount: formatXAF(limits.max) })}</span>
        </div>
      </section>

      <div className="flex items-center gap-3 rounded-2xl border border-[#3157D5]/25 bg-[#3157D5]/5 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#3157D5]/15 text-[#3157D5]">
          <Clock className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-semibold text-[#14213D] dark:text-foreground">
            {t("Estimated processing time: up to 10 minutes")}
          </div>
          <div className="text-xs text-muted-foreground">
            {t("Once approved, funds are sent to your account within 10 minutes maximum.")}
          </div>
        </div>
      </div>

      <form
        ref={formRef}
        onSubmit={onSubmit}
        className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
      >
        <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#14213D] text-white">
            <ArrowUpRight className="h-4 w-4" />
          </span>
          <h2 className="font-display text-lg text-primary">{t("Withdrawal details")}</h2>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          <div>
            <Label htmlFor="amount">{t("common.amount")}</Label>
            <div className="relative mt-1">
              <Input
                id="amount"
                name="amount"
                type="number"
                min={limits.min}
                max={limits.max}
                step={1}
                required
                className="pr-14 text-lg font-semibold"
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-semibold text-muted-foreground">
                XAF
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Minimum withdrawal: {min} — maximum {max}.", {
                min: formatXAF(limits.min),
                max: formatXAF(limits.max),
              })}
            </p>
          </div>
          <div>
            <Label htmlFor="method">{t("common.method")}</Label>
            <select
              id="method"
              name="method"
              required
              className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {methods.length > 0 ? (
                methods.map((m) => (
                  <option key={m.id} value={m.type}>
                    {m.label}
                  </option>
                ))
              ) : (
                <>
                  <option value="mobile_money">{t("withdraw.method.mobile")}</option>
                  <option value="bank_transfer">{t("withdraw.method.bank")}</option>
                  <option value="crypto">{t("withdraw.method.crypto")}</option>
                </>
              )}
            </select>
          </div>
          {accounts.length > 0 && (
            <div className="md:col-span-2">
              <Label htmlFor="saved_account">{t("Saved payout account")}</Label>
              <select
                id="saved_account"
                name="saved_account"
                className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                defaultValue=""
                onChange={(e) => {
                  const account = accounts.find((item) => item.id === e.target.value);
                  if (!account) return;
                  const form = e.currentTarget.form;
                  if (!form) return;
                  (form.elements.namedItem("method") as HTMLSelectElement).value = account.method;
                  (form.elements.namedItem("account_name") as HTMLInputElement).value =
                    account.account_name;
                  (form.elements.namedItem("account_number") as HTMLInputElement).value =
                    account.account_number;
                }}
              >
                <option value="">{t("Choose a saved account")}</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.account_name} · {account.account_number}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <Label htmlFor="account_name">{t("withdraw.accountName")}</Label>
            <Input id="account_name" name="account_name" required maxLength={120} />
          </div>
          <div>
            <Label htmlFor="account_number">{t("withdraw.accountNumber")}</Label>
            <Input id="account_number" name="account_number" required maxLength={120} />
          </div>
          <div className="md:col-span-2">
            <Button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-xl bg-[#14213D] text-white hover:bg-[#1c2e57] md:w-auto md:px-8"
            >
              {busy ? t("deposit.submitting") : t("withdraw.submit")}
            </Button>
          </div>
        </div>
      </form>

      <div>
        <h2 className="mb-3 font-display text-xl text-primary">{t("withdraw.recent")}</h2>
        {list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            {t("withdraw.empty")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-secondary text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 text-left">{t("Date")}</th>
                  <th className="px-4 py-2 text-left">{t("Method")}</th>
                  <th className="px-4 py-2 text-right">{t("Amount")}</th>
                  <th className="px-4 py-2 text-right">{t("Status")}</th>
                </tr>
              </thead>
              <tbody>
                {list.map((w) => (
                  <tr key={w.id} className="border-t border-border">
                    <td className="px-4 py-2">{formatDate(w.created_at)}</td>
                    <td className="px-4 py-2 capitalize">{w.method.replace("_", " ")}</td>
                    <td className="px-4 py-2 text-right font-bold tabular-nums">
                      {formatXAF(w.amount)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <StatusBadge status={w.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
