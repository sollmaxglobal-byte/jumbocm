import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Copy,
  Gift,
  Headphones,
  PieChart,
  Star,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { DashboardBottomNav } from "@/components/DashboardBottomNav";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { formatUSD, formatXAF, XAF_PER_USD } from "@/lib/format";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({
    meta: [
      { title: "Account overview — JumboCM" },
      { name: "description", content: "View your JumboCM balance, profit and active investments." },
      { property: "og:title", content: "Account overview — JumboCM" },
      { property: "og:description", content: "Your secure JumboCM account overview." },
      { property: "og:type", content: "website" },
      { property: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardHome,
});

type Profile = {
  full_name: string | null;
  phone: string | null;
  balance: number;
  referral_code: string | null;
  referral_earnings: number | null;
};

const DIAL_FLAGS: Record<string, string> = {
  "237": "🇨🇲",
  "225": "🇨🇮",
  "221": "🇸🇳",
  "241": "🇬🇦",
  "242": "🇨🇬",
  "243": "🇨🇩",
  "235": "🇹🇩",
  "236": "🇨🇫",
  "240": "🇬🇶",
  "229": "🇧🇯",
  "228": "🇹🇬",
  "226": "🇧🇫",
  "223": "🇲🇱",
  "227": "🇳🇪",
  "234": "🇳🇬",
  "233": "🇬🇭",
  "254": "🇰🇪",
  "27": "🇿🇦",
  "33": "🇫🇷",
  "44": "🇬🇧",
  "49": "🇩🇪",
  "1": "🇺🇸",
};

function countryFlag(phone?: string | null) {
  const digits = (phone ?? "").replace(/\D/g, "");
  const code = Object.keys(DIAL_FLAGS)
    .sort((a, b) => b.length - a.length)
    .find((c) => digits.startsWith(c));
  if (code) return DIAL_FLAGS[code];
  // Numbers saved without a dial code default to the app's home market.
  return digits ? "🇨🇲" : "";
}

type ActiveInvestment = {
  id: string;
  amount: number;
  total_earned: number;
  start_date: string;
  end_date: string;
  is_paused: boolean;
  plans: { name: string; payout_frequency: string | null } | null;
};

/* Warm, friendly app palette — leafy green, terracotta, amber on cream. */
const GREEN = "#3e7a4f";
const TERRACOTTA = "#c2622f";
const AMBER = "#c98a2e";

function DashboardHome() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [investments, setInvestments] = useState<ActiveInvestment[]>([]);
  const [totalWithdrawn, setTotalWithdrawn] = useState(0);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      const [{ data: p }, { data: inv }, { data: wd }] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name,phone,balance,referral_code,referral_earnings")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("investments")
          .select(
            "id,amount,total_earned,start_date,end_date,is_paused,plans(name,payout_frequency)",
          )
          .eq("user_id", user.id)
          .eq("status", "active")
          .order("end_date"),
        supabase
          .from("withdrawals")
          .select("amount,status")
          .eq("user_id", user.id)
          .in("status", ["approved", "paid"]),
      ]);
      setProfile(p as Profile | null);
      setInvestments((inv as unknown as ActiveInvestment[]) ?? []);
      setTotalWithdrawn(
        ((wd as { amount: number }[] | null) ?? []).reduce(
          (sum, item) => sum + Number(item.amount),
          0,
        ),
      );
    })();
  }, [user]);

  const balance = Number(profile?.balance ?? 0);
  const profit = useMemo(
    () => investments.reduce((sum, item) => sum + Number(item.total_earned), 0),
    [investments],
  );
  const invested = useMemo(
    () => investments.reduce((sum, item) => sum + Number(item.amount), 0),
    [investments],
  );
  const firstName = (profile?.full_name ?? t("home.investor")).split(" ")[0];
  const flag = countryFlag(profile?.phone);
  const growth = invested > 0 ? (profit / invested) * 100 : 0;

  const portfolioTotal = balance + profit + totalWithdrawn;
  const share = (value: number) => (portfolioTotal > 0 ? (value / portfolioTotal) * 100 : 0);
  const balanceShare = share(balance);
  const profitShare = share(profit);
  const donut =
    portfolioTotal > 0
      ? `conic-gradient(${GREEN} 0% ${balanceShare}%, ${TERRACOTTA} ${balanceShare}% ${balanceShare + profitShare}%, ${AMBER} ${balanceShare + profitShare}% 100%)`
      : `conic-gradient(${GREEN} 0% 100%)`;

  const copyBalance = async () => {
    await navigator.clipboard.writeText(formatXAF(balance));
    toast.success(t("Balance copied"));
  };

  return (
    <motion.div
      className="app-shell min-h-screen bg-app-cream pb-28 text-app-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="mx-auto max-w-md space-y-4 px-4 pb-4 pt-[calc(env(safe-area-inset-top)+0.9rem)]">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-app-ink-soft">
              {t("Welcome back,")}
            </p>
            <p className="truncate text-[22px] font-bold tracking-tight text-app-ink">
              {firstName}
              {flag && <span className="ml-2">{flag}</span>}
            </p>
          </div>
          <Link
            to="/dashboard/profile"
            aria-label={t("Profile")}
            className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#d2743d] to-[#a94f22] text-base font-bold text-[#fff8ee] ring-2 ring-[#c2622f]/25 transition active:scale-95"
          >
            {firstName.charAt(0).toUpperCase()}
            <span className="absolute -bottom-0.5 -right-0.5 grid h-4.5 w-4.5 place-items-center rounded-full bg-app-cream">
              <Star className="h-3 w-3 fill-[#c2622f] text-[#c2622f]" />
            </span>
          </Link>
        </header>

        {/* Balance hero */}
        <section className="relative overflow-hidden rounded-[28px] border border-[#2f6040]/30 bg-gradient-to-br from-[#3e7a4f] via-[#356945] to-[#26523a] p-5 shadow-[0_24px_48px_-26px_rgba(38,82,58,0.85)]">
          <span
            className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full bg-[#f3e6c8]/15 blur-3xl"
            aria-hidden
          />
          <span
            className="pointer-events-none absolute -bottom-20 left-8 h-40 w-40 rounded-full bg-[#c2622f]/25 blur-3xl"
            aria-hidden
          />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#fff9ef]/70">
                {t("Total Available Balance")}
              </p>
              <p className="mt-2 text-[clamp(26px,7.5vw,36px)] font-bold leading-none tracking-tight text-[#fffdf7] tabular-nums">
                {formatUSD(balance)}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <span className="text-xs font-medium text-[#fff9ef]/70 tabular-nums">
                  {formatXAF(balance)}
                </span>
                <button
                  type="button"
                  onClick={copyBalance}
                  aria-label={t("Copy balance")}
                  className="grid h-7 w-7 place-items-center rounded-full text-[#fff9ef]/60 transition hover:bg-white/10 hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="mt-3.5 inline-flex rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-[#fffdf7] ring-1 ring-inset ring-white/25">
                1 USD = {formatXAF(XAF_PER_USD)}
              </span>
            </div>
            <div className="relative w-[124px] shrink-0 pt-1 sm:w-[138px]">
              <GrowthChart />
              <span className="absolute -bottom-1 right-0 inline-flex items-center gap-0.5 rounded-full bg-[#fff9ef]/20 px-2 py-0.5 text-[10px] font-bold text-[#fffdf7] ring-1 ring-inset ring-white/25">
                <TrendingUp className="h-3 w-3" /> +{growth.toFixed(1)}%
              </span>
            </div>
          </div>
        </section>

        {/* Quick actions */}
        <section className="grid grid-cols-4 gap-2.5">
          <QuickAction
            to="/dashboard/deposit"
            label={t("Deposit")}
            icon={ArrowDownLeft}
            tone="leaf"
          />
          <QuickAction
            to="/dashboard/withdraw"
            label={t("Withdraw")}
            icon={ArrowUpRight}
            tone="terra"
          />
          <QuickAction to="/dashboard/refer" label={t("Refer & Earn")} icon={Gift} tone="amber" />
          <QuickAction to="/contact" label={t("Support")} icon={Headphones} tone="ink" />
        </section>

        {/* Money summary */}
        <section className="grid grid-cols-2 gap-3">
          <SummaryCard
            to="/dashboard/invest"
            label={t("Total Profit")}
            value={profit}
            tone="leaf"
            icon={TrendingUp}
          />
          <SummaryCard
            to="/dashboard/invest"
            label={t("Active Portfolio")}
            value={invested}
            tone="terra"
            icon={PieChart}
          />
        </section>

        {/* Withdrawal info */}
        <section className="app-card grid grid-cols-2 gap-3 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#3e7a4f]/12 text-[#3e7a4f]">
              <Wallet className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-app-ink-soft">{t("Total Withdrawn")}</p>
              <p className="text-sm font-bold text-app-ink tabular-nums">
                {formatUSD(totalWithdrawn)}
              </p>
              <p className="text-[10px] text-app-ink-soft tabular-nums">
                ≈ {formatXAF(totalWithdrawn)}
              </p>
            </div>
          </div>
          <div className="min-w-0 border-l border-app-line pl-3">
            <p className="text-[10px] font-medium text-app-ink-soft">
              {t("Available to Withdraw")}
            </p>
            <p className="text-sm font-bold text-app-ink tabular-nums">{formatUSD(balance)}</p>
            <p className="text-[10px] text-app-ink-soft tabular-nums">≈ {formatXAF(balance)}</p>
          </div>
        </section>

        {/* Portfolio overview */}
        <section className="app-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-app-ink">{t("Portfolio Overview")}</h2>
            <Link
              to="/dashboard/wallet"
              className="flex items-center gap-0.5 text-[11px] font-bold text-[#c2622f]"
            >
              {t("View Details")} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div
              className="relative grid h-28 w-28 shrink-0 place-items-center rounded-full"
              style={{ background: donut }}
            >
              <div className="grid h-[86px] w-[86px] place-items-center rounded-full bg-[#fffdf8]">
                <div className="text-center">
                  <p className="text-lg font-bold leading-none text-app-ink">100%</p>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.12em] text-app-ink-soft">
                    {t("Portfolio")}
                  </p>
                </div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2.5">
              <LegendRow color={GREEN} label={t("Available Balance")} value={balance} />
              <LegendRow color={TERRACOTTA} label={t("Total Profit")} value={profit} />
              <LegendRow color={AMBER} label={t("Withdrawn")} value={totalWithdrawn} />
            </ul>
          </div>
        </section>

        <RecentActivityCard />
      </div>

      <DashboardBottomNav />
    </motion.div>
  );
}

