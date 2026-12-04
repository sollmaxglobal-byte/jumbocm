import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { notifySupportCall } from "@/lib/support.functions";
import { describeMicError } from "@/lib/mic-permission";
import {
  ADMIN_CALL_INBOX,
  newCallId,
  userCallInbox,
  type CallEnvelope,
  type CallRole,
  type CallSignal,
} from "@/lib/call-topics";
import { logCallMessage } from "@/lib/support-calls";
import {
  playCallConnectedSound,
  playCallEndedSound,
  startRingtone,
  stopRingtone,
} from "@/lib/sounds";
import { keepCallInBackground } from "@/lib/call-background";
import { notifyServiceWorkerCallEnded } from "@/lib/push-client";

export type CallState = "idle" | "calling" | "incoming" | "connected";

export type StartCallOptions = {
  conversationId: string;
  peerName: string;
  /** The customer's account id — the admin needs it to ring their phone. */
  customerId?: string | null;
};

const ICE: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

/** How long a call rings before it gives up on its own. */
const RING_TIMEOUT = 60000;
/** The offer is repeated while ringing, so a phone that was asleep still gets it. */
const OFFER_RETRY = 4000;

/** Remote audio gain when the loudspeaker is on (an element caps at 100%). */
const SPEAKER_GAIN = 2;
const EARPIECE_VOLUME = 0.9;

/** "Answer" on the notification opens the app with ?call=<id>&answer=1. */
function readPendingAnswer() {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const target = params.get("call");
  return target && params.get("answer") === "1" ? target : null;
}

const formatDuration = (total: number) =>
  `${Math.floor(total / 60)}m ${String(total % 60).padStart(2, "0")}s`;

/**
 * WhatsApp-style voice calls between a customer and the admin team.
 *
 * Every call rings on the callee's inbox channel (`support-calls-user-<id>` for
 * a customer, `support-calls-admins` for the team). The caller joins that same
 * channel for the length of the call, so the offer, the answer, the ICE
 * candidates and the hang-up all travel one way. Because the offer is repeated
 * until the call is answered, a phone that was in the background — or that
 * opened the app from the call notification — still joins the call in progress.
 */
