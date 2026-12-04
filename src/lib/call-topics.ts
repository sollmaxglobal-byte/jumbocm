// Pure call-signaling vocabulary, safe to import from the server and the client.
//
// Every call rings on the *callee's* inbox channel, so one topic carries the
// offer, the answer, the ICE candidates and the hang-up. That is also why a
// phone that was asleep can join a call in progress: the caller keeps offering
// on this topic until somebody answers.

export type CallRole = "user" | "admin";

/** Every admin listens here; a customer calls support by ringing this topic. */
export const ADMIN_CALL_INBOX = "support-calls-admins";

/** A single customer's personal ring channel. */
export function userCallInbox(userId: string) {
  return `support-calls-user-${userId}`;
}

export type CallSignal =
  | { type: "offer"; sdp: RTCSessionDescriptionInit }
  | { type: "answer"; sdp: RTCSessionDescriptionInit }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  /** The callee opened the app from the notification and asks for the offer again. */
  | { type: "ready" }
  | { type: "decline" }
  | { type: "end" };

export type CallEnvelope = {
  callId: string;
  conversationId: string;
  /** Who is ringing, so the callee sees a real name instead of "Customer". */
  fromName?: string;
  signal: CallSignal;
};

export function newCallId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `call-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
