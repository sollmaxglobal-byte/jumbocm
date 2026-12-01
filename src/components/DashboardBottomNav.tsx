import { Link, useRouterState } from "@tanstack/react-router";
import { Headphones, Home, ReceiptText, Settings, TrendingUp } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";
import { useSupportUnread } from "@/hooks/useSupportChat";

function NavItem({
  to,
  label,
  icon: Icon,
  active = false,
  badge = 0,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  active?: boolean;
  badge?: number;
}) {
  return (
    <Link
      to={to as never}
      className={`flex min-h-12 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition ${
        active ? "text-[#00FF88]" : "text-white/45 hover:text-white/70"
      }`}
    >
      <span className="relative">
        <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
        {badge > 0 && (
          <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#00FF88] px-1 text-[9px] font-bold leading-none text-[#04120B]">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span className="leading-none">{label}</span>
    </Link>
  );
}

/** App-wide bottom navigation for the customer dashboard. */
export function DashboardBottomNav({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { count: supportUnread } = useSupportUnread();

  return (
    <nav
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center ${className}`}
    >
      <div className="pointer-events-auto grid w-full max-w-md grid-cols-5 items-end border-t border-white/5 bg-[#0B0C0E]/95 px-2 pb-[calc(env(safe-area-inset-bottom)+0.4rem)] pt-2 backdrop-blur-md">
        <NavItem to="/dashboard" label={t("Home")} icon={Home} active={path === "/dashboard"} />
        <NavItem
          to="/dashboard/invest"
          label={t("Invest")}
          icon={TrendingUp}
          active={path.startsWith("/dashboard/invest")}
        />
        <div className="flex flex-col items-center gap-1">
          <Link
            to="/dashboard/transactions"
            aria-label={t("Transactions")}
            className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-[#00FF88] text-[#04120B] shadow-[0_12px_30px_-6px_rgba(0,255,136,0.65)] ring-4 ring-[#0A0B0D] transition active:scale-95"
          >
            <ReceiptText className="h-6 w-6" />
          </Link>
          <span className="text-[10px] font-medium leading-none text-white/45">
            {t("Transactions")}
          </span>
        </div>
        <NavItem
          to="/dashboard/profile"
          label={t("Settings")}
          icon={Settings}
          active={path.startsWith("/dashboard/profile")}
        />
        <NavItem
          to="/dashboard/support"
          label={t("Support")}
          icon={Headphones}
          active={path.startsWith("/dashboard/support")}
          badge={supportUnread}
        />
      </div>
    </nav>
  );
}
