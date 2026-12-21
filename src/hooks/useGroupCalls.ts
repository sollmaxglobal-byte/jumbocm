import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type GroupCall = {
  id: string;
  created_by: string;
  title: string;
  note: string;
  room: string;
  scheduled_at: string;
  created_at: string;
};

/** The announcement an admin's schedule posts into the room thread. */
export type GroupAnnouncement = {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: "user" | "admin";
  body: string;
  kind: "text" | "call";
  created_at: string;
};

const CALL_COLUMNS = "id,created_by,title,note,room,scheduled_at,created_at";
const ANNOUNCEMENT_COLUMNS = "id,sender_id,sender_name,sender_role,body,kind,created_at";

// The schedule table arrives with 20261205090000_group_chat.sql. Until that
// migration is applied the pages explain themselves instead of failing.
const MISSING_TABLE = /schema cache|does not exist|could not find the table/i;

export function sortCalls(rows: GroupCall[]) {
  return [...rows].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

/** The shared meeting room everybody joins for a scheduled group call. */
export function callLink(room: string) {
  return `https://meet.jit.si/jumbocm-${room}`;
}

export function callWhen(iso: string) {
  return format(new Date(iso), "EEE d MMM 'at' HH:mm");
}

/** Rounds the picker to the next half hour so a new meeting never starts in the past. */
export function nextMeetingSlot() {
  const next = new Date(Date.now() + 30 * 60 * 1000);
  next.setMinutes(next.getMinutes() < 30 ? 30 : 0, 0, 0);
  if (next.getMinutes() === 0) next.setHours(next.getHours() + 1);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(
    next.getHours(),
  )}:${pad(next.getMinutes())}`;
}

/** The name shown on the announcement the schedule posts in the room. */
async function senderName(user: User) {
  const { data } = await supabase
    .from("profiles")
    .select("full_name,phone")
    .eq("id", user.id)
    .maybeSingle();
  return (
    ((data?.full_name as string | null) ?? "").trim() ||
    ((user.user_metadata?.full_name as string | undefined) ?? "").trim() ||
    (data?.phone as string | null) ||
    "Admin"
  );
}

/**
 * Scheduled group meetings: the upcoming schedule every member sees plus the
 * admin's ability to plan and cancel one. Shared by the group chat and the
 * admin console so both stay on the same table and the same announcement.
 */
export function useGroupCalls() {
  const { user } = useAuth();
  const [calls, setCalls] = useState<GroupCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data, error: loadError } = await supabase
      .from("group_calls")
      .select(CALL_COLUMNS)
      .gte("scheduled_at", since)
      .order("scheduled_at", { ascending: true })
      .limit(20);

    if (loadError) {
      if (MISSING_TABLE.test(loadError.message)) setUnavailable(true);
      else setError(loadError.message);
    } else {
      setCalls(sortCalls((data ?? []) as unknown as GroupCall[]));
      setUnavailable(false);
      setError(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  // Live: a meeting scheduled or cancelled on one screen shows up on the others.
  useEffect(() => {
    if (!user || unavailable) return;
    const channel = supabase
      .channel("group-calls-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_calls" },
        (payload) => {
          const row = payload.new as unknown as GroupCall;
          setCalls((prev) => sortCalls([...prev.filter((item) => item.id !== row.id), row]));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "group_calls" },
        (payload) => {
          const row = payload.old as { id?: string };
          if (row?.id) setCalls((prev) => prev.filter((item) => item.id !== row.id));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, unavailable]);

  const scheduleCall = useCallback(
    async (input: { title: string; note: string; scheduledAt: string }) => {
      if (!user) throw new Error("You are signed out");
      const room = `call-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const { data, error: insertError } = await supabase
        .from("group_calls")
        .insert({
          created_by: user.id,
          title: input.title.trim() || "Group call",
          note: input.note.trim(),
          room,
          scheduled_at: input.scheduledAt,
        })
        .select(CALL_COLUMNS)
        .single();
      if (insertError) throw new Error(insertError.message);

      const call = data as unknown as GroupCall;
      setCalls((prev) => sortCalls([...prev.filter((item) => item.id !== call.id), call]));

      // Announce it in the room so the schedule is visible in the thread too.
      const { data: announcement } = await supabase
        .from("group_messages")
        .insert({
          sender_id: user.id,
          sender_name: await senderName(user),
          sender_role: "admin",
          body: `${call.title} — ${callWhen(call.scheduled_at)}`,
          kind: "call",
        })
        .select(ANNOUNCEMENT_COLUMNS)
        .single();

      return {
        call,
        announcement: (announcement ?? null) as unknown as GroupAnnouncement | null,
      };
    },
    [user],
  );

  const cancelCall = useCallback(async (id: string) => {
    const { error: deleteError } = await supabase.from("group_calls").delete().eq("id", id);
    if (deleteError) throw new Error(deleteError.message);
    setCalls((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return { calls, loading, unavailable, error, scheduleCall, cancelCall, reload: load };
}
