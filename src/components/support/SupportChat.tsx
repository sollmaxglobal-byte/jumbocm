import { useEffect, useRef } from "react";
import { format, isSameDay, isToday, isYesterday } from "date-fns";
import { Check, CheckCheck, Headphones, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSupportCall } from "@/hooks/useSupportCall";
import { useSupportThread, type SupportMessage, type SupportRole } from "@/hooks/useSupportChat";
import { useSupportPresence } from "@/hooks/useSupportPresence";
import { SupportAttachment } from "./SupportAttachment";
import { SupportCallOverlay } from "./SupportCallOverlay";
import { SupportComposer } from "./SupportComposer";

/** Sent / read ticks, exactly like a messaging app. */
function Ticks({ read }: { read: boolean }) {
  return read ? (
    <CheckCheck className="h-3.5 w-3.5 shrink-0 text-[#00FF88]" aria-label="Read" />
  ) : (
    <Check className="h-3.5 w-3.5 shrink-0 text-white/35" aria-label="Sent" />
  );
}

function dayLabel(date: Date) {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "d MMM yyyy");
}

/** "Online" while the other side is here, then when they were last seen. */
function presenceLabel(online: boolean, lastSeenAt: string | null) {
  if (online) return "Online";
  if (!lastSeenAt) return "Offline";
  const seen = new Date(lastSeenAt);
  const minutes = Math.floor((Date.now() - seen.getTime()) / 60_000);
  if (!isFinite(minutes) || minutes < 0) return "Offline";
  if (minutes < 1) return "Last seen just now";
  if (minutes < 60) return `Last seen ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Last seen ${hours} h ago`;
  if (hours < 48) return "Last seen yesterday";
  const days = Math.floor(hours / 24);
  if (days < 7) return `Last seen ${days} days ago`;
  return `Last seen ${format(seen, "d MMM yyyy")}`;
}

function Bubble({ message, role }: { message: SupportMessage; role: SupportRole }) {
  const mine = message.sender_role === role;
  const read = role === "user" ? message.read_by_admin : message.read_by_user;

  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`relative max-w-[85%] rounded-2xl border px-3 py-2 text-[13.5px] leading-snug shadow-[0_1px_2px_rgba(0,0,0,0.35)] md:max-w-[75%] ${
          mine
            ? "rounded-tr-[4px] border-[#00FF88]/15 bg-[#0F3D2E] text-[#E8FFF4]"
            : "rounded-tl-[4px] border-white/[0.05] bg-[#1A1E24] text-[#E9EDF0]"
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
        <span className="mt-1 flex items-center justify-end gap-1 text-[10.5px] text-white/40">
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
  peerUserId = null,
  className = "support-chat-frame",
}: {
  role: SupportRole;
  conversationId: string | null;
  peerName: string;
  /** The customer's user id (admin view) — null on the customer side, which watches the team. */
  peerUserId?: string | null;
  className?: string;
}) {
  const { messages, loading, error, sendText, sendAttachment, logCall, markRead } =
    useSupportThread(conversationId, role);
  const presence = useSupportPresence(role, peerUserId);
  const status = presenceLabel(presence.online, presence.lastSeenAt);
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
      className={`flex flex-col overflow-hidden rounded-3xl border border-white/[0.07] bg-[#0B0C0E] shadow-[0_18px_50px_-20px_rgba(0,0,0,0.8)] ${className}`}
    >
      <header className="flex items-center gap-3 border-b border-white/[0.06] bg-[#111318] px-3 py-2.5 md:px-4">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#00FF88] to-[#00B36B] text-[#04120B]">
          <Headphones className="h-5 w-5" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#111318] ${
              presence.online ? "bg-[#00FF88]" : "bg-[#6F7783]"
            }`}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-[#F2F5F7]">{peerName}</p>
          <p
            className={`truncate text-[11px] font-medium ${
              presence.online ? "text-[#00FF88]/80" : "text-[#9AA3AE]"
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
          className="h-10 w-10 rounded-full border border-white/10 bg-white/[0.06] text-[#E9EDF0] hover:bg-white/10"
          onClick={() => void call.startCall()}
        >
          <Phone className="h-4 w-4" />
        </Button>
      </header>

      <div
        ref={scroll}
        className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain bg-[#0B0C0E] px-3 py-4"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        {loading ? (
          <p className="py-10 text-center text-sm text-[#9AA3AE]">Loading messages…</p>
        ) : error ? (
          <p className="py-10 text-center text-sm text-red-400">{error}</p>
        ) : messages.length === 0 ? (
          <div className="mx-auto mt-6 max-w-[17rem] rounded-xl bg-[#171A1F] px-3 py-2 text-center text-xs text-[#9AA3AE] ring-1 ring-white/[0.06]">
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
                    <span className="rounded-lg bg-[#171A1F] px-2.5 py-1 text-[11px] font-medium text-[#9AA3AE] ring-1 ring-white/[0.06]">
                      {dayLabel(date)}
                    </span>
                  </div>
                ) : null}
                <Bubble message={message} role={role} />
              </div>
            );
          })
        )}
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
        onShareLocation={(latitude, longitude) =>
          sendText(
            `📍 My location: https://www.google.com/maps?q=${latitude.toFixed(5)},${longitude.toFixed(5)}`,
          )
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
