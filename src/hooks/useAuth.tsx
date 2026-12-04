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
    async function checkSuspended(uid: string) {
      const { data } = await supabase
        .from("profiles")
        .select("is_suspended")
        .eq("id", uid)
        .maybeSingle();
      if ((data as { is_suspended?: boolean } | null)?.is_suspended) {
        await supabase.auth.signOut();
        if (typeof window !== "undefined") {
          alert("Your account has been suspended. Please contact support.");
        }
        return true;
      }
      return false;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setRoleResolved(false);
        setTimeout(async () => {
          if (await checkSuspended(s.user.id)) {
            setRoleResolved(true);
            return;
          }
          const { data } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", s.user.id)
            .eq("role", "admin")
            .maybeSingle();
          setIsAdmin(!!data);
          setRoleResolved(true);
        }, 0);
      } else {
        setIsAdmin(false);
        setRoleResolved(true);
      }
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
        if (s?.user) {
          if (await checkSuspended(s.user.id)) {
            setRoleResolved(true);
            return;
          }
          const { data } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", s.user.id)
            .eq("role", "admin")
            .maybeSingle();
          setIsAdmin(!!data);
        }
        setRoleResolved(true);
      })
      .catch(() => {
        finish();
        setRoleResolved(true);
      })
      .finally(() => window.clearTimeout(bootTimer));

    return () => {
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
