import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { SupportRole } from "./useSupportChat";

const HEARTBEAT_MS = 45_000;

/**
 * Marks the signed-in user as online for the support chat while they are anywhere
 * in the app, and keeps a heartbeat in `user_presence` for "Last seen …".
 *
 * Presence itself streams over Realtime; the heartbeat is what survives a reload.
 * When that table has not been migrated yet the heartbeat is skipped silently and
 * the chat falls back to live Online/Offline.
 */
export function useAppPresence(role: SupportRole) {
  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const beat = async (userId: string) => {
      try {
        await supabase
          .from("user_presence")
          .upsert(
            { user_id: userId, role, last_seen_at: new Date().toISOString() },
            { onConflict: "user_id" },
          );
      } catch {
        // Presence table not migrated yet: live status still works.
      }
    };

    void (async () => {
      const { data } = await supabase.auth.getUser();
      const userId = data.user?.id;
      if (!userId || cancelled) return;

      void beat(userId);
      timer = setInterval(() => void beat(userId), HEARTBEAT_MS);

      channel = supabase.channel("app-presence", {
        config: { presence: { key: userId } },
      });
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") void channel?.track({ role });
      });
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [role]);
}
