import { useEffect, useRef } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * A plan the customer chose but hasn't paid for yet. The deposit that funds it
 * is remembered here, so the plan can be activated the moment that deposit is
 * approved — whether the approval happens while they wait on the payment screen
 * or hours later.
 */
export type PendingPlan = {
  planId: string;
  planName: string;
  /** Wallet amount the plan needs. */
  need: number;
  /** Deposit paying for the plan. */
  depositId: string;
  since: number;
};

const KEY = "jumbocm_pending_plan";
const POLL_MS = 15000;
/** Abandon an intent that never completed, so nothing activates weeks later. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function rememberPendingPlan(intent: Omit<PendingPlan, "since">) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...intent, since: Date.now() }));
  } catch {
    /* private mode: the plan simply waits for the customer to activate it */
  }
}

export function readPendingPlan(): PendingPlan | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingPlan;
    return parsed?.planId && parsed?.depositId ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingPlan() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/**
 * Watches the remembered plan and activates it once its deposit is approved and
 * the wallet covers it. Mounted with the customer dashboard, so it runs on every
 * page and keeps checking while the app is open.
 */
export function usePendingPlanActivation() {
  const { user } = useAuth();
  const running = useRef(false);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!user) return;
    let stopped = false;

    async function check() {
      if (running.current || stopped) return;
      const intent = readPendingPlan();
      if (!intent) return;
      if (Date.now() - intent.since > MAX_AGE_MS) {
        clearPendingPlan();
        return;
      }
      running.current = true;
      try {
        const { data: deposit } = await supabase
          .from("deposits")
          .select("status")
          .eq("id", intent.depositId)
          .maybeSingle();
        // Only an approved payment may spend the wallet.
        if (!deposit || deposit.status !== "approved") return;

        const { data: profile } = await supabase
          .from("profiles")
          .select("balance")
          .eq("id", user!.id)
          .maybeSingle();
        if (Number(profile?.balance ?? 0) < intent.need) return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const { data, error } = await (supabase as any).rpc("activate_investment_v2", {
          _plan_id: intent.planId,
          _amount: intent.need,
        });
        if (error) return;

        clearPendingPlan();
        toast.success(
          intent.planName
            ? `Your ${intent.planName} is now active.`
            : "Your investment plan is now active.",
        );
        // Standing on a payment screen: finish on the confirmation page.
        const investmentId = (data as { investment_id?: string } | null)?.investment_id;
        if (
          investmentId &&
          (path.startsWith("/dashboard/deposit") || path.startsWith("/deposit-pending"))
        ) {
          navigate({ to: "/invest/success/$id", params: { id: investmentId } });
        }
      } catch {
        /* retry on the next tick */
      } finally {
        running.current = false;
      }
    }

    void check();
    const timer = window.setInterval(check, POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [user, navigate, path]);
}
