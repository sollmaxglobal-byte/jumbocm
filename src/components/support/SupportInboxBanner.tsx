import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Headphones, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSupportUnread } from "@/hooks/useSupportChat";
import { playMessageSound, startRingtone, stopRingtone } from "@/lib/sounds";
import { announceSupportAlert } from "@/lib/support-alert";

type Banner = { title: string; body: string; call: boolean; url?: string };

/** Where a tapped alert lands: the community room or the support thread. */
function bannerTarget(url?: string) {
  return url === "/dashboard/group-chat" ? "/dashboard/group-chat" : "/dashboard/support";
}

/**
 * In-app support alert, shaped like a messaging app banner: it appears while the
 * app is open instead of a system notification, and tapping it opens the chat.
 */
export function SupportInboxBanner() {
  const { conversationId } = useSupportUnread();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const nav = useNavigate();
  const [banner, setBanner] = useState<Banner | null>(null);
  const onChat = path.startsWith("/dashboard/support");
  const lastAnnounce = useRef<{ body: string; at: number } | null>(null);

  // The realtime insert and the push describe the same message: chime once.
  const announce = useCallback((call: boolean, body: string) => {
    const now = Date.now();
    const previous = lastAnnounce.current;
    if (previous && previous.body === body && now - previous.at < 5000) return;
    lastAnnounce.current = { body, at: now };
    if (call) startRingtone("incoming");
    else playMessageSound();
  }, []);

  // Live message while the app is open on another dashboard screen.
  useEffect(() => {
    if (!conversationId || onChat) return;
    const channel = supabase
      .channel(`support-banner-${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "support_messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const row = payload.new as { sender_role?: string; body?: string; kind?: string };
          if (row.sender_role !== "admin") return;
          setBanner({
            title: "JumboCM Support",
            body: row.body || "New message",
            call: row.kind === "call",
          });
          announce(row.kind === "call", row.body || "New message");
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, onChat, announce]);

  // A push that arrived while the app was focused is handed over by the worker.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        payload?: { title?: string; body?: string; kind?: string; url?: string };
      } | null;
      if (data?.type !== "support-push" || !data.payload || onChat) return;
      setBanner({
        title: data.payload.title || "JumboCM Support",
        body: data.payload.body || "New message",
        call: data.payload.kind === "call",
        url: data.payload.url,
      });
      announce(data.payload.kind === "call", data.payload.body || "New message");
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [onChat, announce]);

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

  // Never leave a ring playing after the banner goes away.
  useEffect(() => () => stopRingtone(), []);

  if (!banner) return null;

  const dismiss = () => {
    stopRingtone();
    setBanner(null);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[90] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)]">
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          dismiss();
          nav({ to: bannerTarget(banner.url) });
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            dismiss();
            nav({ to: bannerTarget(banner.url) });
          }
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
