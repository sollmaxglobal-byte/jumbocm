import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AuthTerminalShell, TerminalField } from "@/components/AuthTerminal";
import { autoEnablePush } from "@/lib/push-client";

export const Route = createFileRoute("/admin-login")({
  head: () => ({
    meta: [
      { title: "Admin sign in — Glovex Express" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content: "Team sign in for the Glovex Express admin console.",
      },
    ],
  }),
  component: AdminLoginPage,
});

const adminSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

/**
 * Team-only sign in. Uses the same account credentials as the customer app but
 * only lets accounts with the `admin` role through: a customer who signs in here
 * is signed straight back out instead of being switched into the admin area.
 */
function AdminLoginPage() {
  const { user, loading, isAdmin } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [notAdmin, setNotAdmin] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) nav({ to: "/admin" });
  }, [user, isAdmin, loading, nav]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setNotAdmin(false);
    const fd = new FormData(e.currentTarget);
    try {
      const v = adminSchema.parse({ email: fd.get("email"), password: fd.get("password") });
      const { data, error } = await supabase.auth.signInWithPassword({
        email: v.email,
        password: v.password,
      });
      if (error) throw error;

      const { data: role } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id)
        .eq("role", "admin")
        .maybeSingle();

      if (!role) {
        await supabase.auth.signOut();
        setNotAdmin(true);
        return;
      }

      // Team devices must receive customer messages and calls in the background.
      void autoEnablePush().catch(() => {});
      toast.success("Signed in to the admin console");
      // Navigation waits for the role to resolve (see the effect above), so the
      // admin guard can never bounce the session into the customer dashboard.
    } catch (err) {
      const msg =
        err instanceof z.ZodError
          ? (err.issues[0]?.message ?? "Enter a valid email and password.")
          : ((err as { message?: string }).message ?? "Unable to sign in. Please try again.");
      const normalized = msg.toLowerCase();
      toast.error(
        normalized.includes("invalid login credentials")
          ? "Email or password is incorrect. Check both fields and try again."
          : normalized.includes("rate limit")
            ? "Too many attempts. Please wait a moment and try again."
            : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthTerminalShell>
      <span className="auth-eyebrow">
        <ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> Admin access
      </span>
      <h1 className="auth-title">Admin sign in</h1>
      <p className="auth-sub">Team accounts only. Customer sign in is a separate page.</p>

      {notAdmin && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          This account does not have admin access, so it was signed out.
        </div>
      )}

      <form onSubmit={onSubmit} className="auth-form">
        <TerminalField
          id="email"
          name="email"
          type="email"
          label="Email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
        <TerminalField
          id="password"
          name="password"
          type="password"
          label="Password"
          required
          autoComplete="current-password"
          placeholder="••••••••"
        />
        <button type="submit" disabled={busy} className="auth-submit">
          <span>{busy ? "Please wait…" : "Enter admin console"}</span>
          {busy ? (
            <Loader2 className="h-[18px] w-[18px] animate-spin" />
          ) : (
            <ArrowRight className="h-[18px] w-[18px]" strokeWidth={3} />
          )}
        </button>
      </form>

      <div className="auth-alt">
        <Link to="/login">Customer sign in</Link>
      </div>
    </AuthTerminalShell>
  );
}
