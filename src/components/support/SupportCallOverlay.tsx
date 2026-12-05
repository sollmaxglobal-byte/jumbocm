import { Mic, MicOff, Phone, PhoneOff, Volume1, Volume2 } from "lucide-react";
import type { CallState } from "@/hooks/useSupportCall";

function CallAction({
  label,
  tone = "neutral",
  onClick,
  children,
}: {
  label: string;
  tone?: "neutral" | "active" | "danger" | "success";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: "border border-white/10 bg-white/[0.08] text-[#E9EDEF] hover:bg-white/[0.14]",
    active: "border border-white bg-white text-[#0B141A] hover:bg-white/90",
    danger: "bg-[#EA4335] text-white hover:bg-[#D93025]",
    success: "bg-[#00A884] text-white hover:bg-[#029676]",
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className={`grid h-16 w-16 place-items-center rounded-full shadow-[0_10px_28px_-12px_rgba(0,0,0,0.8)] transition active:scale-95 ${tones[tone]}`}
      >
        {children}
      </button>
      <span className="text-[11.5px] font-medium text-[#8696A0]">{label}</span>
    </div>
  );
}

export function SupportCallOverlay({
  state,
  awaitingOffer = false,
  peerName,
  seconds,
  muted,
  speaker,
  error,
  onAccept,
  onDecline,
  onHangup,
  onToggleMute,
  onToggleSpeaker,
}: {
  state: CallState;
  /** The call screen is up but the caller's offer has not arrived yet. */
  awaitingOffer?: boolean;
  peerName: string;
  seconds: number;
  muted: boolean;
  speaker: boolean;
  error: string | null;
  onAccept: () => void;
  onDecline: () => void;
  onHangup: () => void;
  onToggleMute: () => void;
  onToggleSpeaker: () => void;
}) {
  if (state === "idle") return null;

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const ringing = state === "incoming" || state === "calling";
  const status =
    state === "incoming"
      ? awaitingOffer
        ? "Connecting call…"
        : "Incoming voice call…"
      : state === "calling"
        ? "Ringing…"
        : clock;
  const heading =
    state === "incoming" ? "Incoming call" : state === "calling" ? "Calling" : "Voice call";

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col text-[#E9EDEF]"
      style={{
        background: "radial-gradient(120% 70% at 50% 0%, #123A32 0%, #0B141A 58%, #070C10 100%)",
      }}
    >
      <div className="pt-[calc(env(safe-area-inset-top)+1.5rem)] text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8696A0]">
          {heading}
        </p>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6">
        <div className="relative">
          {ringing ? (
            <span className="absolute inset-0 animate-ping rounded-full bg-[#00A884]/25" />
          ) : null}
          <span className="relative grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-[#00A884] to-[#008069] text-white shadow-[0_22px_50px_-14px_rgba(0,168,132,0.7)]">
            <Phone className="h-11 w-11" />
          </span>
        </div>

        <p className="mt-7 max-w-[17rem] truncate text-center text-2xl font-semibold text-white">
          {peerName}
        </p>
        <p
          className={`mt-1.5 text-[15px] tabular-nums ${
            state === "connected" ? "font-semibold text-[#25D366]" : "text-[#8696A0]"
          }`}
        >
          {status}
        </p>
        {error ? (
          <p className="mt-4 max-w-xs rounded-xl bg-[#EA4335]/12 px-3 py-2 text-center text-xs leading-snug text-[#FF8A80]">
            {error}
          </p>
        ) : null}
      </div>

      <div className="flex items-start justify-center gap-8 pb-[calc(env(safe-area-inset-bottom)+2.5rem)]">
        {state === "incoming" ? (
          <>
            <CallAction label="Decline" tone="danger" onClick={onDecline}>
              <PhoneOff className="h-6 w-6" />
            </CallAction>
            <CallAction label="Accept" tone="success" onClick={onAccept}>
              <Phone className="h-6 w-6" />
            </CallAction>
          </>
        ) : (
          <>
            <CallAction
              label={muted ? "Unmute" : "Mute"}
              tone={muted ? "active" : "neutral"}
              onClick={onToggleMute}
            >
              {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
            </CallAction>
            <CallAction
              label="Speaker"
              tone={speaker ? "active" : "neutral"}
              onClick={onToggleSpeaker}
            >
              {speaker ? <Volume2 className="h-6 w-6" /> : <Volume1 className="h-6 w-6" />}
            </CallAction>
            <CallAction label="End call" tone="danger" onClick={onHangup}>
              <PhoneOff className="h-6 w-6" />
            </CallAction>
          </>
        )}
      </div>
    </div>
  );
}