export function useSupportCall({
  role,
  userId,
  callerName,
}: {
  role: CallRole;
  userId: string | null;
  /** The signed-in user's display name, shown to the other side. */
  callerName: string;
}) {
  const [state, setState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [peerName, setPeerName] = useState(role === "user" ? "JumboCM Support" : "Customer");
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const stateRef = useRef<CallState>("idle");
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Web Audio gain that carries the remote voice in loudspeaker mode. */
  const remoteRef = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);
  const speakerRef = useRef(false);
  /** Notification tag of the ringing call, so its background ring can stop. */
  const callTagRef = useRef<string | null>(null);
  const offerRef = useRef<RTCSessionDescriptionInit | null>(null);
  const queueRef = useRef<RTCIceCandidateInit[]>([]);
  const startedAt = useRef<number | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const ringTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const offerTimer = useRef<number | null>(null);
  const busyRef = useRef(false);

  const channels = useRef(new Map<string, ReturnType<typeof supabase.channel>>());
  const callId = useRef<string | null>(null);
  const topic = useRef<string | null>(null);
  const conversation = useRef<string | null>(null);
  /** Set when the app was opened from a call notification's "Answer" button. */
  const pendingAnswer = useRef<string | null>(readPendingAnswer());
  const callerNameRef = useRef(callerName);
  callerNameRef.current = callerName;
  const handleRef = useRef<(envelope: CallEnvelope) => void>(() => {});
  const acceptRef = useRef<() => Promise<void>>(async () => {});

  const inbox = role === "user" ? (userId ? userCallInbox(userId) : null) : ADMIN_CALL_INBOX;

  const apply = useCallback((next: CallState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const ensureChannel = useCallback(async (name: string) => {
    const existing = channels.current.get(name);
    if (existing) return existing;
    const channel = supabase.channel(name, { config: { broadcast: { self: false } } });
    channel.on("broadcast", { event: "call" }, ({ payload }) => {
      void handleRef.current(payload as CallEnvelope);
    });
    const subscribed = new Promise<void>((resolve) => {
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          resolve();
        }
      });
    });
    channels.current.set(name, channel);
    await subscribed;
    return channel;
  }, []);

  const sendTo = useCallback((name: string, envelope: CallEnvelope) => {
    const channel = channels.current.get(name);
    if (!channel) return;
    void channel.send({ type: "broadcast", event: "call", payload: envelope });
  }, []);

  const sendSignal = useCallback(
    (signal: CallSignal) => {
      if (!topic.current || !callId.current || !conversation.current) return;
      sendTo(topic.current, {
        callId: callId.current,
        conversationId: conversation.current,
        fromName: callerNameRef.current,
        signal,
      });
    },
    [sendTo],
  );

  const elapsed = () =>
    startedAt.current ? Math.round((Date.now() - startedAt.current) / 1000) : 0;

  const teardown = useCallback(() => {
    stopRingtone();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
      audioRef.current.muted = false;
    }
    if (remoteRef.current) {
      try {
        remoteRef.current.gain.gain.value = 0;
        void remoteRef.current.ctx.close().catch(() => {});
      } catch {
        /* the context may already be closed */
      }
      remoteRef.current = null;
    }
    speakerRef.current = false;
    setSpeaker(false);
    if (ticker.current) clearInterval(ticker.current);
    if (ringTimeout.current) clearTimeout(ringTimeout.current);
    if (offerTimer.current !== null) window.clearInterval(offerTimer.current);
    ticker.current = null;
    ringTimeout.current = null;
    offerTimer.current = null;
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
    // Leave the callee's channel subscribed only if it is our own inbox.
    const used = topic.current;
    if (used && used !== inbox) {
      const channel = channels.current.get(used);
      if (channel) {
        channels.current.delete(used);
        void supabase.removeChannel(channel);
      }
    }
    topic.current = null;
    callId.current = null;
    conversation.current = null;
    startedAt.current = null;
    setMuted(false);
    setSeconds(0);
    setActiveConversationId(null);
    apply("idle");
  }, [apply, inbox]);

  const finish = useCallback(
    (summary: string | null) => {
      const id = conversation.current;
      teardown();
      if (id && summary) void logCallMessage(id, role, summary).catch(() => {});
    },
    [role, teardown],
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

  /**
   * Routes the remote voice to the loudspeaker or the earpiece. Speaker mode
   * lifts the call above the audio element's 100% ceiling through a small Web
   * Audio gain; the earpiece path is plain element playback, so a browser that
   * cannot build the graph still gets normal call audio.
   */
  const applySpeaker = useCallback((on: boolean) => {
    speakerRef.current = on;
    setSpeaker(on);
    const audio = audioRef.current;
    if (!audio) return;

    if (!on) {
      if (remoteRef.current) remoteRef.current.gain.gain.value = 0;
      audio.muted = false;
      audio.volume = EARPIECE_VOLUME;
      return;
    }

    try {
      const stream = audio.srcObject as MediaStream | null;
      if (!remoteRef.current && stream) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          const ctx = new Ctor();
          void ctx.resume().catch(() => {});
          const source = ctx.createMediaStreamSource(stream);
          const gain = ctx.createGain();
          gain.gain.value = SPEAKER_GAIN;
          source.connect(gain).connect(ctx.destination);
          remoteRef.current = { ctx, gain };
        }
      }
      if (remoteRef.current) {
        remoteRef.current.gain.gain.value = SPEAKER_GAIN;
        audio.muted = true;
      } else {
        // No graph: the element at full volume is the loudest we can go.
        audio.muted = false;
        audio.volume = 1;
      }
    } catch {
      audio.muted = false;
      audio.volume = 1;
    }
  }, []);

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    const pending = queueRef.current;
    queueRef.current = [];
    for (const candidate of pending) {
      await pc.addIceCandidate(candidate).catch(() => {});
    }
  }, []);

  const buildPeer = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new DOMException("Voice calls are not supported here", "NotSupportedError");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    streamRef.current = stream;
    const pc = new RTCPeerConnection(ICE);
    pcRef.current = pc;
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    pc.onicecandidate = (event) => {
      if (event.candidate) sendSignal({ type: "ice", candidate: event.candidate.toJSON() });
    };
    pc.ontrack = (event) => {
      const audio = ensureAudio();
      audio.srcObject = event.streams[0];
      void audio.play().catch(() => {});
      // Apply the current speaker choice to the freshly attached stream.
      applySpeaker(speakerRef.current);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected" && !startedAt.current) {
        startedAt.current = Date.now();
        if (ringTimeout.current) clearTimeout(ringTimeout.current);
        if (offerTimer.current !== null) window.clearInterval(offerTimer.current);
        offerTimer.current = null;
        apply("connected");
        ticker.current = setInterval(() => setSeconds(elapsed()), 1000);
      }
      if (pc.connectionState === "failed") finish("Voice call failed");
    };
    return pc;
  }, [apply, applySpeaker, ensureAudio, finish, sendSignal]);

  const sendOffer = useCallback(() => {
    const pc = pcRef.current;
    if (!pc?.localDescription) return;
    sendSignal({ type: "offer", sdp: pc.localDescription.toJSON() });
  }, [sendSignal]);

  const handleSignal = useCallback(
    async (envelope: CallEnvelope) => {
      const signal = envelope?.signal;
      if (!signal || !envelope.callId || !envelope.conversationId) return;

      if (signal.type === "offer") {
        // A repeated offer for the call we are already handling is expected.
        if (stateRef.current !== "idle") return;
        callId.current = envelope.callId;
        conversation.current = envelope.conversationId;
        topic.current = inbox;
        offerRef.current = signal.sdp;
        setActiveConversationId(envelope.conversationId);
        setPeerName(
          (envelope.fromName || "").trim() || (role === "user" ? "JumboCM Support" : "Customer"),
        );
        apply("incoming");
        if (pendingAnswer.current === envelope.conversationId) {
          pendingAnswer.current = null;
          void acceptRef.current();
        }
        return;
      }

      if (signal.type === "ready") {
        // The callee just opened the app: stop waiting and ring it again now.
        if (stateRef.current === "calling") sendOffer();
        return;
      }

      if (envelope.callId !== callId.current) return;

      if (signal.type === "answer") {
        if (stateRef.current === "incoming") {
          // Another agent picked the call up first.
          teardown();
          return;
        }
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
    [apply, finish, flushCandidates, inbox, role, sendOffer, teardown],
  );

  handleRef.current = handleSignal;

  // Ring on this person's inbox for as long as they are signed in.
  useEffect(() => {
    if (!inbox) return;
    void ensureChannel(inbox).then(() => {
      // Opened from the notification's Answer button: ask the caller to repeat
      // the offer instead of waiting for its next retry.
      if (pendingAnswer.current) {
        sendTo(inbox, {
          callId: "",
          conversationId: pendingAnswer.current,
          signal: { type: "ready" },
        });
      }
    });
    const open = channels.current;
    return () => {
      for (const channel of open.values()) void supabase.removeChannel(channel);
      open.clear();
    };
  }, [inbox, ensureChannel, sendTo]);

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

    // A ringing call also rings through the phone's notification. Once the call
    // is answered (or over) that background ring has to stop.
    if ((state === "incoming" || state === "calling") && callId.current) {
      callTagRef.current = `support-call-${callId.current}`;
    } else if (callTagRef.current) {
      notifyServiceWorkerCallEnded(callTagRef.current);
      callTagRef.current = null;
    }

    previousState.current = state;
  }, [state]);

  // An unanswered incoming call ends by itself instead of ringing forever.
  useEffect(() => {
    if (state !== "incoming") return;
    const timer = setTimeout(() => {
      if (stateRef.current === "incoming") {
        sendSignal({ type: "decline" });
        finish("Missed voice call");
      }
    }, RING_TIMEOUT);
    return () => clearTimeout(timer);
  }, [state, sendSignal, finish]);

  const startCall = useCallback(
    async ({ conversationId, peerName: name, customerId }: StartCallOptions) => {
      if (!conversationId || stateRef.current !== "idle" || busyRef.current) return;
      const target =
        role === "user" ? ADMIN_CALL_INBOX : customerId ? userCallInbox(customerId) : null;
      if (!target) {
        toast.error("This customer cannot receive calls yet");
        return;
      }
      busyRef.current = true;
      setError(null);
      try {
        const pc = await buildPeer();
        const id = newCallId();
        callId.current = id;
        conversation.current = conversationId;
        topic.current = target;
        setActiveConversationId(conversationId);
        setPeerName(name);
        await ensureChannel(target);
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        apply("calling");
        sendSignal({ type: "offer", sdp: offer });
        notifySupportCall({ data: { conversationId, callId: id } }).catch(() => {});
        // Keep offering until the other phone joins the call.
        offerTimer.current = window.setInterval(() => {
          if (stateRef.current === "calling") sendOffer();
        }, OFFER_RETRY);
        ringTimeout.current = setTimeout(() => {
          if (stateRef.current === "calling") {
            sendSignal({ type: "end" });
            finish("No answer");
          }
        }, RING_TIMEOUT);
      } catch (caught) {
        teardown();
        const message = describeMicError(caught);
        setError(message);
        toast.error(message);
      } finally {
        busyRef.current = false;
      }
    },
    [apply, buildPeer, ensureChannel, finish, role, sendOffer, sendSignal, teardown],
  );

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
      sendSignal({ type: "answer", sdp: answer });
      offerRef.current = null;
      if (ringTimeout.current) clearTimeout(ringTimeout.current);
      ringTimeout.current = null;
      apply("connected");
      startedAt.current = Date.now();
      ticker.current = setInterval(() => setSeconds(elapsed()), 1000);
    } catch (caught) {
      sendSignal({ type: "decline" });
      teardown();
      const message = describeMicError(caught);
      setError(message);
      toast.error(message);
    } finally {
      busyRef.current = false;
    }
  }, [apply, buildPeer, flushCandidates, sendSignal, teardown]);

  acceptRef.current = acceptCall;

  const declineCall = useCallback(() => {
    sendSignal({ type: "decline" });
    offerRef.current = null;
    finish("Missed voice call");
  }, [finish, sendSignal]);

  const hangup = useCallback(() => {
    sendSignal({ type: "end" });
    finish(startedAt.current ? `Voice call · ${formatDuration(elapsed())}` : "Call cancelled");
  }, [finish, sendSignal]);

  const toggleMute = useCallback(() => {
    const track = streamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  const toggleSpeaker = useCallback(() => applySpeaker(!speakerRef.current), [applySpeaker]);

  // A live call must survive a locked screen or a backgrounded app: keep the
  // page awake and tell the OS it is ongoing audio until the call ends.
  useEffect(() => {
    if (state === "idle") return;
    const background = keepCallInBackground(peerName, hangup);
    return () => background.stop();
  }, [state, peerName, hangup]);

  return {
    state,
    muted,
    speaker,
    seconds,
    error,
    peerName,
    activeConversationId,
    startCall,
    acceptCall,
    declineCall,
    hangup,
    toggleMute,
    toggleSpeaker,
  };
}

export type SupportCallController = ReturnType<typeof useSupportCall>;
