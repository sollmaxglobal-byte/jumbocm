// Server-only standard Web Push (VAPID) delivery. Works in every modern browser
// and in the installed app, so the website receives notifications without a
// Firebase project. Never imported by client code.
import { createECDH } from "node:crypto";
import { buildPushPayload } from "@block65/webcrypto-web-push";

export type WebPushTarget = { endpoint: string; p256dh: string; auth: string };

export type WebPushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  renotify?: boolean;
  timestamp?: number;
  requireInteraction?: boolean;
  vibrate?: number[];
  conversationId?: string;
  kind?: string;
};

const SEED_LABEL = "jumbocm-web-push-v1";

let cachedKeys: { publicKey: string; privateKey: string } | null = null;

function seedSecret() {
  return (process.env["VAPID_SEED"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
}

function b64url(bytes: Uint8Array) {
  return Buffer.from(bytes).toString("base64url");
}

/**
 * A stable VAPID key pair derived from the app's existing server secret, so the
 * browser subscription and the sender always agree without extra configuration.
 * Set VAPID_SEED to pin the pair independently of the Supabase key.
 */
export async function vapidKeys() {
  if (cachedKeys) return cachedKeys;
  const secret = seedSecret();
  if (!secret) throw new Error("Web push needs SUPABASE_SERVICE_ROLE_KEY or VAPID_SEED");

  const encoder = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", encoder.encode(secret), "HKDF", false, [
    "deriveBits",
  ]);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: encoder.encode("jumbocm-vapid"),
        info: encoder.encode(SEED_LABEL),
      },
      base,
      256,
    ),
  );

  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from(bits));
  cachedKeys = { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(bits) };
  return cachedKeys;
}

/** The applicationServerKey the browser needs to subscribe. Null when unconfigured. */
export async function webPushPublicKey(): Promise<string | null> {
  try {
    return (await vapidKeys()).publicKey;
  } catch {
    return null;
  }
}

export type WebPushResult = { sent: number; invalid: string[]; errors: string[] };

/** Sends one notification to each browser subscription. */
export async function sendWebPush(
  targets: WebPushTarget[],
  message: WebPushPayload,
): Promise<WebPushResult> {
  const unique = new Map<string, WebPushTarget>();
  for (const target of targets) {
    if (target.endpoint && target.p256dh && target.auth) unique.set(target.endpoint, target);
  }
  const list = [...unique.values()];
  const result: WebPushResult = { sent: 0, invalid: [], errors: [] };
  if (!list.length) return result;

  const keys = await vapidKeys();
  const vapid = {
    subject: process.env["VAPID_SUBJECT"] || "https://jumbocm.vercel.app",
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
  };

  for (let i = 0; i < list.length; i += 25) {
    const batch = list.slice(i, i + 25);
    await Promise.all(
      batch.map(async (target) => {
        try {
          const payload = await buildPushPayload(
            { data: message, options: { ttl: 3600, urgency: "high" } },
            {
              endpoint: target.endpoint,
              expirationTime: null,
              keys: { p256dh: target.p256dh, auth: target.auth },
            },
            vapid,
          );
          const res = await fetch(target.endpoint, {
            method: payload.method,
            headers: payload.headers as Record<string, string>,
            body: payload.body as unknown as BodyInit,
          });
          if (res.ok) {
            result.sent += 1;
            return;
          }
          // 404 / 410 mean the browser dropped this subscription for good.
          if (res.status === 404 || res.status === 410) {
            result.invalid.push(target.endpoint);
            return;
          }
          const text = (await res.text()).slice(0, 200);
          if (result.errors.length < 5) result.errors.push(`${res.status}: ${text}`);
        } catch (error) {
          if (result.errors.length < 5) result.errors.push((error as Error).message);
        }
      }),
    );
  }

  return result;
}
