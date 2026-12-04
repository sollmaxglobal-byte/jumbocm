import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { watchPresence } from "@/lib/presence";

/**
 * Online / last-seen for a list of users, for inbox lists.
 * Online streams from the app-wide presence channel; the timestamps come from
 * `user_presence` and are refreshed once a minute.
 */
export function usePresenceDirectory(userIds: string[]) {
  const key = userIds.join(",");
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [lastSeen, setLastSeen] = useState<Record<string, string | null>>({});

  useEffect(() => {
    const ids = key ? key.split(",") : [];
    if (ids.length === 0) {
      setOnline(new Set());
      setLastSeen({});
      return;
    }
    let cancelled = false;

    const readLastSeen = async () => {
      try {
        const { data, error } = await supabase
          .from("user_presence")
          .select("user_id,last_seen_at")
          .in("user_id", ids);
        if (cancelled || error) return;
        setLastSeen(
          Object.fromEntries(
            (data ?? []).map((row) => [
              row.user_id as string,
              (row.last_seen_at as string | null) ?? null,
            ]),
          ),
        );
      } catch {
        // Presence table not migrated yet: live Online/Offline still works.
      }
    };

    const unwatch = watchPresence((state) => {
      if (cancelled) return;
      setOnline(new Set(Object.keys(state).filter((id) => ids.includes(id))));
    });

    void readLastSeen();
    const timer = setInterval(() => void readLastSeen(), 60_000);
    return () => {
      cancelled = true;
      unwatch();
      clearInterval(timer);
    };
  }, [key]);

  return { online, lastSeen };
}
