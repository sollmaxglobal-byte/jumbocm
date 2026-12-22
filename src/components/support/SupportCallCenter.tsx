import type { ReactNode } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useSupportCall } from "@/hooks/useSupportCall";
import { SupportCallContext } from "@/hooks/useSupportCallCenter";
import type { CallRole } from "@/lib/call-topics";
import { SupportCallOverlay } from "./SupportCallOverlay";

/**
 * Keeps one call session alive for the whole signed-in app, so a call rings on
 * every screen — not only while the chat is open — and an answered call keeps
 * running while the user moves around (or the app sits in the background).
 */
export function SupportCallProvider({ role, children }: { role: CallRole; children: ReactNode }) {
  const { user } = useAuth();
  const metadata = (user?.user_metadata ?? {}) as { full_name?: string; name?: string };
  const ownName =
    (metadata.full_name || metadata.name || "").trim() ||
    (role === "user" ? "Customer" : "Glovex Express Support");
  const call = useSupportCall({ role, userId: user?.id ?? null, callerName: ownName });

  return (
    <SupportCallContext.Provider value={call}>
      {children}
      <SupportCallOverlay
        state={call.state}
        awaitingOffer={call.awaitingOffer}
        peerName={call.peerName}
        seconds={call.seconds}
        muted={call.muted}
        speaker={call.speaker}
        error={call.error}
        onAccept={() => void call.acceptCall()}
        onDecline={call.declineCall}
        onHangup={call.hangup}
        onToggleMute={call.toggleMute}
        onToggleSpeaker={call.toggleSpeaker}
      />
    </SupportCallContext.Provider>
  );
}
