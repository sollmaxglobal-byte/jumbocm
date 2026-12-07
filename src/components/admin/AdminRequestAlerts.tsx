import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowDownToLine, ArrowUpFromLine, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatXAF } from "@/lib/format";
import { startAdminAlertLoop, stopAdminAlertLoop } from "@/lib/sounds";

type RequestAlert = { title: string; body: string; url: string };

async function customerName(userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,phone")
    .eq("id", userId)
    .maybeSingle();
  const name = ((profile?.full_name as string | null) ?? "").trim();
  return name || (profile?.phone as string | null) || "Customer";
}

/**
 * Admin console alert for a new deposit or withdrawal request: a loud,
 * professional chime that keeps repeating and a banner on whatever admin screen
 * is open, so a request is never left waiting because the push was missed.
 * Fed both by Realtime (console open) and by the service worker (push received
 * while the app is in the foreground).
 */
export function AdminRequestAlerts() {
  const nav = useNavigate();
  const [alert, setAlert] = useState<RequestAlert | null>(null);
  const lastKey = useRef<{ key: string; at: number } | null>(null);

  const show = useCallback((next: RequestAlert) => {
    const now = Date.now();
    const key = `${next.title}|${next.body}`;
    // Realtime and push can both announce the same request.
    if (lastKey.current && lastKey.current.key === key && now - lastKey.current.at < 10000) {
      return;
    }
    lastKey.current = { key, at: now };
    setAlert(next);
    startAdminAlertLoop(3, 9000);
  }, []);

  // A request created while the console is open.
  useEffect(() => {
    const channel = supabase
      .channel("admin-request-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "deposits" },
        (payload) => {
          const row = payload.new as {
            user_id?: string;
            amount?: number;
            status?: string;
          };
          if (!row.user_id || (row.status && row.status !== "pending")) return;
          void customerName(row.user_id).then((name) =>
            show({
              title: `New deposit · ${formatXAF(Number(row.amount ?? 0))}`,
              body: `${name} — tap to review now`,
              url: "/admin/deposits",
            }),
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "withdrawals" },
        (payload) => {
          const row = payload.new as { user_id?: string; amount?: number; status?: string };
          if (!row.user_id || (row.status && row.status !== "pending")) return;
          void customerName(row.user_id).then((name) =>
            show({
              title: `Withdrawal request · ${formatXAF(Number(row.amount ?? 0))}`,
              body: `${name} — tap to review now`,
              url: "/admin/withdrawals",
            }),
          );
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [show]);

  // A push the worker received while the console was in the foreground.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        payload?: { title?: string; body?: string; url?: string };
      } | null;
      if (data?.type !== "admin-request" || !data.payload) return;
      show({
        title: data.payload.title || "New request",
        body: data.payload.body || "A payment needs your review",
        url: data.payload.url || "/admin/deposits",
      });
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [show]);

  // The chime stops as soon as the alert is gone.
  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(() => setAlert(null), 30000);
    return () => clearTimeout(timer);
  }, [alert]);

  useEffect(() => {
    if (!alert) stopAdminAlertLoop();
  }, [alert]);

  useEffect(() => () => stopAdminAlertLoop(), []);

  if (!alert) return null;

  const isWithdrawal = alert.url.includes("withdrawals");

  const dismiss = () => {
    stopAdminAlertLoop();
    setAlert(null);
  };

  const open = () => {
    const target = alert.url;
    dismiss();
    nav({ to: target as never });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[95] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") open();
        }}
        className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-3 rounded-2xl bg-[#14213D] px-3 py-3 shadow-2xl ring-1 ring-gold/40"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gold text-[#14213D]">
          {isWithdrawal ? (
            <ArrowUpFromLine className="h-4 w-4" />
          ) : (
            <ArrowDownToLine className="h-4 w-4" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-white">{alert.title}</span>
          <span className="block truncate text-xs text-white/75">{alert.body}</span>
        </span>
        <button
          type="button"
          aria-label="Dismiss request alert"
          className="rounded-full p-1 text-white/60 transition hover:text-white"
          onClick={(event) => {
            event.stopPropagation();
            dismiss();
          }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
