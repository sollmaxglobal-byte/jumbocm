import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  /** False until the admin role lookup has answered for the current session. */
  roleResolved: boolean;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  roleResolved: false,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleResolved, setRoleResolved] = useState(false);

  useEffect(() => {
    let cancelled = false;

    /** Never let a slow query leave the app waiting for the role forever. */
    const withTimeout = <T,>(promise: PromiseLike<T>, fallback: T, ms = 6000): Promise<T> =>
      Promise.race([
        Promise.resolve(promise),
        new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
      ]);

    async function checkSuspended(uid: string) {
      const suspended = await withTimeout(
        supabase
          .from("profiles")
          .select("is_suspended")
          .eq("id", uid)
          .maybeSingle()
          .then(({ data }) => Boolean((data as { is_suspended?: boolean } | null)?.is_suspended)),
        false,
      );
      if (!suspended) return false;
      await supabase.auth.signOut();
      if (typeof window !== "undefined") {
        alert("Your account has been suspended. Please contact support.");
      }
      return true;
    }

    function resolveAdmin(uid: string) {
      return withTimeout(
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", uid)
          .eq("role", "admin")
          .maybeSingle()
          .then(({ data }) => Boolean(data)),
        false,
      );
    }

    /**
     * Applies a session and always settles `roleResolved` — a stalled lookup
     * used to leave a signed-in customer staring at the login form.
     */
    async function applySession(s: Session | null) {
      if (cancelled) return;
      setSession(s);
      setUser(s?.user ?? null);
      if (!s?.user) {
        setIsAdmin(false);
        setRoleResolved(true);
        return;
      }
      setRoleResolved(false);
      if (await checkSuspended(s.user.id)) {
        if (cancelled) return;
        setIsAdmin(false);
        setRoleResolved(true);
        return;
      }
      const admin = await resolveAdmin(s.user.id);
      if (cancelled) return;
      setIsAdmin(admin);
      setRoleResolved(true);
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      // Run outside the auth lock: a nested Supabase query inside this callback
      // can deadlock the session and make the app look signed out.
      setTimeout(() => void applySession(s), 0);
    });

    // Never let a stalled session lookup leave the app stuck on a loading screen.
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      setLoading(false);
    };
    const bootTimer = window.setTimeout(finish, 8000);

    supabase.auth
      .getSession()
      .then(async ({ data: { session: s } }) => {
        setSession(s);
        setUser(s?.user ?? null);
        finish();
        await applySession(s);
      })
      .catch(() => {
        finish();
        setRoleResolved(true);
      })
      .finally(() => window.clearTimeout(bootTimer));

    return () => {
      cancelled = true;
      window.clearTimeout(bootTimer);
      sub.subscription.unsubscribe();
    };
  }, []);

  return (
    <Ctx.Provider
      value={{
        user,
        session,
        loading,
        isAdmin,
        roleResolved,
        signOut: async () => {
          await supabase.auth.signOut();
        },
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useAuth = () => useContext(Ctx);
