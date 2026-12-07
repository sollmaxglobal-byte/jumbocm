import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, RotateCcw, ShieldCheck, TrendingUp } from "lucide-react";
import { formatXAF } from "@/lib/format";
import { useI18n } from "@/hooks/useI18n";
import { cn } from "@/lib/utils";
import { payoutLabel, type Plan } from "./planMath";

/**
 * One investment plan, laid out the way a customer compares them: what it costs,
 * what it pays, how long it runs, and that the capital comes back at expiry.
 * Everything is in XAF — the USD conversion only appears on the confirmation
 * step, before activation.
 */
export function PlanOption({
  plan,
  index,
  onOpen,
}: {
  plan: Plan;
  index: number;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const popular = plan.name === "Growth Plan";
  const dailyRate =
    plan.profit_type === "percent"
      ? `${Number(plan.daily_roi_percent)}%`
      : formatXAF(plan.fixed_daily_profit);
  const totalProfit =
    plan.profit_type === "percent"
      ? `${Math.round(Number(plan.daily_roi_percent) * Number(plan.duration_days) * 10) / 10}%`
      : formatXAF(Number(plan.fixed_daily_profit) * Number(plan.duration_days));
  const amountLabel =
    plan.amount_type === "fixed"
      ? formatXAF(plan.fixed_amount)
      : `${formatXAF(plan.min_amount)} – ${formatXAF(plan.max_amount)}`;

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.25 }}
      className={cn(
        "group relative w-full overflow-hidden rounded-3xl border border-border bg-card p-4 text-left transition",
        "hover:border-primary/50 hover:shadow-[0_18px_40px_-30px_rgba(11,59,69,0.8)] active:scale-[0.995]",
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-12 h-28 w-28 rounded-full bg-primary/[0.06] blur-2xl"
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-[15px] font-semibold text-foreground">{plan.name}</h3>
            {popular && (
              <span className="shrink-0 rounded-full bg-gold/15 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-accent">
                {t("Popular")}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">
            {t("{days} days", { days: plan.duration_days })} ·{" "}
            {t(payoutLabel(plan.payout_frequency))} {t("payout")}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[19px] font-bold leading-none tabular-nums text-success">
            {dailyRate}
          </p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {t("per day")}
          </p>
        </div>
      </div>

      <dl className="relative mt-3 grid grid-cols-3 gap-2">
        <Stat
          icon={TrendingUp}
          label={t("Amount")}
          value={amountLabel}
          hint={plan.amount_type === "fixed" ? t("fixed") : t("range")}
        />
        <Stat
          icon={ShieldCheck}
          label={t("Total profit")}
          value={totalProfit}
          hint={t("over {days} days", { days: plan.duration_days })}
          accent
        />
        <Stat
          icon={CalendarDays}
          label={t("Duration")}
          value={t("{days} days", { days: plan.duration_days })}
          hint={t("term")}
        />
      </dl>

      <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-dashed border-border pt-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-foreground/70">
          <RotateCcw className="h-3.5 w-3.5 text-success" />
          {t("Capital returned at expiry")}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
          {t("Activate plan")} <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </motion.button>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  accent,
}: {
  icon: typeof TrendingUp;
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-2xl bg-secondary/50 px-2.5 py-2">
      <dt className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3 w-3" /> {label}
      </dt>
      <dd
        className={cn(
          "mt-1 text-[11px] font-bold leading-tight tabular-nums",
          accent ? "text-success" : "text-foreground",
        )}
      >
        {value}
      </dd>
      {hint && <p className="text-[9px] leading-tight text-muted-foreground">{hint}</p>}
    </div>
  );
}
