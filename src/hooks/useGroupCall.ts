import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { describeMicError } from "@/lib/mic-permission";
import type { GroupCall } from "@/hooks/useGroupChat";

/**
 * In-app group voice call.
 *
 * Everybody who joins a scheduled call opens a direct audio connection to every
 * other member in the room (a full mesh) and the signaling travels over one
 * Supabase Realtime broadcast channel per call. No external meeting service is
 * involved: the "Join" button puts the member straight into the call inside the
 * app, and "Leave" takes them out again while the others keep talking.
 */

const ICE: RTCConfiguration = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const EVENT = "group-call";

export type GroupPeer = { id: string; name: string; stream: MediaStream | null };

type Signal =
  /** A member just walked into the room. */
  | { type: "join"; from: string; name: string }
  /** The room answers a newcomer and says who has to make the offer. */
  | { type: "here"; from: string; name: string; offerToYou: boolean }
  | { type: "offer"; from: string; to: string; name: string; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; from: string; to: string; candidate: RTCIceCandidateInit }
  | { type: "leave"; from: string };

function newId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `peer-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function useGroupCall() {
  const [active, setActive] = useState<GroupCall | null>(null);
  const [peers, setPeers] = useState<GroupPeer[]>([]);
  const [muted, setMuted] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const localRef = useRef<MediaStream | null>(null);
  const pcs = useRef(new Map<string, RTCPeerConnection>());
  const pendingIce = useRef(new Map<string, RTCIceCandidateInit[]>());
  const audios = useRef(new Map<string, HTMLAudioElement>());
  const myId = useRef("");
  const myName = useRef("Member");
  const live = useRef(false);
  const busy = useRef(false);

  const handleRef = useRef<(signal: Signal) => void>(() => {});

  const publish = useCallback((signal: Signal) => {
    const channel = channelRef.current;
    if (!channel) return;
    void channel.send({ type: "broadcast", event: EVENT, payload: signal });
  }, []);

  const notePeer = useCallback((peerId: string, name: string) => {
    setPeers((prev) => {
      const found = prev.find((peer) => peer.id === peerId);
      if (found) {
        return found.name === name
          ? prev
          : prev.map((peer) => (peer.id === peerId ? { ...peer, name } : peer));
      }
      return [...prev, { id: peerId, name: name || "Member", stream: null }];
    });
  }, []);

  const dropPeer = useCallback((peerId: string) => {
    const pc = pcs.current.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.close();
      pcs.current.delete(peerId);
    }
    pendingIce.current.delete(peerId);
    const audio = audios.current.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
      audios.current.delete(peerId);
    }
    setPeers((prev) => prev.filter((peer) => peer.id !== peerId));
  }, []);

  const createPeer = useCallback(
    (peerId: string, name: string) => {
      const existing = pcs.current.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection(ICE);
      pcs.current.set(peerId, pc);
      const local = localRef.current;
      if (local) for (const track of local.getTracks()) pc.addTrack(track, local);
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          publish({
            type: "ice",
            from: myId.current,
            to: peerId,
            candidate: event.candidate.toJSON(),
          });
        }
      };
      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        notePeer(peerId, name);
        setPeers((prev) => prev.map((peer) => (peer.id === peerId ? { ...peer, stream } : peer)));
        let audio = audios.current.get(peerId);
        if (!audio) {
          audio = document.createElement("audio");
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audio.style.display = "none";
          document.body.appendChild(audio);
          audios.current.set(peerId, audio);
        }
        audio.srcObject = stream;
        void audio.play().catch(() => {});
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") dropPeer(peerId);
      };
      return pc;
    },
    [dropPeer, notePeer, publish],
  );

  const offerTo = useCallback(
    async (peerId: string, name: string) => {
      if (pcs.current.has(peerId)) return;
      const pc = createPeer(peerId, name);
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      publish({
        type: "offer",
        from: myId.current,
        to: peerId,
        name: myName.current,
        sdp: offer,
      });
    },
    [createPeer, publish],
  );

  const handle = useCallback(
    (signal: Signal) => {
      if (!live.current || !signal || signal.from === myId.current) return;

      if (signal.type === "join") {
        notePeer(signal.from, signal.name);
        // Exactly one side of a pair offers, decided by peer id, so two people
        // arriving at the same moment can never collide.
        const offerToThem = myId.current < signal.from;
        publish({
          type: "here",
          from: myId.current,
          name: myName.current,
          offerToYou: !offerToThem,
        });
        if (offerToThem) void offerTo(signal.from, signal.name);
        return;
      }

      if (signal.type === "here") {
        notePeer(signal.from, signal.name);
        if (signal.offerToYou) void offerTo(signal.from, signal.name);
        return;
      }

      if (signal.type === "leave") {
        dropPeer(signal.from);
        return;
      }

      if (signal.to !== myId.current) return;

      if (signal.type === "offer") {
        void (async () => {
          notePeer(signal.from, signal.name);
          const pc = createPeer(signal.from, signal.name);
          await pc.setRemoteDescription(signal.sdp);
          const queued = pendingIce.current.get(signal.from) ?? [];
          pendingIce.current.delete(signal.from);
          for (const candidate of queued) await pc.addIceCandidate(candidate).catch(() => {});
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          publish({ type: "answer", from: myId.current, to: signal.from, sdp: answer });
        })();
        return;
      }

      if (signal.type === "answer") {
        void (async () => {
          const pc = pcs.current.get(signal.from);
          if (!pc) return;
          await pc.setRemoteDescription(signal.sdp);
          const queued = pendingIce.current.get(signal.from) ?? [];
          pendingIce.current.delete(signal.from);
          for (const candidate of queued) await pc.addIceCandidate(candidate).catch(() => {});
        })();
        return;
      }

      if (signal.type === "ice") {
        const pc = pcs.current.get(signal.from);
        if (!pc?.remoteDescription) {
          const queue = pendingIce.current.get(signal.from) ?? [];
          queue.push(signal.candidate);
          pendingIce.current.set(signal.from, queue);
          return;
        }
        void pc.addIceCandidate(signal.candidate).catch(() => {});
      }
    },
    [createPeer, dropPeer, notePeer, offerTo, publish],
  );

  handleRef.current = handle;

  const leave = useCallback(() => {
    if (!live.current) return;
    publish({ type: "leave", from: myId.current });
    live.current = false;
    const channel = channelRef.current;
    channelRef.current = null;
    if (channel) void supabase.removeChannel(channel);
    for (const peerId of [...pcs.current.keys()]) dropPeer(peerId);
    localRef.current?.getTracks().forEach((track) => track.stop());
    localRef.current = null;
    for (const audio of audios.current.values()) {
      audio.pause();
      audio.srcObject = null;
      audio.remove();
    }
    audios.current.clear();
    setPeers([]);
    setActive(null);
    setMuted(false);
  }, [dropPeer, publish]);

  const join = useCallback(
    async (call: GroupCall, name: string) => {
      if (live.current || busy.current) return;
      busy.current = true;
      setJoining(true);
      setError(null);
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new DOMException("Voice calls are not supported here", "NotSupportedError");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        localRef.current = stream;
        myName.current = (name || "").trim() || "Member";
        myId.current = newId();
        const channel = supabase.channel(`group-call-${call.id}`, {
          config: { broadcast: { self: false } },
        });
        channel.on("broadcast", { event: EVENT }, ({ payload }) => {
          handleRef.current(payload as Signal);
        });
        const status = await new Promise<string>((resolve) => {
          channel.subscribe((next) => {
            if (next === "SUBSCRIBED" || next === "CHANNEL_ERROR" || next === "TIMED_OUT") {
              resolve(next);
            }
          });
        });
        channelRef.current = channel;
        if (status !== "SUBSCRIBED") {
          throw new Error("Could not reach the call room. Check your connection and try again.");
        }
        live.current = true;
        setActive(call);
        setPeers([]);
        setMuted(false);
        publish({ type: "join", from: myId.current, name: myName.current });
      } catch (caught) {
        localRef.current?.getTracks().forEach((track) => track.stop());
        localRef.current = null;
        const channel = channelRef.current;
        channelRef.current = null;
        if (channel) void supabase.removeChannel(channel);
        live.current = false;
        setActive(null);
        setError(
          caught instanceof DOMException
            ? describeMicError(caught)
            : ((caught as Error)?.message ?? describeMicError(caught)),
        );
      } finally {
        busy.current = false;
        setJoining(false);
      }
    },
    [publish],
  );

  const toggleMute = useCallback(() => {
    const track = localRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }, []);

  // Walking away from the page must not leave a dangling call behind.
  useEffect(() => () => leave(), [leave]);

  return { active, peers, muted, joining, error, join, leave, toggleMute };
}

export type GroupCallController = ReturnType<typeof useGroupCall>;
