import { useEffect, useRef } from "react";
import { format } from "date-fns";
import { Headphones, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSupportCall } from "@/hooks/useSupportCall";
import { useSupportThread, type SupportMessage, type SupportRole } from "@/hooks/useSupportChat";
import { SupportAttachment } from "./SupportAttachment";
import { SupportCallOverlay } from "./SupportCallOverlay";
import { SupportComposer } from "./SupportComposer";

function Bubble({ message, role }: { message: SupportMessage; role: SupportRole }) {
  const mine = message.sender_role === role;

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[82%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
          mine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"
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
        <span className="mt-1 block text-right text-[10px] opacity-70">
          {format(new Date(message.created_at), "HH:mm")}
        </span>
      </div>
    </div>
  );
}

export function SupportChat({
  role,
  conversationId,
  peerName,
  subtitle = "Usually replies in a few minutes",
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
      <header className="flex items-center gap-3 border-b border-border bg-card px-3 py-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
          <Headphones className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{peerName}</p>
          <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>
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

      <div className="flex-1 space-y-2 overflow-y-auto bg-background/60 px-3 py-4">
        {loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading messages…</p>
        ) : error ? (
          <p className="py-10 text-center text-sm text-destructive">{error}</p>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Say hello — a member of our team will reply here.
          </p>
        ) : (
          messages.map((message) => <Bubble key={message.id} message={message} role={role} />)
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
