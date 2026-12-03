import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type PresenceState = Record<string, { role?: string }[]>;
type Listener = (state: PresenceState) => void;

// One channel for the whole app: two components joining the same topic on the same
// socket would leave each other behind, so the layout opens it and the chat reads it.
let channel: RealtimeChannel | null = null;
const listeners = new Set<Listener>();

function broadcast() {
  const state = (channel?.presenceState() ?? {}) as PresenceState;
  for (const listener of listeners) listener(state);
}

/** Opens the app-wide presence channel (idempotent) and marks this user online. */
export function openPresence(userId: string, role: "user" | "admin") {
  if (channel) return;
  channel = supabase.channel("app-presence", { config: { presence: { key: userId } } });
  channel.on("presence", { event: "sync" }, broadcast);
  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") void channel?.track({ role });
  });
}

export function closePresence() {
  if (!channel) return;
  void supabase.removeChannel(channel);
  channel = null;
}

/** Calls the listener now and on every presence change; returns an unsubscribe. */
export function watchPresence(listener: Listener) {
  listeners.add(listener);
  if (channel) listener(channel.presenceState() as PresenceState);
  return () => {
    listeners.delete(listener);
  };
}
