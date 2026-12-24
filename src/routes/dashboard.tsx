import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Home, MessagesSquare, TrendingUp, Wallet, User } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useAppPresence } from "@/hooks/useAppPresence";
import { usePendingPlanActivation } from "@/hooks/usePendingPlan";
import { useI18n } from "@/hooks/useI18n";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { PushSetup } from "@/components/PushSetup";
import { AppInstallPrompt } from "@/components/AppInstallPrompt";
import { DashboardBottomNav } from "@/components/DashboardBottomNav";
import { SupportInboxBanner } from "@/components/support/SupportInboxBanner";
import { SupportCallProvider } from "@/components/support/SupportCallCenter";
import { MeetingRing } from "@/components/group/MeetingRing";
import { isStandalone } from "@/lib/push-client";

export const Route = createFileRoute("/dashboard")({
  component: DashboardLayout,
});

type NavItem = { to: string; label: string; icon: typeof Home; exact?: boolean };
const NAV: NavItem[] = [
  { to: "/dashboard", label: "nav.home", icon: Home, exact: true },
  { to: "/dashboard/invest", label: "nav.invest", icon: TrendingUp },
  { to: "/dashboard/group-chat", label: "Group chat", icon: MessagesSquare },
  { to: "/dashboard/wallet", label: "nav.wallet", icon: Wallet },
  { to: "/dashboard/profile", label: "nav.profile", icon: User },
];

function DashboardLayout() {
  const { user, loading, isAdmin, roleResolved } = useAuth();
  useAppPresence(isAdmin ? "admin" : "user");
  // Activates a plan the moment the deposit that funds it is approved.
  usePendingPlanActivation();
  const { t } = useI18n();
  const nav = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [appMode, setAppMode] = useState(false);

  useEffect(() => {
    const standalone = isStandalone();
    setAppMode(standalone);
    if (standalone) document.documentElement.classList.add("app-standalone");
    return () => document.documentElement.classList.remove("app-standalone");
  }, []);

  // The shared group room is the one customer page admins still work in: it is
  // where they schedule group calls. Every other customer page is off limits.
  const adminAllowed = path === "/dashboard/group-chat";

  useEffect(() => {
    if (loading || !roleResolved) return;
    // An admin account works in the admin console only.
    if (!user) nav({ to: "/login" });
    else if (isAdmin && !adminAllowed) nav({ to: "/admin" });
  }, [user, loading, isAdmin, roleResolved, adminAllowed, nav]);

  if (loading || !roleResolved || !user || (isAdmin && !adminAllowed)) {
    return (
      <div className="grid min-h-screen place-items-center text-muted-foreground">
        {t("common.loading")}
      </div>
    );
  }

  const isActive = (to: string, exact?: boolean) => (exact ? path === to : path.startsWith(to));

  // One call session for every dashboard screen: a call rings here, and it keeps
  // running while the customer moves between pages.
  //
  // The support chat is a full-screen conversation: no app header, side nav or
  // padding around it, so it behaves like a messaging app of its own.
  if (path === "/dashboard/support") {
    return (
      <SupportCallProvider role="user">
        <div className="h-[100dvh] overflow-hidden bg-[#0B141A]">
          <Outlet />
        </div>
      </SupportCallProvider>
    );
  }

  // The dashboard home renders its own dark app shell (header + bottom nav).
  if (path === "/dashboard") {
    return (
      <SupportCallProvider role="user">
        <div className="app-shell min-h-screen bg-[#0A0B0D]">
          <Outlet />
          <SupportInboxBanner />
          <PushSetup />
          <AppInstallPrompt />
          <MeetingRing />
        </div>
      </SupportCallProvider>
    );
  }

  return (
    <SupportCallProvider role="user">
      <div
        className={`app-shell min-h-screen bg-background pb-24 md:pb-0 ${appMode ? "app-shell-standalone" : ""}`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-[#F5F4EF]/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <div className="app-header mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
            <Link to="/" className="flex items-center">
              <BrandLogo className="text-primary" />
            </Link>
            <div className="flex items-center gap-1.5">
              <Link
                to="/dashboard/group-chat"
                aria-label="Group chat"
                className="grid h-8 w-8 place-items-center rounded-full text-foreground/70 transition hover:bg-muted"
              >
                <MessagesSquare className="h-4 w-4" />
              </Link>
              <LanguageToggle />
              <ThemeToggle />
              {isAdmin && (
                <Button size="sm" variant="ghost" onClick={() => nav({ to: "/admin" })}>
                  {t("nav.admin")}
                </Button>
              )}
            </div>
          </div>
        </header>

        <div className="app-content mx-auto flex max-w-6xl gap-6 px-3 py-4 sm:px-4 md:py-6">
          {/* Side nav (desktop) */}
          <aside className="hidden w-56 shrink-0 md:block">
            <nav className="sticky top-20 flex flex-col gap-1">
              {NAV.map((item) => {
                const active = isActive(item.to, item.exact);
                return (
                  <Link
                    key={item.to}
                    to={item.to as never}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground/70 hover:bg-muted"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {t(item.label)}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <main className="min-w-0 flex-1">
            <Outlet />
          </main>
        </div>

        {/* Shared app navigation — hidden during the deposit flow */}
        {!path.startsWith("/dashboard/deposit") && <DashboardBottomNav className="md:hidden" />}
        <SupportInboxBanner />
        <PushSetup />
        <MeetingRing />
      </div>
    </SupportCallProvider>
  );
}
