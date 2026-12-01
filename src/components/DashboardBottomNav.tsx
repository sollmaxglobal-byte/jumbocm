import { Link, useRouterState } from "@tanstack/react-router";
import { Headphones, Home, ReceiptText, Settings, TrendingUp } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";

function NavItem({
  to,
  label,
  icon: Icon,
  active = false,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  active?: boolean;
}) {
  return (
    <Link
      to={to as never}
      className={`flex min-h-12 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-semibold transition ${
        active ? "text-[#c2622f]" : "text-[#8a7f72] active:text-[#211c18]"
      }`}
    >
      <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.8} />
      <span className="leading-none">{label}</span>
    </Link>
  );
}

/** App-wide bottom navigation for the customer dashboard. */
export function DashboardBottomNav({ className = "" }: { className?: string }) {
  const { t } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center ${className}`}>
      <div className="pointer-events-auto grid w-full max-w-md grid-cols-5 items-end border-t border-app-line bg-[#fbf6ec]/95 px-2 pb-[calc(env(safe-area-inset-bottom)+0.4rem)] pt-2 backdrop-blur-md">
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
            className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#d2743d] to-[#b24e23] text-[#fff8ee] shadow-[0_14px_28px_-8px_rgba(194,98,47,0.65)] ring-4 ring-[#fbf6ec] transition active:scale-95"
          >
            <ReceiptText className="h-6 w-6" />
          </Link>
          <span className="text-[10px] font-semibold leading-none text-[#8a7f72]">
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
          to="/contact"
          label={t("Support")}
          icon={Headphones}
          active={path.startsWith("/contact")}
        />
      </div>
    </nav>
  );
}