function QuickAction({
  to,
  label,
  icon: Icon,
  tone,
}: {
  to: string;
  label: string;
  icon: typeof ArrowDownLeft;
  tone: "leaf" | "terra" | "amber" | "ink";
}) {
  const tones: Record<string, string> = {
    leaf: "bg-[#3e7a4f]/12 text-[#3e7a4f]",
    terra: "bg-[#c2622f]/12 text-[#c2622f]",
    amber: "bg-[#c98a2e]/16 text-[#a9701c]",
    ink: "bg-[#211c18]/8 text-[#211c18]",
  };
  return (
    <Link
      to={to as never}
      className="app-card flex flex-col items-center gap-2 rounded-2xl px-1 py-3 transition active:scale-[0.97]"
    >
      <span className={`grid h-11 w-11 place-items-center rounded-full ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span className="text-center text-[10px] font-semibold leading-tight text-app-ink">
        {label}
      </span>
    </Link>
  );
}

function SummaryCard({
  to,
  label,
  value,
  tone,
  icon: Icon,
}: {
  to: string;
  label: string;
  value: number;
  tone: "leaf" | "terra";
  icon: typeof TrendingUp;
}) {
  const leaf = tone === "leaf";
  return (
    <Link
      to={to as never}
      className={`relative overflow-hidden rounded-2xl border bg-[#fffdf8] p-4 shadow-[0_18px_38px_-32px_rgba(33,28,24,0.55)] transition active:scale-[0.99] ${
        leaf ? "border-[#3e7a4f]/25" : "border-[#c2622f]/25"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="pt-0.5 text-[11px] font-semibold text-app-ink-soft">{label}</p>
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
            leaf ? "bg-[#3e7a4f]/12 text-[#3e7a4f]" : "bg-[#c2622f]/12 text-[#c2622f]"
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2.5 text-xl font-bold leading-none text-app-ink tabular-nums">
        {formatUSD(value)}
      </p>
      <p className="mt-1 text-[10px] text-app-ink-soft tabular-nums">≈ {formatXAF(value)}</p>
      <div className="mt-3 flex items-end justify-between">
        {leaf ? <Sparkline /> : <MiniBars />}
        <span className="grid h-7 w-7 place-items-center rounded-full border border-app-line text-app-ink-soft">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

function LegendRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <li className="flex items-center justify-between gap-2 text-xs">
      <span className="flex min-w-0 items-center gap-2 text-app-ink-soft">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-bold text-app-ink tabular-nums">{formatUSD(value)}</span>
    </li>
  );
}

function Sparkline() {
  return (
    <svg viewBox="0 0 64 24" className="h-6 w-16" aria-hidden>
      <path
        d="M2 19 L12 15 L22 17 L32 11 L42 13 L52 6 L62 3"
        fill="none"
        stroke={GREEN}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MiniBars() {
  return (
    <svg viewBox="0 0 64 24" className="h-6 w-16" aria-hidden>
      <g fill={TERRACOTTA}>
        <rect x="2" y="14" width="6" height="8" rx="2" opacity="0.55" />
        <rect x="12" y="10" width="6" height="12" rx="2" opacity="0.7" />
        <rect x="22" y="12" width="6" height="10" rx="2" opacity="0.6" />
        <rect x="32" y="6" width="6" height="16" rx="2" opacity="0.85" />
        <rect x="42" y="9" width="6" height="13" rx="2" opacity="0.75" />
        <rect x="52" y="3" width="6" height="19" rx="2" />
      </g>
    </svg>
  );
}

function GrowthChart() {
  return (
    <svg viewBox="0 0 160 130" className="h-auto w-full" aria-hidden>
      <defs>
        <linearGradient id="hero-bar-teal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eaf4e6" />
          <stop offset="100%" stopColor="#9cc6a6" />
        </linearGradient>
        <linearGradient id="hero-bar-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f8ddc0" />
          <stop offset="100%" stopColor="#c2622f" />
        </linearGradient>
        <linearGradient id="hero-pedestal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2f6040" />
          <stop offset="100%" stopColor="#1e4230" />
        </linearGradient>
        <filter id="hero-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="2.6" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse
        cx="80"
        cy="110"
        rx="64"
        ry="16"
        fill="url(#hero-pedestal)"
        stroke="#f3e6c8"
        strokeOpacity="0.35"
      />
      <ellipse
        cx="80"
        cy="105"
        rx="52"
        ry="11"
        fill="#26523a"
        stroke="#f3e6c8"
        strokeOpacity="0.2"
      />
      <g filter="url(#hero-glow)">
        <rect
          x="34"
          y="72"
          width="14"
          height="32"
          rx="4"
          fill="url(#hero-bar-teal)"
          opacity="0.85"
        />
        <rect
          x="54"
          y="56"
          width="14"
          height="48"
          rx="4"
          fill="url(#hero-bar-blue)"
          opacity="0.9"
        />
        <rect
          x="74"
          y="64"
          width="14"
          height="40"
          rx="4"
          fill="url(#hero-bar-teal)"
          opacity="0.85"
        />
        <rect
          x="94"
          y="42"
          width="14"
          height="62"
          rx="4"
          fill="url(#hero-bar-blue)"
          opacity="0.95"
        />
        <rect x="114" y="30" width="14" height="74" rx="4" fill="url(#hero-bar-teal)" />
      </g>
      <path
        d="M30 88 C 52 80, 62 62, 82 58 S 112 40, 130 24"
        fill="none"
        stroke="#f7edd6"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M121 21 L 132 24 L 129 35"
        fill="none"
        stroke="#f7edd6"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
