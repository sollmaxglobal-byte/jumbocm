import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ChatActivity = "idle" | "typing" | "recording";

const PEER_TIMEOUT_MS = 4000;
const REPEAT_MS = 2000;

/**
 * "typing…" / "recording audio…" for the other side of a support thread.
 * It rides on a Realtime broadcast channel scoped to the conversation, so no
 * database row is written for a keystroke.
 */
export function useSupportTyping(conversationId: string | null) {
  const [peerActivity, setPeerActivity] = useState<ChatActivity>("idle");
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentAt = useRef(0);
  const lastState = useRef<ChatActivity>("idle");

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    const channel = supabase.channel(`support-typing-${conversationId}`, {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "typing" }, ({ payload }) => {
      if (cancelled) return;
      const next = ((payload as { state?: ChatActivity })?.state ?? "idle") as ChatActivity;
      setPeerActivity(next);
      if (clearTimer.current) clearTimeout(clearTimer.current);
      if (next !== "idle") {
        clearTimer.current = setTimeout(() => setPeerActivity("idle"), PEER_TIMEOUT_MS);
      }
    });
    channel.subscribe();
    channelRef.current = channel;

    return () => {
      cancelled = true;
      if (clearTimer.current) clearTimeout(clearTimer.current);
      clearTimer.current = null;
      channelRef.current = null;
      setPeerActivity("idle");
      void supabase.removeChannel(channel);
    };
  }, [conversationId]);

  const notify = useCallback((state: ChatActivity) => {
    const channel = channelRef.current;
    if (!channel) return;
    const now = Date.now();
    // A keystroke repeats "typing" at most every 2 s; real state changes go at once.
    if (state === lastState.current && state !== "idle" && now - lastSentAt.current < REPEAT_MS) {
      return;
    }
    lastState.current = state;
    lastSentAt.current = now;
    void channel.send({ type: "broadcast", event: "typing", payload: { state } });
  }, []);

  return { peerActivity, notify };
}
