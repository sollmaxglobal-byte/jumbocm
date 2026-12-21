import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ensureSupportConversation, notifySupportMessage } from "@/lib/support.functions";
import { playNotificationSound, playSendSound } from "@/lib/sounds";

export type SupportRole = "user" | "admin";
export type SupportKind = "text" | "file" | "voice" | "call";

export type SupportMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: SupportRole;
  body: string;
  kind: SupportKind;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_type: string | null;
  duration_seconds: number | null;
  read_by_user: boolean;
  read_by_admin: boolean;
  created_at: string;
};

const COLUMNS =
  "id,conversation_id,sender_id,sender_role,body,kind,attachment_path,attachment_name,attachment_type,duration_seconds,read_by_user,read_by_admin,created_at";

function sortMessages(list: SupportMessage[]) {
  return [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Loads a thread, streams new messages in and sends text, files and voice notes. */
export function useSupportThread(conversationId: string | null, role: SupportRole) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seen = useRef<Set<string>>(new Set());

  const upsert = useCallback((row: SupportMessage) => {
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
    if (!conversationId) return;
    const { data, error: loadError } = await supabase
      .from("support_messages")
      .select(COLUMNS)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (loadError) {
      setError(loadError.message);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as unknown as SupportMessage[];
    seen.current = new Set(rows.map((row) => row.id));
    setMessages(rows);
    setError(null);
    setLoading(false);
  }, [conversationId]);

  useEffect(() => {
    setMessages([]);
    seen.current = new Set();
    setLoading(true);
    void load();
  }, [load]);

  // Live updates while the chat is open.
  useEffect(() => {
    if (!conversationId) return;
    const channel = supabase
      .channel(`support-thread-${conversationId}-${role}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "support_messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const row = payload.new as unknown as SupportMessage;
            // A chime for the other side's message, never for our own echo.
            if (row.sender_role !== role && !seen.current.has(row.id)) playNotificationSound();
            seen.current.add(row.id);
            upsert(row);
          } else if (payload.eventType === "UPDATE") {
            upsert(payload.new as unknown as SupportMessage);
          }
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [conversationId, role, upsert]);

  const markRead = useCallback(async () => {
    if (!conversationId) return;
    const column = role === "user" ? "read_by_user" : "read_by_admin";
    const { error: updateError } = await supabase
      .from("support_messages")
      .update({ [column]: true } as never)
      .eq("conversation_id", conversationId)
      .neq("sender_role", role)
      .eq(column, false);
    if (!updateError) {
      setMessages((prev) =>
        prev.map((row) =>
          row.sender_role === role ? row : ({ ...row, [column]: true } as SupportMessage),
        ),
      );
    }
  }, [conversationId, role]);

  const insertMessage = useCallback(
    async (input: Partial<SupportMessage> & { body: string; kind: SupportKind }) => {
      const { data: auth } = await supabase.auth.getUser();
      const senderId = auth.user?.id;
      if (!conversationId || !senderId) throw new Error("You are signed out");
      const { data, error: insertError } = await supabase
        .from("support_messages")
        .insert({
          conversation_id: conversationId,
          sender_id: senderId,
          sender_role: role,
          read_by_user: role === "user",
          read_by_admin: role === "admin",
          ...input,
        } as never)
        .select(COLUMNS)
        .single();
      if (insertError) throw new Error(insertError.message);
      const row = data as unknown as SupportMessage;
      upsert(row);
      playSendSound();
      // Push the other side; a failed push must never block the message.
      notifySupportMessage({ data: { messageId: row.id } }).catch(() => {});
      return row;
    },
    [conversationId, role, upsert],
  );

  const sendText = useCallback(
    (body: string) => insertMessage({ body, kind: "text" }),
    [insertMessage],
  );

  const sendAttachment = useCallback(
    async (
      file: Blob,
      options: { kind: "file" | "voice"; name: string; durationSeconds?: number },
    ) => {
      if (!conversationId) throw new Error("No conversation");
      const safeName = options.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-60);
      const path = `${conversationId}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage
        .from("support-attachments")
        .upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (uploadError) throw new Error(uploadError.message);
      return insertMessage({
        body: options.kind === "voice" ? "Voice message" : options.name,
        kind: options.kind,
        attachment_path: path,
        attachment_name: options.name,
        attachment_type: file.type || null,
        duration_seconds: options.durationSeconds ?? null,
      });
    },
    [conversationId, insertMessage],
  );

  const logCall = useCallback(
    (body: string) => insertMessage({ body, kind: "call" }),
    [insertMessage],
  );

  return { messages, loading, error, sendText, sendAttachment, logCall, markRead, reload: load };
}

/** Unread support replies for the signed-in customer — drives the dashboard badge. */
export function useSupportUnread() {
  const { user } = useAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const opened = useRef<string | null>(null);
  // Last unread number we saw, so a reply can chime exactly once.
  const previousCount = useRef<number | null>(null);

  useEffect(() => {
    previousCount.current = null;
    if (!user) {
      setCount(0);
      return;
    }
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const countUnread = async (id: string) => {
      const { count: unread } = await supabase
        .from("support_messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", id)
        .eq("sender_role", "admin")
        .eq("read_by_user", false);
      if (cancelled) return;
      const next = unread ?? 0;
      const previous = previousCount.current;
      previousCount.current = next;
      setCount(next);
      // A reply that lands while the customer is signed in gets a chime, on any
      // dashboard screen. The first read only sets the baseline, so opening the
      // app never rings for messages that were already waiting.
      if (previous !== null && next > previous) playNotificationSound();
    };

    void (async () => {
      // A transient failure must never hide a conversation that is already open.
      const openConversation = async () => {
        try {
          return (await ensureSupportConversation()).id;
        } catch {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          return (await ensureSupportConversation()).id;
        }
      };

      try {
        const id = opened.current ?? (await openConversation());
        if (cancelled) return;
        opened.current = id;
        setUnavailable(false);
        setConversationId(id);
        await countUnread(id);
        channel = supabase
          .channel(`support-unread-${id}-${Math.random().toString(36).slice(2, 8)}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "support_messages",
              filter: `conversation_id=eq.${id}`,
            },
            () => void countUnread(id),
          )
          .subscribe();
        // Safety net if the realtime socket drops.
        timer = setInterval(() => void countUnread(id), 25000);
      } catch {
        // The chat tables are not in the database yet: the badge stays empty.
        // Once a conversation is open, a later failure must not close it.
        if (!cancelled && !opened.current) setUnavailable(true);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [user]);

  return { count, conversationId, unavailable, clear: () => setCount(0) };
}
