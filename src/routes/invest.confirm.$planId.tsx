import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ChevronLeft, Loader2, ShieldCheck, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { Button } from "@/components/ui/button";
import { formatUSD, formatXAF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dailyProfitFor, payoutLabel, type Plan } from "@/components/invest/planMath";

const searchSchema = z.object({ amount: z.coerce.number().optional() });

export const Route = createFileRoute("/invest/confirm/$planId")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Confirm your investment — JumboCM" },
      { name: "description", content: "Review and confirm your investment plan activation." },
      { property: "og:title", content: "Confirm your investment — JumboCM" },
      {
        property: "og:description",
        content: "Review and confirm your investment plan activation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfirmInvestment,
});

/**
 * The activation screen is a single, fixed screen: the plan numbers, the wallet
 * balance and the action all fit without scrolling, so nothing (and no floating
 * message) sits on top of the details while the customer decides.
 */
function ConfirmInvestment() {
  const { planId } = Route.useParams();
  const { amount: amountParam } = Route.useSearch();
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [balance, setBalance] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    (async () => {
      const [{ data: p }, { data: prof }] = await Promise.all([
        supabase.from("plans").select("*").eq("id", planId).maybeSingle(),
        supabase.from("profiles").select("balance").eq("id", user.id).maybeSingle(),
      ]);
      setPlan((p as Plan) ?? null);
      setBalance(Number(prof?.balance ?? 0));
      setReady(true);
    })();
  }, [user, loading, planId, navigate]);

  const [amountInput, setAmountInput] = useState<number | null>(null);

  useEffect(() => {
    if (plan && amountInput === null) {
      setAmountInput(
        plan.amount_type === "fixed"
          ? Number(plan.fixed_amount)
          : Number(amountParam ?? plan.min_amount),
      );
    }
  }, [plan, amountParam, amountInput]);

  const amount = plan
    ? plan.amount_type === "fixed"
      ? Number(plan.fixed_amount)
      : Number(amountInput ?? plan.min_amount)
    : 0;

  const dailyProfit = plan ? dailyProfitFor(plan, amount) : 0;
  const totalProfit = plan ? dailyProfit * plan.duration_days : 0;
  const totalReturn = amount + totalProfit;
  const shortfall = Math.max(1, amount - balance);

  /**
   * Wallet can't cover the amount: send the customer straight to the payment
   * page with the missing amount already filled in, and with this plan attached
   * so it activates as soon as the deposit is approved. The payment page opens on
   * the method picker, never on the amount keypad.
   */
  function activateOrDeposit() {
    if (!plan) return;
    if (insufficient) {
      navigate({
        to: "/dashboard/deposit",
        search: { amount: shortfall, plan: plan.id, need: amount },
      });
      return;
    }
    void confirm();
  }

  async function confirm() {
    if (!plan) return;
    setBusy(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any).rpc("activate_investment_v2", {
        _plan_id: plan.id,
        _amount: amount,
      });
      if (error) throw error;
      const res = data as { investment_id: string };
      navigate({ to: "/invest/success/$id", params: { id: res.investment_id } });
    } catch (err) {
      toast.error((err as Error).message ?? t("Could not activate the plan"));
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background p-6 text-center">
        <div>
          <h1 className="font-display text-2xl text-primary">{t("Plan not found")}</h1>
          <Button className="mt-4" onClick={() => navigate({ to: "/dashboard/invest" })}>
            {t("Back to plans")}
          </Button>
        </div>
      </div>
    );
  }

  const outOfRange =
    plan.amount_type !== "fixed" && (amount < plan.min_amount || amount > plan.max_amount);
  const insufficient = amount > balance;

  return (
    <div className="fixed inset-0 z-30 mx-auto flex w-full max-w-md flex-col overflow-hidden bg-background">
      {/* Header */}
      <div className="relative shrink-0 overflow-hidden bg-gradient-to-br from-[#06333B] via-[#0B4E57] to-[#127A6E] px-4 pb-3.5 pt-[calc(env(safe-area-inset-top)+0.6rem)] text-white">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-white/10 blur-3xl"
        />
        <div className="relative">
          <button
            type="button"
            onClick={() => navigate({ to: "/dashboard/invest" })}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-white/70 transition hover:text-white"
          >
            <ChevronLeft className="h-3 w-3" /> {t("Back to plans")}
          </button>
          <div className="mt-1.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/60">
                {t("Step 3 of 3 · Review")}
              </p>
              <h1 className="mt-0.5 truncate font-display text-[21px] leading-tight">
                {t("Confirm your investment")}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* Details — fits the screen; scrolls only on very short displays */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-2.5">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex items-center gap-2.5 border-b border-border bg-primary/[0.06] px-3.5 py-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-foreground">{plan.name}</p>
              {plan.description && (
                <p className="line-clamp-1 text-[10px] text-muted-foreground">{plan.description}</p>
              )}
            </div>
          </div>

          {plan.amount_type !== "fixed" && (
            <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2">
              <div className="min-w-0">
                <label
                  htmlFor="amount"
                  className="block text-[11px] font-medium text-muted-foreground"
                >
                  {t("Amount to invest")}
                </label>
                <p className="text-[9px] tabular-nums text-muted-foreground/80">
                  {formatXAF(plan.min_amount)} – {formatXAF(plan.max_amount)}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1 rounded-xl border border-border bg-secondary/40 px-2.5 py-1.5 focus-within:border-primary/60">
                <input
                  id="amount"
                  type="number"
                  inputMode="numeric"
                  step={500}
                  min={plan.min_amount}
                  max={plan.max_amount}
                  value={amountInput ?? plan.min_amount}
                  onChange={(e) => setAmountInput(Number(e.target.value))}
                  className="w-24 min-w-0 bg-transparent text-right text-lg font-bold tabular-nums text-foreground outline-none"
                />
                <span className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                  XAF
                </span>
              </div>
            </div>
          )}

          <div className="space-y-1.5 px-3.5 py-2.5">
            <div className="grid grid-cols-2 gap-x-3">
              <Stat label={t("Amount")} value={formatXAF(amount)} />
              <Stat label={t("Daily profit")} value={formatXAF(dailyProfit)} accent />
            </div>
            <Line
              label={t("Duration")}
              value={`${t("{days} days", { days: plan.duration_days })} · ${t(
                payoutLabel(plan.payout_frequency),
              )}`}
            />
            <Line
              label={t("Total profit ({days} days)", { days: plan.duration_days })}
              value={formatXAF(totalProfit)}
              accent
            />
          </div>

          <div className="flex items-end justify-between border-t border-dashed border-border px-3.5 py-2">
            <span className="text-[11px] text-muted-foreground">{t("Total back")}</span>
            <div className="text-right">
              <p className="text-[17px] font-bold leading-none tabular-nums text-foreground">
                {formatXAF(totalReturn)}
              </p>
              <p className="mt-0.5 text-[9px] tabular-nums text-muted-foreground">
                ≈ {formatUSD(totalReturn)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border px-3.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Wallet className="h-3 w-3" /> {t("Wallet balance")}
            </span>
            <span
              className={cn(
                "text-[11px] font-semibold tabular-nums",
                insufficient ? "text-warning" : "text-foreground",
              )}
            >
              {formatXAF(balance)}
            </span>
          </div>
        </div>

        {insufficient && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] leading-snug">
            <p className="font-semibold text-warning">{t("Insufficient wallet balance")}</p>
            <p className="mt-0.5 text-muted-foreground">
              {t("You need {amount} more to activate this plan.", {
                amount: formatXAF(shortfall),
              })}{" "}
              {t("Continue to pay it now — the plan activates as soon as the payment is approved.")}
            </p>
          </div>
        )}
      </div>

      {/* Action */}
      <div className="flex shrink-0 gap-2 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-1">
        <Button
          variant="outline"
          className="h-11 rounded-2xl px-4"
          onClick={() => navigate({ to: "/dashboard/invest" })}
        >
          {t("Cancel")}
        </Button>
        <Button
          onClick={activateOrDeposit}
          disabled={busy || outOfRange}
          className="h-11 flex-1 rounded-2xl text-[13px] font-semibold"
        >
          {busy ? (
            <>
              <Loader2 className="mr-1 h-4 w-4 animate-spin" /> {t("Processing…")}
            </>
          ) : insufficient ? (
            t("Pay {amount} & activate", { amount: formatXAF(shortfall) })
          ) : (
            t("Confirm investment")
          )}
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 truncate text-[12.5px] font-semibold tabular-nums",
          accent ? "text-success" : "text-foreground",
        )}
      >
        {value}
      </p>
    </div>
  );
}

function Line({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-right text-[12.5px] font-semibold tabular-nums",
          accent ? "text-success" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}
