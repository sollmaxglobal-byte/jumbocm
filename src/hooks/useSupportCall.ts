import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { notifySupportCall } from "@/lib/support.functions";
import { describeMicError } from "@/lib/mic-permission";
import {
  playCallConnectedSound,
  playCallEndedSound,
  startRingtone,
  stopRingtone,
} from "@/lib/sounds";

export type CallState = "idle" | "calling" | "incoming" | "connected";

type Signal =
  | { type: "offer"; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "end" }
  | { type: "decline" };

const ICE: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

const formatDuration = (total: number) =>
  `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, "0")}s`;

/**
 * Voice calls between a customer and the admin team.
 * Signaling rides on a Supabase Realtime broadcast channel scoped to the
 * conversation; the audio itself is peer-to-peer WebRTC.
 */
export function useSupportCall({
  conversationId,
  onLog,
}: {
  conversationId: string | null;
  onLog?: (summary: string) => void;
}) {
  const [state, setState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const stateRef = useRef<CallState>("idle");
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const offerRef = useRef<RTCSessionDescriptionInit | null>(null);
  const queueRef = useRef<RTCIceCandidateInit[]>([]);
  const startedAt = useRef<number | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);
  const logRef = useRef(onLog);
  logRef.current = onLog;

  const apply = useCallback((next: CallState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const send = useCallback((payload: Signal) => {
    void channelRef.current?.send({ type: "broadcast", event: "signal", payload });
  }, []);

  const elapsed = () =>
    startedAt.current ? Math.round((Date.now() - startedAt.current) / 1000) : 0;

  const teardown = useCallback(() => {
    stopRingtone();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
    }
    if (ticker.current) clearInterval(ticker.current);
    if (ringTimeout.current) clearTimeout(ringTimeout.current);
    ticker.current = null;
    ringTimeout.current = null;
    queueRef.current = [];
    offerRef.current = null;
    const pc = pcRef.current;
    pcRef.current = null;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
    }
    startedAt.current = null;
    setMuted(false);
    setSeconds(0);
    apply("idle");
  }, [apply]);

  const finish = useCallback(
    (summary: string) => {
      teardown();
      logRef.current?.(summary);
    },
    [teardown],
  );

  /**
   * A hidden <audio> element attached to the page. iOS only plays remote audio
   * from a media element that is part of the document.
   */
  const ensureAudio = useCallback(() => {
    let audio = audioRef.current;
    if (!audio) {
      audio = document.createElement("audio");
      audio.autoplay = true;
      audio.setAttribute("playsinline", "true");
      audio.style.display = "none";
      document.body.appendChild(audio);
      audioRef.current = audio;
    }
    return audio;
  }, []);

  const buildPeer = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new DOMException("Voice calls are not supported here", "NotSupportedError");
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    const pc = new RTCPeerConnection(ICE);
    pcRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.onicecandidate = (event) => {
      if (event.candidate) send({ type: "ice", candidate: event.candidate.toJSON() });
    };
    pc.ontrack = (event) => {
      const audio = ensureAudio();
      audio.srcObject = event.streams[0];
      void audio.play().catch(() => {});
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected" && !startedAt.current) {
        startedAt.current = Date.now();
        if (ringTimeout.current) clearTimeout(ringTimeout.current);
        apply("connected");
        ticker.current = setInterval(() => setSeconds(elapsed()), 1000);
      }
      if (pc.connectionState === "failed") finish("Voice call failed");
    };
    return pc;
  }, [apply, ensureAudio, finish, send]);

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    const pending = queueRef.current;
    queueRef.current = [];
    for (const candidate of pending) {
      await pc.addIceCandidate(candidate).catch(() => {});
    }
  }, []);

  const handleSignal = useCallback(
    async (signal: Signal) => {
      if (signal.type === "offer") {
        if (stateRef.current !== "idle") return;
        offerRef.current = signal.sdp;
        apply("incoming");
        return;
      }
      if (signal.type === "answer") {
        const pc = pcRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(signal.sdp);
        await flushCandidates();
        return;
      }
      if (signal.type === "ice") {
        const pc = pcRef.current;
        if (!pc?.remoteDescription) {
          queueRef.current.push(signal.candidate);
          return;
        }
        await pc.addIceCandidate(signal.candidate).catch(() => {});
        return;
      }
      if (signal.type === "decline") {
        finish(stateRef.current === "incoming" ? "Missed voice call" : "Call declined");
        return;
      }
      finish(startedAt.current ? `Voice call · ${formatDuration(elapsed())}` : "Missed voice call");
    },
    [apply, finish, flushCandidates],
  );

  // Join the call channel for this conversation.
  useEffect(() => {
    if (!conversationId) return;
    const channel = supabase.channel(`support-call-${conversationId}`, {
      config: { broadcast: { self: false } },
    });
    channel.on("broadcast", { event: "signal" }, ({ payload }) => {
      void handleSignal(payload as Signal).catch(() => {
        // A late or malformed signal must never leave the call stuck.
        if (stateRef.current !== "idle") finish("Voice call failed");
      });
    });
    channel.subscribe();
    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [conversationId, handleSignal, finish]);

  useEffect(() => () => teardown(), [teardown]);

  // Ring the moment a call arrives, ring back while we wait, and mark the
  // connect / hang-up moments with their own tones.
  const previousState = useRef<CallState>("idle");
  useEffect(() => {
    if (state === "incoming") startRingtone("incoming");
    else if (state === "calling") startRingtone("outgoing");
    else stopRingtone();
    if (state === "connected") playCallConnectedSound();
    else if (previousState.current === "connected") playCallEndedSound();
    previousState.current = state;
  }, [state]);

  // An unanswered incoming call ends by itself instead of ringing forever.
  useEffect(() => {
    if (state !== "incoming") return;
    const timer = setTimeout(() => {
      if (stateRef.current === "incoming") {
        send({ type: "decline" });
        finish("Missed voice call");
      }
    }, 45000);
    return () => clearTimeout(timer);
  }, [state, send, finish]);

  const startCall = useCallback(async () => {
    if (!conversationId || stateRef.current !== "idle" || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    try {
      const pc = await buildPeer();
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      apply("calling");
      send({ type: "offer", sdp: offer });
      notifySupportCall({ data: { conversationId } }).catch(() => {});
      ringTimeout.current = setTimeout(() => {
        if (stateRef.current === "calling") {
          send({ type: "end" });
          finish("No answer");
        }
      }, 45000);
    } catch (error) {
      teardown();
      const message = describeMicError(error);
      setError(message);
      toast.error(message);
    } finally {
      busyRef.current = false;
    }
  }, [apply, buildPeer, conversationId, finish, send, teardown]);

  const acceptCall = useCallback(async () => {
    const offer = offerRef.current;
    if (!offer || busyRef.current) return;
    busyRef.current = true;
    setError(null);
    try {
      const pc = await buildPeer();
      await pc.setRemoteDescription(offer);
      await flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      send({ type: "answer", sdp: answer });
      offerRef.current = null;
      if (ringTimeout.current) clearTimeout(ringTimeout.current);
      ringTimeout.current = null;
      apply("connected");
      startedAt.current = Date.now();
      ticker.current = setInterval(() => setSeconds(elapsed()), 1000);
    } catch (error) {
      send({ type: "decline" });
      teardown();
      const message = describeMicError(error);
      setError(message);
      toast.error(message);
    } finally {
      busyRef.current = false;
    }
  }, [apply, buildPeer, flushCandidates, send, teardown]);

  const declineCall = useCallback(() => {
    send({ type: "decline" });
    offerRef.current = null;
    finish("Missed voice call");
  }, [finish, send]);

  const hangup = useCallback(() => {
    send({ type: "end" });
    finish(startedAt.current ? `Voice call · ${formatDuration(elapsed())}` : "Call cancelled");
  }, [finish, send]);

  const toggleMute = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  return { state, muted, seconds, error, startCall, acceptCall, declineCall, hangup, toggleMute };
}
