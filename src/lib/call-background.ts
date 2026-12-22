/**
 * Keeps a live voice call alive while the phone is locked or the app sits in the
 * background. A screen wake lock stops Android from suspending the page in the
 * middle of a call, and a Media Session tells the OS this is ongoing audio so
 * the call keeps its audio route and shows on the lock screen.
 */

type WakeLockSentinelLike = { release: () => Promise<void> };
type WakeLockApi = { request: (type: "screen") => Promise<WakeLockSentinelLike> };
type MediaSessionLike = {
  metadata: unknown;
  playbackState: "none" | "paused" | "playing";
  setActionHandler: (action: string, handler: (() => void) | null) => void;
};

export type CallBackground = { stop: () => void };

export function keepCallInBackground(peerName: string, onHangup: () => void): CallBackground {
  if (typeof window === "undefined") return { stop: () => {} };

  let stopped = false;
  let wakeLock: WakeLockSentinelLike | null = null;

  const requestWakeLock = async () => {
    if (stopped || document.visibilityState !== "visible") return;
    const api = (navigator as unknown as { wakeLock?: WakeLockApi }).wakeLock;
    if (!api?.request) return;
    try {
      wakeLock = await api.request("screen");
    } catch {
      // The browser can refuse while hidden; the next visible tick retries.
      wakeLock = null;
    }
  };

  const onVisibility = () => {
    if (document.visibilityState === "visible") void requestWakeLock();
  };
  document.addEventListener("visibilitychange", onVisibility);
  void requestWakeLock();

  const session = (navigator as unknown as { mediaSession?: MediaSessionLike }).mediaSession;
  if (session) {
    try {
      const Metadata = (
        window as unknown as {
          MediaMetadata?: new (init: Record<string, string>) => unknown;
        }
      ).MediaMetadata;
      if (Metadata) {
        session.metadata = new Metadata({
          title: peerName || "Voice call",
          artist: "Glovex Express",
          album: "Voice call",
        });
      }
      session.playbackState = "playing";
      // The lock-screen controls end the call instead of pausing it.
      session.setActionHandler("pause", onHangup);
      session.setActionHandler("hangup", onHangup);
    } catch {
      // The OS media session is optional.
    }
  }

  return {
    stop() {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (wakeLock) {
        void wakeLock.release().catch(() => {});
        wakeLock = null;
      }
      if (session) {
        try {
          session.playbackState = "none";
          session.metadata = null;
          session.setActionHandler("pause", null);
          session.setActionHandler("hangup", null);
        } catch {
          // Optional.
        }
      }
    },
  };
}
