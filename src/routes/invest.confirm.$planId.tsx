import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowRight,
  CalendarClock,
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
      { title: "Activate your plan — JumboCM" },
      { name: "description", content: "Review and activate your investment plan." },
      { property: "og:title", content: "Activate your plan — JumboCM" },
      { property: "og:description", content: "Review and activate your investment plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ActivatePlan,
});

function shortDate(d: Date) {
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/**
 * One screen, no scrolling: the plan, its figures and the term all fit above a
 * fixed action bar, so the customer decides without hunting through a page.
 */
function ActivatePlan() {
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

  // Opening a different plan starts from that plan's own amount.
  useEffect(() => {
    setAmountInput(null);
  }, [planId]);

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
  const insufficient = amount > balance;

  const start = new Date();
  const maturity = plan
    ? new Date(start.getTime() + plan.duration_days * 24 * 60 * 60 * 1000)
    : start;

  /**
   * Wallet can't cover the amount: send the customer straight to the payment
   * method picker with the missing amount filled in, and keep this plan attached
   * so it activates as soon as that deposit is approved.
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

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      {/* App bar */}
      <header className="shrink-0 border-b border-border/60 px-3 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-12 w-full max-w-md items-center gap-1.5">
          <button
            type="button"
            aria-label={t("Back to plans")}
            onClick={() => navigate({ to: "/dashboard/invest" })}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-secondary"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              {t("Step 3 of 3")}
            </p>
            <h1 className="truncate text-[15px] font-semibold leading-tight text-foreground">
              {t("Activate plan")}
            </h1>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[10px] font-semibold text-success">
            <Lock className="h-3 w-3" /> {t("Secure")}
          </span>
        </div>
      </header>

      {/* Everything fits; only a very short display ever needs to scroll */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-md space-y-2.5 px-4 py-2.5">
          {/* Plan summary */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#06333B] via-[#0B4E57] to-[#127A6E] p-3.5 text-white">
            <span
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-14 h-32 w-32 rounded-full bg-white/10 blur-3xl"
            />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-white/75">
                  <ShieldCheck className="h-2.5 w-2.5" /> {t("Plan")}
                </span>
                <h2 className="mt-1.5 truncate font-display text-[21px] leading-tight">
                  {plan.name}
                </h2>
                <p className="mt-0.5 text-[10px] text-white/60">
                  {t("{days} days", { days: plan.duration_days })} ·{" "}
                  {t(payoutLabel(plan.payout_frequency))}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[8px] uppercase tracking-wider text-white/55">
                  {t("Daily profit")}
                </p>
                <p className="mt-0.5 text-[17px] font-bold leading-none tabular-nums text-[#C9F158]">
                  {formatXAF(dailyProfit)}
                </p>
                <p className="mt-1 text-[8px] text-white/50">
                  {plan.profit_type === "percent"
                    ? `${Number(plan.daily_roi_percent)}% ${t("per day")}`
                    : t("per day")}
                </p>
              </div>
            </div>

            <div className="relative mt-2.5 grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5">
              <div>
                <p className="text-[8px] uppercase tracking-wider text-white/55">
                  {t("You invest")}
                </p>
                <p className="mt-0.5 text-[14px] font-bold leading-none tabular-nums">
                  {formatXAF(amount)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[8px] uppercase tracking-wider text-white/55">
                  {t("Total profit")}
                </p>
                <p className="mt-0.5 text-[14px] font-bold leading-none tabular-nums text-[#C9F158]">
                  {formatXAF(totalProfit)}
                </p>
              </div>
            </div>
          </section>

          {/* Amount */}
          {plan.amount_type !== "fixed" ? (
            <section className="rounded-2xl border border-border bg-card px-3.5 py-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="amount" className="text-[11px] font-medium text-muted-foreground">
                  {t("Amount to invest")}
                </label>
                <span className="text-[9px] tabular-nums text-muted-foreground/80">
                  {formatXAF(plan.min_amount)} – {formatXAF(plan.max_amount)}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-2.5 py-1.5 focus-within:border-primary/60">
                <input
                  id="amount"
                  type="number"
                  inputMode="numeric"
                  step={500}
                  min={plan.min_amount}
                  max={plan.max_amount}
                  value={amountInput ?? plan.min_amount}
                  onChange={(e) => setAmountInput(Number(e.target.value))}
                  className="min-w-0 flex-1 bg-transparent text-[18px] font-bold tabular-nums text-foreground outline-none"
                />
                <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                  XAF
                </span>
              </div>
              {outOfRange && (
                <p className="mt-1 text-[10px] font-medium text-destructive">
                  {t("Between {min} and {max}.", {
                    min: formatXAF(plan.min_amount),
                    max: formatXAF(plan.max_amount),
                  })}
                </p>
              )}
            </section>
          ) : (
            <section className="flex items-center justify-between rounded-2xl border border-border bg-card px-3.5 py-2.5">
              <span className="text-[11px] font-medium text-muted-foreground">
                {t("Amount to invest")}
              </span>
              <span className="text-[14px] font-bold tabular-nums text-foreground">
                {formatXAF(amount)}
              </span>
            </section>
          )}

          {/* Plan details — every figure, in a compact grid */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center gap-1.5 border-b border-border px-3.5 py-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-foreground">
                {t("Plan details")}
              </h3>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-3.5 py-2">
              <Tile label={t("Daily profit")} value={formatXAF(dailyProfit)} accent />
              <Tile
                label={t("Payout")}
                value={t(payoutLabel(plan.payout_frequency))}
                align="right"
              />
              <Tile label={t("Duration")} value={t("{days} days", { days: plan.duration_days })} />
              <Tile
                label={t("Total profit")}
                value={formatXAF(totalProfit)}
                accent
                align="right"
              />
              <Tile label={t("Capital at expiry")} value={formatXAF(amount)} />
              <Tile
                label={t("Total back")}
                value={formatXAF(totalReturn)}
                strong
                align="right"
              />
            </dl>
          </section>

          {/* Validity */}
          <section className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3.5 py-2.5">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10">
              <CalendarClock className="h-3.5 w-3.5 text-primary" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("Validity")}
              </p>
              <p className="truncate text-[11.5px] font-semibold text-foreground">
                {shortDate(start)} – {maturity.toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[8px] uppercase tracking-wider text-muted-foreground">
                {t("Term")}
              </p>
              <p className="text-[11.5px] font-semibold tabular-nums text-foreground">
                {t("{days} days", { days: plan.duration_days })}
              </p>
            </div>
          </section>

          {/* Wallet */}
          <section
            className={cn(
              "rounded-2xl border px-3.5 py-2",
              insufficient ? "border-warning/40 bg-warning/[0.07]" : "border-border bg-card",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <Wallet className="h-3.5 w-3.5" /> {t("Wallet")}
              </span>
              <span
                className={cn(
                  "text-[12.5px] font-bold tabular-nums",
                  insufficient ? "text-warning" : "text-foreground",
                )}
              >
                {insufficient
                  ? t("{amount} short", { amount: formatXAF(shortfall) })
                  : formatXAF(balance)}
              </span>
            </div>
            {insufficient && (
              <p className="mt-1 text-[10px] leading-snug text-muted-foreground">
                {t(
                  "Pay the difference now — the plan activates automatically once your deposit is approved.",
                )}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Action bar */}
      <div className="shrink-0 border-t border-border/60 bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <span className="text-[10px] text-muted-foreground">{t("Total back")}</span>
            <span className="text-[12px] font-bold tabular-nums text-foreground">
              {formatXAF(totalReturn)}
              <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                ≈ {formatUSD(totalReturn)}
              </span>
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-11 rounded-2xl px-4 text-[12px] font-semibold"
              onClick={() => navigate({ to: "/dashboard/invest" })}
            >
              {t("Cancel")}
            </Button>
            <Button
              onClick={activateOrDeposit}
              disabled={busy || outOfRange}
              className="h-11 flex-1 rounded-2xl text-[12.5px] font-semibold"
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
                  {t("Activate plan")}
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

function Tile({
  label,
  value,
  accent,
  strong,
  align,
}: {
  label: string;
  value: string;
  accent?: boolean;
  strong?: boolean;
  align?: "right";
}) {
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <dt className="truncate text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd
        className={cn(
          "mt-0.5 truncate text-[12px] font-semibold tabular-nums",
          accent ? "text-success" : "text-foreground",
          strong && "text-[13px] font-bold",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
