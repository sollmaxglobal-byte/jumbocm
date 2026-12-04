import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, MessageSquareText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SupportChat } from "@/components/support/SupportChat";
import { usePresenceDirectory } from "@/hooks/usePresenceDirectory";
import { presenceLabel } from "@/lib/presence-format";

export const Route = createFileRoute("/admin/support")({
  component: AdminSupport,
});

type Thread = {
  id: string;
  user_id: string;
  last_message_at: string;
  name: string;
  unread: number;
};

function AdminSupport() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data: conversations } = await supabase
      .from("support_conversations")
      .select("id,user_id,last_message_at")
      .order("last_message_at", { ascending: false });
    if (!conversations?.length) {
      setThreads([]);
      setLoading(false);
      return;
    }

    const userIds = conversations.map((row) => row.user_id);
    const [{ data: profiles }, { data: unread }] = await Promise.all([
      supabase.from("profiles").select("id,full_name,phone").in("id", userIds),
      supabase
        .from("support_messages")
        .select("conversation_id")
        .eq("sender_role", "user")
        .eq("read_by_admin", false),
    ]);

    const people = new Map((profiles ?? []).map((row) => [row.id, row]));
    const counts = new Map<string, number>();
    for (const row of unread ?? []) {
      counts.set(row.conversation_id, (counts.get(row.conversation_id) ?? 0) + 1);
    }

    setThreads(
      conversations.map((row) => {
        const person = people.get(row.user_id);
        return {
          id: row.id,
          user_id: row.user_id,
          last_message_at: row.last_message_at,
          name: person?.full_name || person?.phone || "Customer",
          unread: counts.get(row.id) ?? 0,
        };
      }),
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel("admin-support-inbox")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_messages" },
        () => void load(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  const active = threads.find((row) => row.id === selected) ?? null;
  // Online / last seen for every customer in the inbox.
  const presence = usePresenceDirectory(threads.map((thread) => thread.user_id));

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-foreground">Support chat</h1>
          <p className="text-sm text-muted-foreground">
            Reply to customers, send files or voice notes and call them back.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[300px_1fr]">
        <div className={`${active ? "hidden md:block" : "block"} space-y-1`}>
          {loading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading conversations…</p>
          ) : threads.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No customer has written yet.</p>
          ) : (
            threads.map((thread) => (
              <button
                key={thread.id}
                type="button"
                onClick={() => setSelected(thread.id)}
                className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition ${
                  selected === thread.id
                    ? "border-primary/40 bg-primary/10"
                    : "border-border bg-card hover:bg-muted"
                }`}
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                  <MessageSquareText className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {thread.name}
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] leading-tight">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        presence.online.has(thread.user_id)
                          ? "bg-[#25D366]"
                          : "bg-muted-foreground/50"
                      }`}
                    />
                    <span
                      className={
                        presence.online.has(thread.user_id)
                          ? "truncate font-medium text-[#12A150]"
                          : "truncate text-muted-foreground"
                      }
                    >
                      {presenceLabel(
                        presence.online.has(thread.user_id),
                        presence.lastSeen[thread.user_id] ?? null,
                      )}
                    </span>
                  </span>
                  <span className="block text-[10.5px] text-muted-foreground">
                    {new Date(thread.last_message_at).toLocaleString()}
                  </span>
                </span>
                {thread.unread > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                    {thread.unread}
                  </span>
                )}
              </button>
            ))
          )}
        </div>

        <div className={active ? "block" : "hidden md:block"}>
          {active ? (
            <div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground md:hidden"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> All conversations
              </button>
              <SupportChat
                role="admin"
                conversationId={active.id}
                peerName={active.name}
                peerUserId={active.user_id}
                className="h-[calc(100dvh-13.5rem)] md:h-[calc(100dvh-11.5rem)]"
              />
            </div>
          ) : (
            <div className="grid h-64 place-items-center rounded-3xl border border-dashed border-border text-sm text-muted-foreground">
              Pick a conversation to reply
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
