import { useCallback, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { notifyGroupCall, notifyGroupMessage } from "@/lib/group.functions";
import { playMessageSound } from "@/lib/sounds";

export type GroupRole = "user" | "admin";

export type GroupMessage = {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: GroupRole;
  body: string;
  kind: "text" | "call";
  created_at: string;
};

export type GroupCall = {
  id: string;
  created_by: string;
  title: string;
  note: string;
  room: string;
  scheduled_at: string;
  created_at: string;
};

const MESSAGE_COLUMNS = "id,sender_id,sender_name,sender_role,body,kind,created_at";
const CALL_COLUMNS = "id,created_by,title,note,room,scheduled_at,created_at";

// The room arrives with 20261205090000_group_chat.sql. Until that migration is
// applied the page explains itself instead of failing with a raw error.
const MISSING_TABLE = /schema cache|does not exist|could not find the table/i;

function sortMessages(rows: GroupMessage[]) {
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

function sortCalls(rows: GroupCall[]) {
  return [...rows].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

/** The shared meeting room everybody joins for a scheduled group call. */
export function callLink(room: string) {
  return `https://meet.jit.si/jumbocm-${room}`;
}

export function callWhen(iso: string) {
  return format(new Date(iso), "EEE d MMM 'at' HH:mm");
}

/** The shared community room: one thread every member reads and writes. */
export function useGroupChat() {
  const { user, isAdmin } = useAuth();
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [calls, setCalls] = useState<GroupCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const myName = useRef<string | null>(null);

  const upsert = useCallback((row: GroupMessage) => {
    setMessages((prev) => {
      if (seen.current.has(row.id)) return prev.map((item) => (item.id === row.id ? row : item));
      seen.current.add(row.id);
      return sortMessages([...prev, row]);
    });
  }, []);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const [messagesRes, callsRes] = await Promise.all([
      supabase
        .from("group_messages")
        .select(MESSAGE_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("group_calls")
        .select(CALL_COLUMNS)
        .gte("scheduled_at", since)
        .order("scheduled_at", { ascending: true })
        .limit(10),
    ]);

    if (messagesRes.error) {
      if (MISSING_TABLE.test(messagesRes.error.message)) setUnavailable(true);
      else setError(messagesRes.error.message);
      setLoading(false);
      return;
    }

    const rows = (messagesRes.data ?? []) as unknown as GroupMessage[];
    seen.current = new Set(rows.map((row) => row.id));
    setMessages(sortMessages(rows));
    setCalls((callsRes.data ?? []) as unknown as GroupCall[]);
    setUnavailable(false);
    setError(callsRes.error ? callsRes.error.message : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  // Live: a new message or a freshly scheduled call reaches everyone at once.
  useEffect(() => {
    if (!user || unavailable) return;
    const channel = supabase
      .channel("group-chat-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_messages" },
        (payload) => {
          const row = payload.new as unknown as GroupMessage;
          if (row.sender_id !== user.id && !seen.current.has(row.id)) playMessageSound();
          upsert(row);
        },
      )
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
  }, [user, unavailable, upsert]);

  const displayName = useCallback(async () => {
    if (myName.current) return myName.current;
    if (!user) return "Member";
    const { data } = await supabase
      .from("profiles")
      .select("full_name,phone")
      .eq("id", user.id)
      .maybeSingle();
    const name =
      ((data?.full_name as string | null) ?? "").trim() ||
      ((user.user_metadata?.full_name as string | undefined) ?? "").trim() ||
      (data?.phone as string | null) ||
      "Member";
    myName.current = name;
    return name;
  }, [user]);

  const send = useCallback(
    async (body: string) => {
      const text = body.trim();
      if (!text) return;
      if (!user) throw new Error("You are signed out");
      const { data, error: insertError } = await supabase
        .from("group_messages")
        .insert({
          sender_id: user.id,
          sender_name: await displayName(),
          sender_role: isAdmin ? "admin" : "user",
          body: text,
          kind: "text",
        })
        .select(MESSAGE_COLUMNS)
        .single();
      if (insertError) throw new Error(insertError.message);
      const row = data as unknown as GroupMessage;
      upsert(row);
      // Alert everyone else's devices (closed app, other tabs, installed app).
      // A failed push must never block the message itself.
      notifyGroupMessage({ data: { messageId: row.id } }).catch((error) =>
        console.warn("[group] push not sent", error),
      );
    },
    [user, isAdmin, displayName, upsert],
  );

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
      setCalls((prev) => sortCalls([...prev, call]));

      // Announce it in the room so the schedule is visible in the thread too.
      const { data: announcement } = await supabase
        .from("group_messages")
        .insert({
          sender_id: user.id,
          sender_name: await displayName(),
          sender_role: "admin",
          body: `${call.title} — ${callWhen(call.scheduled_at)}`,
          kind: "call",
        })
        .select(MESSAGE_COLUMNS)
        .single();
      if (announcement) upsert(announcement as unknown as GroupMessage);
      notifyGroupCall({ data: { callId: call.id } }).catch((error) =>
        console.warn("[group] call push not sent", error),
      );
      return call;
    },
    [user, displayName, upsert],
  );

  const cancelCall = useCallback(async (id: string) => {
    const { error: deleteError } = await supabase.from("group_calls").delete().eq("id", id);
    if (deleteError) throw new Error(deleteError.message);
    setCalls((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return {
    user,
    isAdmin,
    messages,
    calls,
    loading,
    unavailable,
    error,
    send,
    scheduleCall,
    cancelCall,
  };
}
