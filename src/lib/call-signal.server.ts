// Server-only helpers that let a background device talk to an open call.
//
// The service worker can answer or decline from a push notification without
// loading the app, but it has no Supabase client. These helpers sign a call
// topic and broadcast one signal over Supabase Realtime's HTTP API, so the
// caller's phone stops ringing the moment the callee rejects the call.
import { createHmac, timingSafeEqual } from "node:crypto";

function secret() {
  return (
    process.env["CALL_SIGNAL_SECRET"] ||
    process.env["VAPID_SEED"] ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    ""
  ).trim();
}

function signature(topic: string, callId: string) {
  return createHmac("sha256", secret()).update(`${topic}|${callId}`).digest("base64url");
}

/** A short token the push notification carries so only this call can be declined. */
export function signCallToken(topic: string, callId: string) {
  if (!secret()) return null;
  return signature(topic, callId);
}

export function verifyCallToken(topic: string, callId: string, token: string) {
  if (!secret() || !token) return false;
  const expected = signature(topic, callId);
  const a = Buffer.from(expected);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Posts one signal to a Realtime broadcast topic as the service role. */
export async function broadcastCallSignal(topic: string, payload: unknown) {
  const url = (process.env["SUPABASE_URL"] || "").trim();
  const key = (process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
  if (!url || !key)
    throw new Error("Realtime broadcast needs SUPABASE_URL and the service role key");
  const res = await fetch(`${url.replace(/\/+$/, "")}/realtime/v1/api/broadcast`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      apikey: key,
      authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      messages: [{ topic, event: "call", payload, private: false }],
    }),
  });
  if (!res.ok) {
    throw new Error(
      `Realtime broadcast failed (${res.status}): ${(await res.text()).slice(0, 200)}`,
    );
  }
}
