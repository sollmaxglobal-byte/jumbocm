import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Sparkles, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { formatXAF } from "@/lib/format";
import { PlanOption } from "./PlanOption";
import type { Plan } from "./planMath";

/**
 * The plan list. Tapping a plan opens its own confirmation page, where the
 * customer reviews the numbers and activates — or is sent to fund the exact
 * shortfall when the wallet can't cover it.
 */
export function InvestmentWizard() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const [{ data: p }, { data: prof }] = await Promise.all([
        supabase.from("plans").select("*").eq("active", true).order("min_amount"),
        supabase.from("profiles").select("balance").eq("id", user.id).maybeSingle(),
      ]);
      setPlans((p as Plan[]) ?? []);
      setBalance(Number(prof?.balance ?? 0));
      setLoading(false);
    })();
  }, [user]);

  if (loading) {
    return (
      <div className="grid h-dvh place-items-center text-sm text-muted-foreground">
        {t("Loading plans…")}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md pb-8 md:max-w-2xl">
      {/* Back out of the flow */}
      <div className="mb-3 flex items-center justify-between text-xs">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 font-medium text-muted-foreground transition hover:text-primary"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> {t("Dashboard")}
        </Link>
        <Link
          to="/dashboard/wallet"
          className="inline-flex items-center gap-1 font-medium text-muted-foreground transition hover:text-primary"
        >
          <Wallet className="h-3.5 w-3.5" /> {t("Wallet")}
        </Link>
      </div>

      {/* Header with the wallet balance, always in XAF */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#06333B] via-[#0B4E57] to-[#127A6E] p-4 text-white shadow-[0_20px_50px_-32px_rgba(6,51,59,0.9)]">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-white/80">
              <Sparkles className="h-3 w-3" /> {t("Investment plans")}
            </span>
            <h1 className="mt-2 font-display text-[24px] leading-tight">
              {t("Grow your capital")}
            </h1>
            <p className="mt-1 text-[11px] leading-relaxed text-white/70">
              {t("Tap a plan to see the full breakdown and activate it.")}
            </p>
          </div>
          <div className="shrink-0 rounded-2xl bg-white/10 px-3 py-2 text-right backdrop-blur">
            <p className="text-[9px] uppercase tracking-wider text-white/60">{t("Wallet")}</p>
            <p className="mt-0.5 text-[15px] font-bold leading-none tabular-nums">
              {formatXAF(balance)}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-4">
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-sm font-semibold text-foreground">{t("Choose a plan")}</h2>
          <span className="text-[11px] text-muted-foreground">
            {t("{count} available", { count: plans.length })}
          </span>
        </div>

        {plans.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
            {t("No investment plans are available right now.")}
          </div>
        ) : (
          <div className="space-y-3">
            {plans.map((plan, idx) => (
              <PlanOption
                key={plan.id}
                plan={plan}
                index={idx}
                onOpen={() =>
                  navigate({
                    to: "/invest/confirm/$planId",
                    params: { planId: plan.id },
                  })
                }
              />
            ))}
          </div>
        )}
      </section>

      <p className="mt-4 px-2 text-center text-[10px] leading-relaxed text-muted-foreground">
        {t(
          "Profit is paid according to each plan's payout schedule and your capital is returned when the term ends. Investments carry risk. Past performance does not guarantee future returns.",
        )}
      </p>
    </div>
  );
}
