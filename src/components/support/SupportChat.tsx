import { useEffect, useRef } from "react";
import { format, isSameDay, isToday, isYesterday } from "date-fns";
import { ArrowLeft, Check, CheckCheck, Headphones, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSupportCall } from "@/hooks/useSupportCall";
import { useSupportThread, type SupportMessage, type SupportRole } from "@/hooks/useSupportChat";
import { useSupportPresence } from "@/hooks/useSupportPresence";
import { useSupportTyping } from "@/hooks/useSupportTyping";
import { presenceLabel } from "@/lib/presence-format";
import { SupportAttachment } from "./SupportAttachment";
import { SupportCallOverlay } from "./SupportCallOverlay";
import { SupportComposer } from "./SupportComposer";

/**
 * Sent / delivered / read ticks, exactly like a messaging app:
 * one grey tick once it left the device, two grey ticks while the other side is
 * online, and two green ticks once they have read it.
 */
function Ticks({ read, delivered }: { read: boolean; delivered: boolean }) {
  if (read) {
    return <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#25D366]" aria-label="Read" />;
  }
  if (delivered) {
    return <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#8696A0]" aria-label="Delivered" />;
  }
  return <Check className="h-3.5 w-3.5 shrink-0 text-[#8696A0]" aria-label="Sent" />;
}

function dayLabel(date: Date) {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "d MMM yyyy");
}

function Bubble({
  message,
  role,
  peerOnline,
}: {
  message: SupportMessage;
  role: SupportRole;
  peerOnline: boolean;
}) {
  const mine = message.sender_role === role;
  const read = role === "user" ? message.read_by_admin : message.read_by_user;

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`relative max-w-[85%] rounded-2xl px-3 py-1.5 text-[14.5px] leading-[1.35] shadow-[0_1px_1px_rgba(0,0,0,0.3)] md:max-w-[68%] ${
          mine
            ? "rounded-tr-md bg-[#005C4B] text-[#E9EDEF]"
            : "rounded-tl-md bg-[#202C33] text-[#E9EDEF]"
        }`}
      >
        {message.kind === "call" ? (
          <span className="flex items-center gap-2 text-[13px] font-medium">
            <Phone className="h-3.5 w-3.5 text-[#8696A0]" /> {message.body}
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
        <span className="mt-0.5 flex items-center justify-end gap-1 text-[10.5px] leading-none text-[#8696A0]">
          {format(new Date(message.created_at), "HH:mm")}
          {mine ? <Ticks read={read} delivered={peerOnline} /> : null}
        </span>
      </div>
    </div>
  );
}

export function SupportChat({
  role,
  conversationId,
  peerName,
  peerUserId = null,
  className = "",
  fullScreen = false,
  onBack,
}: {
  role: SupportRole;
  conversationId: string | null;
  peerName: string;
  /** The customer's user id (admin view) — null on the customer side, which watches the team. */
  peerUserId?: string | null;
  className?: string;
  /** Fills the whole screen with no surrounding shell — the customer chat. */
  fullScreen?: boolean;
  /** Shows a back arrow that leaves the conversation. */
  onBack?: () => void;
}) {
  const { messages, loading, error, sendText, sendAttachment, logCall, markRead } =
    useSupportThread(conversationId, role);
  const presence = useSupportPresence(role, peerUserId);
  const typing = useSupportTyping(conversationId);
  // Typing / recording wins over "Online", like a messaging app's header.
  const status =
    typing.peerActivity === "recording"
      ? "recording audio…"
      : typing.peerActivity === "typing"
        ? "typing…"
        : presenceLabel(presence.online, presence.lastSeenAt);
  const call = useSupportCall({ conversationId, onLog: logCall });
  const scroll = useRef<HTMLDivElement | null>(null);
  const readFlag = role === "user" ? "read_by_user" : "read_by_admin";
  const unread = messages.filter(
    (message) => message.sender_role !== role && message[readFlag] === false,
  ).length;

  // Scroll only the thread, never the page underneath it.
  useEffect(() => {
    const node = scroll.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    if (unread > 0) void markRead();
  }, [unread, markRead]);

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[#0B141A] ${
        fullScreen
          ? "h-[100dvh] w-full md:mx-auto md:max-w-3xl md:border-x md:border-white/[0.06]"
          : ""
      } ${className}`}
    >
      <header
        className={`flex shrink-0 items-center gap-1.5 border-b border-black/25 bg-[#1F2C34] px-2 py-2 md:px-3 ${
          fullScreen ? "pt-[calc(0.5rem+env(safe-area-inset-top))]" : ""
        }`}
      >
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#E9EDEF] transition hover:bg-white/10 active:bg-white/15"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : null}

        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#00A884] to-[#008069] text-white">
          <Headphones className="h-5 w-5" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#1F2C34] ${
              presence.online ? "bg-[#25D366]" : "bg-[#8696A0]"
            }`}
          />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold leading-tight text-[#E9EDEF]">
            {peerName}
          </p>
          <p
            className={`truncate text-[11.5px] leading-tight ${
              presence.online || typing.peerActivity !== "idle"
                ? "text-[#25D366]"
                : "text-[#8696A0]"
            }`}
          >
            {status}
          </p>
        </div>

        <Button
          type="button"
          size="icon"
          aria-label="Start voice call"
          disabled={!conversationId || call.state !== "idle"}
          className="h-10 w-10 shrink-0 rounded-full bg-transparent text-[#AEBAC1] hover:bg-white/10 hover:text-white disabled:opacity-40"
          onClick={() => void call.startCall()}
        >
          <Phone className="h-5 w-5" />
        </Button>
      </header>

      <div
        ref={scroll}
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4 md:px-5"
        style={{
          backgroundColor: "#0B141A",
          backgroundImage: "radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-[#8696A0]">Loading messages…</p>
        ) : error ? (
          <p className="py-10 text-center text-sm text-red-400">{error}</p>
        ) : messages.length === 0 ? (
          <div className="mx-auto mt-8 max-w-[17rem] rounded-xl bg-[#182229] px-3 py-2 text-center text-xs text-[#8696A0]">
            Say hello — a member of our team will reply here.
          </div>
        ) : (
          messages.map((message, index) => {
            const date = new Date(message.created_at);
            const previous = index > 0 ? new Date(messages[index - 1].created_at) : null;
            const newDay = !previous || !isSameDay(previous, date);
            return (
              <div key={message.id} className="space-y-1">
                {newDay ? (
                  <div className="flex justify-center py-2">
                    <span className="rounded-md bg-[#182229] px-2.5 py-1 text-[11px] font-medium text-[#8696A0] shadow-sm">
                      {dayLabel(date)}
                    </span>
                  </div>
                ) : null}
                <Bubble message={message} role={role} peerOnline={presence.online} />
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 bg-[#1F2C34] pb-[env(safe-area-inset-bottom)]">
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
          onShareLocation={(latitude, longitude) =>
            sendText(
              `📍 My location: https://www.google.com/maps?q=${latitude.toFixed(5)},${longitude.toFixed(5)}`,
            )
          }
          onActivity={typing.notify}
        />
      </div>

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
