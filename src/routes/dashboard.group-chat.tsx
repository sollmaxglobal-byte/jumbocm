import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Loader2, MessagesSquare, PhoneCall, Send } from "lucide-react";
import { toast } from "sonner";
import { GroupCallCard } from "@/components/group/GroupCallCard";
import { GroupCallRoom } from "@/components/group/GroupCallRoom";
import { useGroupChat, type GroupCall, type GroupMessage } from "@/hooks/useGroupChat";
import { useGroupCall } from "@/hooks/useGroupCall";
import { sendPushNotification } from "@/lib/push.functions";

export const Route = createFileRoute("/dashboard/group-chat")({
  // A meeting ring (in-app or from the notification) opens the room with
  // ?meeting=<id>&join=1, which walks the member straight into the call.
  // The router parses "1" as the number 1, so every spelling is accepted here —
  // otherwise the param is dropped and the member lands in the room without
  // joining.
  validateSearch: (search: Record<string, unknown>): { meeting?: string; join?: boolean } => ({
    meeting: typeof search.meeting === "string" ? search.meeting : undefined,
    join:
      search.join === true || search.join === 1 || search.join === "1" || search.join === "true"
        ? true
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Group chat — Glovex Express" },
      {
        name: "description",
        content: "Chat with the whole Glovex Express community and join scheduled group calls.",
      },
    ],
  }),
  component: GroupChatPage,
});

function Bubble({ message, mine }: { message: GroupMessage; mine: boolean }) {
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl border px-3 py-2 text-[13.5px] leading-snug shadow-[0_1px_2px_rgba(0,0,0,0.35)] md:max-w-[75%] ${
          mine
            ? "rounded-tr-[4px] border-[#00FF88]/15 bg-[#0F3D2E] text-[#E8FFF4]"
            : "rounded-tl-[4px] border-white/[0.05] bg-[#1A1E24] text-[#E9EDF0]"
        }`}
      >
        {!mine && (
          <p className="mb-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#00FF88]/80">
            {message.sender_name || "Member"}
            {message.sender_role === "admin" && (
              <span className="rounded-full bg-[#00FF88]/15 px-1.5 py-px text-[9px] font-bold uppercase tracking-wide text-[#00FF88]">
                Admin
              </span>
            )}
          </p>
        )}
        {message.kind === "call" ? (
          <p className="flex items-center gap-2 text-[12.5px] font-medium">
            <PhoneCall className="h-3.5 w-3.5 shrink-0" /> Group call: {message.body}
          </p>
        ) : (
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        )}
        <span className="mt-1 flex items-center justify-end text-[10.5px] text-white/40">
          {format(new Date(message.created_at), "HH:mm")}
        </span>
      </div>
    </div>
  );
}

function GroupChatPage() {
  const {
    user,
    isAdmin,
    messages,
    calls,
    loading,
    unavailable,
    error,
    displayName,
    send,
    scheduleCall,
    cancelCall,
  } = useGroupChat();
  const groupCall = useGroupCall();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const { meeting: meetingId, join: joinNow } = Route.useSearch();
  const autoJoined = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  // Arriving from a meeting ring: walk straight into the call.
  useEffect(() => {
    if (!meetingId || !joinNow || groupCall.active) return;
    const call = calls.find((item) => item.id === meetingId);
    if (!call || autoJoined.current === call.id) return;
    autoJoined.current = call.id;
    void (async () => {
      await groupCall.join(call, await displayName());
    })();
  }, [meetingId, joinNow, calls, groupCall.active, groupCall.join, displayName]);

  async function submit() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await send(text);
      setDraft("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function schedule(input: { title: string; note: string; scheduledAt: string }) {
    try {
      const call = await scheduleCall(input);
      toast.success("Group call scheduled");
      // Best effort: alert every device that has notifications on.
      void sendPushNotification({
        data: {
          audience: "all",
          title: "Group call scheduled",
          body: `${call.title} — ${format(new Date(call.scheduled_at), "d MMM 'at' HH:mm")}`,
          url: "/dashboard/group-chat",
        },
      }).catch(() => {});
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function cancel(id: string) {
    try {
      await cancelCall(id);
      toast.success("Group call cancelled");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function joinScheduledCall(call: GroupCall) {
    await groupCall.join(call, await displayName());
  }

  if (unavailable) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/[0.07] bg-[#111318] p-6 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#00FF88]/12 text-[#00FF88]">
          <MessagesSquare className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-display text-2xl text-[#F2F5F7]">Group chat is being set up</h1>
        <p className="mt-2 text-sm text-[#9AA3AE]">
          The community room is almost ready. Please check back in a little while.
        </p>
        <Link
          to="/dashboard"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-semibold text-[#04120B]"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <header className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#00FF88]/15 text-[#00FF88]">
          <MessagesSquare className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-xl text-[#F2F5F7]">Group chat</h1>
          <p className="text-[11.5px] text-[#9AA3AE]">
            Every Glovex Express member is in this room{isAdmin ? " — you are an admin" : ""}.
          </p>
        </div>
      </header>

      <GroupCallCard
        calls={calls}
        isAdmin={isAdmin}
        activeCallId={groupCall.active?.id ?? null}
        joining={groupCall.joining}
        onJoin={joinScheduledCall}
        onSchedule={schedule}
        onCancel={cancel}
      />

      {error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-[12.5px] text-destructive">
          {error}
        </div>
      )}

      {groupCall.error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-[12.5px] text-destructive">
          {groupCall.error}
        </div>
      )}

      <div className="flex h-[58vh] min-h-[300px] flex-col overflow-hidden rounded-3xl border border-white/[0.07] bg-[#111318]">
        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {loading ? (
            <div className="grid h-full place-items-center text-sm text-[#9AA3AE]">
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading messages…
              </span>
            </div>
          ) : messages.length === 0 ? (
            <div className="grid h-full place-items-center px-6 text-center text-sm text-[#9AA3AE]">
              No messages yet. Say hello to the community.
            </div>
          ) : (
            messages.map((message) => (
              <Bubble key={message.id} message={message} mine={message.sender_id === user?.id} />
            ))
          )}
          <div ref={endRef} />
        </div>

        <form
          className="flex items-end gap-2 border-t border-white/[0.06] bg-[#0D0F12] p-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
            }}
            rows={1}
            placeholder="Message the group"
            className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-white/[0.08] bg-[#15181D] px-3 py-2.5 text-[16px] text-[#E9EDF0] outline-none placeholder:text-white/35 focus:border-[#00FF88]/40 md:text-[13.5px]"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#00FF88] text-[#04120B] transition disabled:opacity-40"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      </div>

      {groupCall.active && (
        <GroupCallRoom
          call={groupCall.active}
          peers={groupCall.peers}
          muted={groupCall.muted}
          onToggleMute={groupCall.toggleMute}
          onLeave={groupCall.leave}
        />
      )}
    </div>
  );
}
