import { useEffect, useRef } from "react";
import { format, isSameDay, isToday, isYesterday } from "date-fns";
import { Check, CheckCheck, Headphones, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSupportCall } from "@/hooks/useSupportCall";
import { useSupportThread, type SupportMessage, type SupportRole } from "@/hooks/useSupportChat";
import { SupportAttachment } from "./SupportAttachment";
import { SupportCallOverlay } from "./SupportCallOverlay";
import { SupportComposer } from "./SupportComposer";

/** Sent / read ticks, exactly like a messaging app. */
function Ticks({ read }: { read: boolean }) {
  return read ? (
    <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#53BDEB]" aria-label="Read" />
  ) : (
    <Check className="h-3.5 w-3.5 shrink-0 text-[#667781]" aria-label="Sent" />
  );
}

function dayLabel(date: Date) {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "d MMM yyyy");
}

function Bubble({ message, role }: { message: SupportMessage; role: SupportRole }) {
  const mine = message.sender_role === role;
  const read = role === "user" ? message.read_by_admin : message.read_by_user;

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`relative max-w-[85%] rounded-2xl px-2.5 py-2 text-[13.5px] leading-snug shadow-sm ${
          mine
            ? "rounded-tr-[4px] bg-[#D9FDD3] text-[#111B21]"
            : "rounded-tl-[4px] bg-white text-[#111B21]"
        }`}
      >
        {message.kind === "call" ? (
          <span className="flex items-center gap-2 text-xs font-medium">
            <Phone className="h-3.5 w-3.5" /> {message.body}
          </span>
        ) : message.kind === "voice" || message.kind === "file" ? (
          <div className="space-y-1">
            <SupportAttachment
              path={message.attachment_path}
              name={message.attachment_name}
              type={message.attachment_type}
              kind={message.kind}
            />
            {message.kind === "file" && message.body ? (
              <p className="text-xs opacity-80">{message.body}</p>
            ) : null}
          </div>
        ) : (
          <p className="whitespace-pre-wrap break-words">{message.body}</p>
        )}
        <span className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] text-[#667781]">
          {format(new Date(message.created_at), "HH:mm")}
          {mine ? <Ticks read={read} /> : null}
        </span>
      </div>
    </div>
  );
}

export function SupportChat({
  role,
  conversationId,
  peerName,
  subtitle = "online",
}: {
  role: SupportRole;
  conversationId: string | null;
  peerName: string;
  subtitle?: string;
}) {
  const { messages, loading, error, sendText, sendAttachment, logCall, markRead } =
    useSupportThread(conversationId, role);
  const call = useSupportCall({ conversationId, onLog: logCall });
  const bottom = useRef<HTMLDivElement | null>(null);
  const readFlag = role === "user" ? "read_by_user" : "read_by_admin";
  const unread = messages.filter(
    (message) => message.sender_role !== role && message[readFlag] === false,
  ).length;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    if (unread > 0) void markRead();
  }, [unread, markRead]);

  return (
    <div className="flex h-[calc(100dvh-9.5rem)] flex-col overflow-hidden rounded-3xl border border-border bg-card md:h-[calc(100dvh-10.5rem)]">
      <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
          <Headphones className="h-5 w-5" />
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card bg-[#25D366]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{peerName}</p>
          <p className="truncate text-[11px] text-[#25D366]">{subtitle}</p>
        </div>
        <Button
          type="button"
          size="icon"
          variant="secondary"
          aria-label="Start voice call"
          disabled={!conversationId || call.state !== "idle"}
          onClick={() => void call.startCall()}
        >
          <Phone className="h-4 w-4" />
        </Button>
      </header>

      <div
        className="flex-1 space-y-1.5 overflow-y-auto bg-[#EFEAE2] px-3 py-4"
        style={{
          backgroundImage:
            "radial-gradient(rgba(17,27,33,0.045) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-[#667781]">Loading messages…</p>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">{error}</p>
        ) : messages.length === 0 ? (
          <div className="mx-auto mt-6 max-w-[16rem] rounded-xl bg-[#FFF3C7] px-3 py-2 text-center text-xs text-[#54656F] shadow-sm">
            Say hello — a member of our team will reply here.
          </div>
        ) : (
          messages.map((message, index) => {
            const date = new Date(message.created_at);
            const previous = index > 0 ? new Date(messages[index - 1].created_at) : null;
            const newDay = !previous || !isSameDay(previous, date);
            return (
              <div key={message.id} className="space-y-1.5">
                {newDay ? (
                  <div className="flex justify-center py-1.5">
                    <span className="rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[#54656F] shadow-sm">
                      {dayLabel(date)}
                    </span>
                  </div>
                ) : null}
                <Bubble message={message} role={role} />
              </div>
            );
          })
        )}
        <div ref={bottom} />
      </div>

      <SupportComposer
        onSendText={sendText}
        onSendFile={(file) => sendAttachment(file, { kind: "file", name: file.name })}
        onSendVoice={(blob, seconds) =>
          sendAttachment(blob, {
            kind: "voice",
            name: `voice-${Date.now()}.${blob.type.includes("mp4") ? "m4a" : "webm"}`,
            durationSeconds: seconds,
          })
        }
      />

      <SupportCallOverlay
        state={call.state}
        peerName={peerName}
        seconds={call.seconds}
        muted={call.muted}
        error={call.error}
        onAccept={() => void call.acceptCall()}
        onDecline={call.declineCall}
        onHangup={call.hangup}
        onToggleMute={call.toggleMute}
      />
    </div>
  );
}
