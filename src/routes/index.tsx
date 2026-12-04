import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

/**
 * Launch screen for the installed app. A signed-in customer goes straight to
 * their dashboard instead of seeing the login form flash on every cold start;
 * a signed-out visitor still lands on the login page.
 */
export const Route = createFileRoute("/")({
  component: Launch,
});

function Launch() {
  const { user, loading, isAdmin, roleResolved } = useAuth();
  const nav = useNavigate();

  useEffect(() => {
    if (loading || !roleResolved) return;
    nav({ to: user ? (isAdmin ? "/admin" : "/dashboard") : "/login", replace: true });
  }, [user, loading, isAdmin, roleResolved, nav]);

  return (
    <div className="grid min-h-[100dvh] place-items-center bg-[#0A0B0D] text-sm text-white/50">
      Loading…
    </div>
  );
}
