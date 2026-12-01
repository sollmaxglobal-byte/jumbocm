import { Mic, MicOff, Phone, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CallState } from "@/hooks/useSupportCall";

export function SupportCallOverlay({
  state,
  peerName,
  seconds,
  muted,
  error,
  onAccept,
  onDecline,
  onHangup,
  onToggleMute,
}: {
  state: CallState;
  peerName: string;
  seconds: number;
  muted: boolean;
  error: string | null;
  onAccept: () => void;
  onDecline: () => void;
  onHangup: () => void;
  onToggleMute: () => void;
}) {
  if (state === "idle") return null;

  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const status =
    state === "incoming"
      ? "Incoming voice call"
      : state === "calling"
        ? "Calling…"
        : `On call · ${clock}`;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 text-center shadow-2xl">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary/15 text-primary">
          <Phone className="h-8 w-8" />
        </span>
        <p className="mt-4 font-display text-2xl text-foreground">{peerName}</p>
        <p className="mt-1 text-sm text-muted-foreground">{status}</p>
        {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}

        <div className="mt-6 flex items-center justify-center gap-3">
          {state === "incoming" ? (
            <>
              <Button
                variant="destructive"
                size="icon"
                aria-label="Decline call"
                onClick={onDecline}
              >
                <PhoneOff className="h-5 w-5" />
              </Button>
              <Button
                size="icon"
                aria-label="Answer call"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={onAccept}
              >
                <Phone className="h-5 w-5" />
              </Button>
            </>
          ) : (
            <>
              {state === "connected" && (
                <Button
                  variant="secondary"
                  size="icon"
                  aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                  onClick={onToggleMute}
                >
                  {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </Button>
              )}
              <Button variant="destructive" size="icon" aria-label="End call" onClick={onHangup}>
                <PhoneOff className="h-5 w-5" />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
