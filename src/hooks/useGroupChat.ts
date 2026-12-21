import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { playNotificationSound } from "@/lib/sounds";
import { useGroupCalls, type GroupCall } from "@/hooks/useGroupCalls";

export type { GroupCall };
export { callWhen } from "@/hooks/useGroupCalls";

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

const MESSAGE_COLUMNS = "id,sender_id,sender_name,sender_role,body,kind,created_at";

// The room arrives with 20261205090000_group_chat.sql. Until that migration is
// applied the page explains itself instead of failing with a raw error.
const MISSING_TABLE = /schema cache|does not exist|could not find the table/i;

function sortMessages(rows: GroupMessage[]) {
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
}


/** The shared community room: one thread every member reads and writes. */
export function useGroupChat() {
  const { user, isAdmin } = useAuth();
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<Set<string>>(new Set());
  const myName = useRef<string | null>(null);

  const {
    calls,
    loading: callsLoading,
    unavailable: callsUnavailable,
    error: callsError,
    scheduleCall: schedule,
    cancelCall,
  } = useGroupCalls();

  const upsert = useCallback((row: GroupMessage) => {
    // Keep the updater pure: React may call it twice in development, so
    // mutating `seen` inside it would drop a newly arrived message.
    setMessages((prev) => {
      const exists = prev.some((item) => item.id === row.id);
      return exists
        ? prev.map((item) => (item.id === row.id ? row : item))
        : sortMessages([...prev, row]);
    });
  }, []);

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from("group_messages")
      .select(MESSAGE_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(200);

    if (loadError) {
      if (MISSING_TABLE.test(loadError.message)) setUnavailable(true);
      else setError(loadError.message);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as GroupMessage[];
    seen.current = new Set(rows.map((row) => row.id));
    setMessages(sortMessages(rows));
    setUnavailable(false);
    setError(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user, load]);

  // Live: a new message reaches everyone at once.
  useEffect(() => {
    if (!user || unavailable) return;
    const channel = supabase
      .channel("group-chat-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "group_messages" },
        (payload) => {
          const row = payload.new as unknown as GroupMessage;
          if (row.sender_id !== user.id && !seen.current.has(row.id)) playNotificationSound();
          seen.current.add(row.id);
          upsert(row);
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
      upsert(data as unknown as GroupMessage);
    },
    [user, isAdmin, displayName, upsert],
  );

  const scheduleCall = useCallback(
    async (input: { title: string; note: string; scheduledAt: string }) => {
      const { call, announcement } = await schedule(input);
      // Show the announcement in the thread immediately, before realtime catches up.
      if (announcement) upsert(announcement as unknown as GroupMessage);
      return call;
    },
    [schedule, upsert],
  );

  return {
    user,
    isAdmin,
    messages,
    calls,
    loading: loading || callsLoading,
    unavailable: unavailable || callsUnavailable,
    error: error ?? callsError,
    displayName,
    send,
    scheduleCall,
    cancelCall,
  };
}
