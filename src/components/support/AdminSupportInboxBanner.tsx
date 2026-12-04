import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Headphones, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { playMessageSound, startRingtone, stopRingtone } from "@/lib/sounds";
import { announceSupportAlert } from "@/lib/support-alert";

type Banner = { title: string; body: string; call: boolean; url?: string };

/** Where a tapped alert lands: the community room or the support inbox. */
function bannerTarget(url?: string) {
  return url === "/dashboard/group-chat" ? "/dashboard/group-chat" : "/admin/support";
}

function preview(kind: string, body: string) {
  if (kind === "voice") return "Voice message";
  if (kind === "file") return "Attachment";
  return body || "New message";
}

/**
 * WhatsApp-style alert for the admin console: a customer message (or incoming
 * call) shows a banner on whatever admin screen is open, and tapping it opens the
 * chat. The service worker hands the push over to this banner while the app is
 * focused, so an open admin console never swallows the alert.
 */
export function AdminSupportInboxBanner() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const nav = useNavigate();
  const [banner, setBanner] = useState<Banner | null>(null);
  const onChat = path.startsWith("/admin/support");
  const lastAnnounce = useRef<{ body: string; at: number } | null>(null);

  const announce = useCallback((call: boolean, body: string) => {
    const now = Date.now();
    const previous = lastAnnounce.current;
    if (previous && previous.body === body && now - previous.at < 5000) return;
    lastAnnounce.current = { body, at: now };
    if (call) startRingtone("incoming");
    else playMessageSound();
  }, []);

  const customerName = useCallback(async (conversationId: string) => {
    const { data: conversation } = await supabase
      .from("support_conversations")
      .select("user_id")
      .eq("id", conversationId)
      .maybeSingle();
    if (!conversation?.user_id) return "Customer";
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name,phone")
      .eq("id", conversation.user_id)
      .maybeSingle();
    const name = ((profile?.full_name as string | null) ?? "").trim();
    return name || (profile?.phone as string | null) || "Customer";
  }, []);

  const show = useCallback(
    (title: string, body: string, call: boolean, url?: string) => {
      if (onChat) return;
      setBanner({ title, body, call, url });
      announce(call, body);
    },
    [onChat, announce],
  );

  // A customer message while the console is open.
  useEffect(() => {
    const channel = supabase
      .channel("admin-support-alerts")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages" },
        (payload) => {
          const row = payload.new as {
            conversation_id?: string;
            sender_role?: string;
            body?: string;
            kind?: string;
          };
          if (row.sender_role !== "user" || !row.conversation_id) return;
          const body = preview(row.kind ?? "text", row.body ?? "");
          void customerName(row.conversation_id).then((name) =>
            show(name, body, row.kind === "call"),
          );
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [customerName, show]);

  // A push the worker received while the app was focused.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        payload?: { title?: string; body?: string; kind?: string; url?: string };
      } | null;
      if (data?.type !== "support-push" || !data.payload) return;
      show(
        data.payload.title || "Customer",
        data.payload.body || "New message",
        data.payload.kind === "call",
        data.payload.url,
      );
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [show]);

  useEffect(() => {
    announceSupportAlert(Boolean(banner));
  }, [banner]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => {
      stopRingtone();
      setBanner(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [banner]);

  useEffect(() => () => stopRingtone(), []);

  if (!banner) return null;

  const dismiss = () => {
    stopRingtone();
    setBanner(null);
  };

  const open = () => {
    dismiss();
    nav({ to: bannerTarget(banner.url) });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") open();
        }}
        className="pointer-events-auto flex w-full max-w-md animate-fade-in items-center gap-3 rounded-2xl bg-[#111B21] px-3 py-2.5 shadow-xl ring-1 ring-white/10"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#25D366] text-[#111B21]">
          <Headphones className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-white">
            {banner.title}
          </span>
          <span className="block truncate text-xs text-white/70">
            {banner.call ? "Incoming voice call…" : banner.body}
          </span>
        </span>
        <button
          type="button"
          aria-label="Dismiss notification"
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
