import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { watchPresence, type PresenceState } from "@/lib/presence";
import type { SupportRole } from "./useSupportChat";

export type PeerPresence = { online: boolean; lastSeenAt: string | null };

const REFRESH_MS = 60_000;

/**
 * "Online / last seen" for the other side of the support chat.
 *
 * Online comes from the app-wide presence channel every signed-in user joins
 * (see useAppPresence); the last heartbeat is read from `user_presence` so the
 * label still makes sense after a reload. A missing table simply means Offline.
 */
export function useSupportPresence(role: SupportRole, peerUserId: string | null) {
  const [peer, setPeer] = useState<PeerPresence>({ online: false, lastSeenAt: null });
  const peerRef = useRef<string | null>(peerUserId);
  const onlineRef = useRef(false);
  peerRef.current = peerUserId;

  useEffect(() => {
    let cancelled = false;
    let refresh: ReturnType<typeof setInterval> | null = null;

    const readLastSeen = async () => {
      try {
        const query = peerRef.current
          ? supabase
              .from("user_presence")
              .select("last_seen_at")
              .eq("user_id", peerRef.current)
              .maybeSingle()
          : supabase
              .from("user_presence")
              .select("last_seen_at")
              .eq("role", "admin")
              .order("last_seen_at", { ascending: false })
              .limit(1)
              .maybeSingle();
        const { data, error } = await query;
        if (cancelled || error) return;
        setPeer((prev) => ({
          ...prev,
          lastSeenAt: (data?.last_seen_at as string | undefined) ?? null,
        }));
      } catch {
        // Presence table not migrated yet: "Offline" is still accurate.
      }
    };

    const compute = (state: PresenceState) => {
      if (cancelled) return;
      const entries = Object.entries(state);
      const online = peerRef.current
        ? entries.some(([key]) => key === peerRef.current)
        : entries.some(([, metas]) => metas.some((meta) => meta.role === "admin"));
      setPeer((prev) => ({ ...prev, online }));
      // The peer just left: refresh the timestamp it left behind.
      if (onlineRef.current && !online) void readLastSeen();
      onlineRef.current = online;
    };

    void readLastSeen();
    refresh = setInterval(() => void readLastSeen(), REFRESH_MS);
    const unwatch = watchPresence(compute);

    return () => {
      cancelled = true;
      if (refresh) clearInterval(refresh);
      unwatch();
    };
  }, [role]);

  return peer;
}
