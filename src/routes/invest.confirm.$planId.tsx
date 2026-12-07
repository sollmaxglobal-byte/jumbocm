import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  Loader2,
  Lock,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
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

function formatDate(d: Date) {
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/**
 * Full-screen review step. Every plan figure, the term and its validity are laid
 * out in normal document flow, and the action bar is pinned to the bottom of the
 * viewport with the page padded beneath it — so no button or message ever sits on
 * top of the details while the customer decides.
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

  const startDate = new Date();
  const maturityDate = plan
    ? new Date(startDate.getTime() + plan.duration_days * 24 * 60 * 60 * 1000)
    : startDate;

  /**
   * Wallet can't cover the amount: send the customer straight to the payment
   * page with the missing amount already filled in, and with this plan attached
   * so it activates as soon as the deposit is approved.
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
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6 text-center">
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
    <div className="min-h-dvh bg-background">
      {/* App bar */}
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-2 px-3">
          <button
            type="button"
            aria-label={t("Back to plans")}
            onClick={() => navigate({ to: "/dashboard/invest" })}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-secondary"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {t("Step 3 of 3 · Review")}
            </p>
            <h1 className="truncate text-[15px] font-semibold leading-tight text-foreground">
              {t("Confirm your investment")}
            </h1>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[10px] font-semibold text-success">
            <Lock className="h-3 w-3" /> {t("Secure")}
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md space-y-3 px-4 pb-40 pt-3">
        {/* Plan hero */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06333B] via-[#0B4E57] to-[#127A6E] p-4 text-white shadow-[0_20px_50px_-32px_rgba(6,51,59,0.9)]">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-white/10 blur-3xl"
          />
          <div className="relative flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/80">
                <ShieldCheck className="h-3 w-3" /> {t("Investment plan")}
              </span>
              <h2 className="mt-2 font-display text-[24px] leading-tight">{plan.name}</h2>
              {plan.description && (
                <p className="mt-1.5 text-[12px] leading-relaxed text-white/75">
                  {plan.description}
                </p>
              )}
            </div>
            <div className="shrink-0 rounded-2xl bg-white/10 px-3 py-2 text-right backdrop-blur">
              <p className="text-[9px] uppercase tracking-wider text-white/60">
                {t("Daily profit")}
              </p>
              <p className="mt-0.5 text-[15px] font-bold leading-none tabular-nums text-[#C9F158]">
                {formatXAF(dailyProfit)}
              </p>
              <p className="mt-1 text-[9px] text-white/55">
                {plan.profit_type === "percent"
                  ? `${Number(plan.daily_roi_percent)}% ${t("per day")}`
                  : t("per day")}
              </p>
            </div>
          </div>

          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white/10 px-3 py-2.5">
              <p className="text-[9px] uppercase tracking-wider text-white/60">{t("You invest")}</p>
              <p className="mt-1 text-[15px] font-bold leading-none tabular-nums">
                {formatXAF(amount)}
              </p>
              <p className="mt-1 text-[9px] tabular-nums text-white/55">≈ {formatUSD(amount)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 px-3 py-2.5">
              <p className="text-[9px] uppercase tracking-wider text-white/60">
                {t("Total profit")}
              </p>
              <p className="mt-1 text-[15px] font-bold leading-none tabular-nums text-[#C9F158]">
                {formatXAF(totalProfit)}
              </p>
              <p className="mt-1 text-[9px] text-white/55">
                {t("over {days} days", { days: plan.duration_days })}
              </p>
            </div>
          </div>
        </section>

        {/* Amount */}
        {plan.amount_type !== "fixed" ? (
          <section className="rounded-3xl border border-border bg-card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="amount" className="text-[13px] font-semibold text-foreground">
                {t("Amount to invest")}
              </label>
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {formatXAF(plan.min_amount)} – {formatXAF(plan.max_amount)}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-2 rounded-2xl border border-border bg-secondary/40 px-3 py-2 focus-within:border-primary/60">
              <input
                id="amount"
                type="number"
                inputMode="numeric"
                step={500}
                min={plan.min_amount}
                max={plan.max_amount}
                value={amountInput ?? plan.min_amount}
                onChange={(e) => setAmountInput(Number(e.target.value))}
                className="min-w-0 flex-1 bg-transparent text-[22px] font-bold tabular-nums text-foreground outline-none"
              />
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                XAF
              </span>
            </div>
            {outOfRange && (
              <p className="mt-2 text-[11px] font-medium text-destructive">
                {t("Enter an amount between {min} and {max}.", {
                  min: formatXAF(plan.min_amount),
                  max: formatXAF(plan.max_amount),
                })}
              </p>
            )}
          </section>
        ) : (
          <section className="flex items-center justify-between rounded-3xl border border-border bg-card px-4 py-3">
            <div>
              <p className="text-[13px] font-semibold text-foreground">{t("Amount to invest")}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{t("Fixed plan amount")}</p>
            </div>
            <p className="text-[16px] font-bold tabular-nums text-foreground">{formatXAF(amount)}</p>
          </section>
        )}

        {/* Plan details */}
        <section className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <TrendingUp className="h-4 w-4 text-primary" />
            <h3 className="text-[13px] font-semibold text-foreground">{t("Plan details")}</h3>
          </div>
          <dl className="divide-y divide-border/70 px-4">
            <Row label={t("Daily profit")} value={formatXAF(dailyProfit)} accent />
            <Row label={t("Payout schedule")} value={t(payoutLabel(plan.payout_frequency))} />
            <Row
              label={t("Duration")}
              value={t("{days} days", { days: plan.duration_days })}
            />
            <Row
              label={t("Total profit ({days} days)", { days: plan.duration_days })}
              value={formatXAF(totalProfit)}
              accent
            />
            <Row label={t("Capital returned at expiry")} value={formatXAF(amount)} />
            <Row label={t("Total back at maturity")} value={formatXAF(totalReturn)} strong />
          </dl>
        </section>

        {/* Validity */}
        <section className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <CalendarClock className="h-4 w-4 text-primary" />
            <h3 className="text-[13px] font-semibold text-foreground">{t("Validity")}</h3>
          </div>
          <dl className="divide-y divide-border/70 px-4">
            <Row label={t("Starts")} value={formatDate(startDate)} />
            <Row label={t("Matures")} value={formatDate(maturityDate)} />
            <Row label={t("Term")} value={t("{days} days", { days: plan.duration_days })} />
          </dl>
          <p className="flex items-start gap-1.5 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
            <CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            {t(
              "Profit is credited on the payout schedule above for {days} days. Your capital returns to your wallet when the plan matures.",
              { days: plan.duration_days },
            )}
          </p>
        </section>

        {/* Wallet */}
        <section
          className={cn(
            "rounded-3xl border p-4",
            insufficient ? "border-warning/40 bg-warning/[0.07]" : "border-border bg-card",
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground">
              <Wallet className="h-3.5 w-3.5" /> {t("Wallet balance")}
            </span>
            <span
              className={cn(
                "text-[14px] font-bold tabular-nums",
                insufficient ? "text-warning" : "text-foreground",
              )}
            >
              {formatXAF(balance)}
            </span>
          </div>
          {insufficient && (
            <div className="mt-2.5 border-t border-warning/25 pt-2.5">
              <p className="text-[12px] font-semibold text-warning">
                {t("You need {amount} more", { amount: formatXAF(shortfall) })}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {t(
                  "Pay the difference now and this plan activates automatically once your deposit is approved.",
                )}
              </p>
            </div>
          )}
        </section>

        <p className="px-2 pb-1 text-center text-[10px] leading-relaxed text-muted-foreground">
          {t(
            "Investments carry risk. Projected profit depends on the plan's daily rate and term. Past performance does not guarantee future returns.",
          )}
        </p>
      </main>

      {/* Pinned action — the page is padded beneath it, so it never covers details */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <div className="mx-auto w-full max-w-md px-4 py-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">{t("Total back at maturity")}</span>
            <span className="text-[13px] font-bold tabular-nums text-foreground">
              {formatXAF(totalReturn)}
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-12 rounded-2xl px-4 text-[13px] font-semibold"
              onClick={() => navigate({ to: "/dashboard/invest" })}
            >
              {t("Cancel")}
            </Button>
            <Button
              onClick={activateOrDeposit}
              disabled={busy || outOfRange}
              className="h-12 flex-1 rounded-2xl text-[13px] font-semibold"
            >
              {busy ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> {t("Processing…")}
                </>
              ) : insufficient ? (
                <>
                  {t("Pay {amount} & activate", { amount: formatXAF(shortfall) })}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </>
              ) : (
                <>
                  {t("Confirm investment")}
                  <ArrowRight className="ml-1.5 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
  accent,
  strong,
}: {
  label: string;
  value: string;
  accent?: boolean;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="text-[12px] text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "text-right text-[13px] font-semibold tabular-nums",
          accent ? "text-success" : "text-foreground",
          strong && "text-[14px] font-bold",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
