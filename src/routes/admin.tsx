import { createFileRoute, Outlet, Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GlovexMark } from "@/components/brand/GlovexMark";
import {
  LayoutDashboard,
  ArrowDownToLine,
  ArrowUpFromLine,
  Users,
  Settings,
  Wallet,
  ShieldCheck,
  LogOut,
  Menu,
  Cog,
  TrendingUp,
  Mail,
  BellRing,
  MessageSquareText,
  Headphones,
  CalendarClock,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useAppPresence } from "@/hooks/useAppPresence";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { PushSetup } from "@/components/PushSetup";
import { AdminDeviceAlerts } from "@/components/admin/AdminDeviceAlerts";
import { AdminSupportInboxBanner } from "@/components/support/AdminSupportInboxBanner";
import { AdminRequestAlerts } from "@/components/admin/AdminRequestAlerts";
import { SupportCallProvider } from "@/components/support/SupportCallCenter";
import { MeetingRing } from "@/components/group/MeetingRing";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };
const NAV: NavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/deposits", label: "Deposits", icon: ArrowDownToLine },
  { to: "/admin/sms", label: "Forwarded SMS", icon: MessageSquareText },
  { to: "/admin/withdrawals", label: "Withdrawals", icon: ArrowUpFromLine },
  { to: "/admin/investments", label: "Investments", icon: TrendingUp },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/plans", label: "Plans", icon: Wallet },
  { to: "/admin/methods", label: "Payment methods", icon: Settings },
  { to: "/admin/emails", label: "Email templates", icon: Mail },
  { to: "/admin/push", label: "Push notifications", icon: BellRing },
  { to: "/admin/support", label: "Support chat", icon: Headphones },
  { to: "/admin/meetings", label: "Group meetings", icon: CalendarClock },
  { to: "/dashboard/group-chat", label: "Group chat", icon: MessageSquareText },
  { to: "/admin/settings", label: "Site settings", icon: Cog },
];

function AdminLayout() {
  const { user, loading, isAdmin, roleResolved, signOut } = useAuth();
  useAppPresence("admin");
  const nav = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Wait for the role lookup: an admin must never be bounced to the customer
    // dashboard just because the role had not answered yet.
    if (loading || !roleResolved) return;
    if (!user) nav({ to: "/login" });
    else if (!isAdmin) nav({ to: "/dashboard" });
  }, [user, loading, isAdmin, roleResolved, nav]);

  if (loading || !roleResolved || !user || !isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center text-muted-foreground">Loading…</div>
    );
  }

  const isActive = (to: string, exact?: boolean) => (exact ? path === to : path.startsWith(to));
  const current = NAV.find((n) => isActive(n.to, n.exact)) ?? NAV[0];

  return (
    <SupportCallProvider role="admin">
      <div className="min-h-screen bg-background">
        <AdminRequestAlerts />
        <AdminSupportInboxBanner />
        <PushSetup />
        <header className="sticky top-0 z-30 border-b border-border bg-sidebar text-sidebar-foreground">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4">
            <div className="flex items-center gap-2">
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-sidebar-foreground hover:bg-white/10 md:hidden"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="left"
                  className="flex w-72 max-w-[85vw] flex-col overflow-hidden p-0"
                >
                  <SheetHeader className="shrink-0 border-b border-border bg-sidebar p-4 text-sidebar-foreground">
                    <SheetTitle className="flex items-center gap-2 text-gold">
                      <ShieldCheck className="h-5 w-5" /> Admin menu
                    </SheetTitle>
                  </SheetHeader>
                  <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                    {NAV.map((item) => {
                      const active = isActive(item.to, item.exact);
                      return (
                        <Link
                          key={item.to}
                          to={item.to as never}
                          onClick={() => setOpen(false)}
                          className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition ${
                            active
                              ? "bg-primary text-primary-foreground"
                              : "text-foreground/80 hover:bg-muted"
                          }`}
                        >
                          <item.icon className="h-4 w-4" />
                          {item.label}
                        </Link>
                      );
                    })}
                    <div className="my-2 h-px bg-border" />
                    <button
                      onClick={() => {
                        setOpen(false);
                        nav({ to: "/dashboard" });
                      }}
                      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-foreground/80 hover:bg-muted"
                    >
                      <LayoutDashboard className="h-4 w-4" /> My account
                    </button>
                    <button
                      onClick={async () => {
                        setOpen(false);
                        await signOut();
                        nav({ to: "/" });
                      }}
                      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-destructive hover:bg-destructive/10"
                    >
                      <LogOut className="h-4 w-4" /> Sign out
                    </button>
                  </nav>
                </SheetContent>
              </Sheet>

              <Link to="/" className="flex items-center gap-2">
                <GlovexMark className="h-9 w-9 text-gold" badge={false} />
                <div>
                  <div className="font-display text-xl text-gold leading-none">Glovex Express</div>
                  <div className="text-[10px] uppercase tracking-wider opacity-70">
                    Admin Console
                  </div>
                </div>
              </Link>
            </div>

            <div className="flex items-center gap-1 md:gap-2">
              <AdminDeviceAlerts />

              <div className="hidden items-center gap-2 md:flex">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-sidebar-foreground hover:bg-white/10"
                  onClick={() => nav({ to: "/dashboard" })}
                >
                  My account
                </Button>
              </div>

              {/* Sign out stays one tap away on phones as well as desktop. */}
              <Button
                size="sm"
                variant="ghost"
                aria-label="Sign out"
                title="Sign out"
                className="px-2 text-sidebar-foreground hover:bg-white/10 md:px-3"
                onClick={async () => {
                  await signOut();
                  nav({ to: "/" });
                }}
              >
                <LogOut className="h-4 w-4 md:mr-1" />
                <span className="hidden md:inline">Sign out</span>
              </Button>

              <div className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-gold sm:inline-flex md:hidden">
                {current.label}
              </div>
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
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
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <main className="min-w-0 flex-1">
            <Outlet />
          </main>
        </div>
        <MeetingRing />
      </div>
    </SupportCallProvider>
  );
}
