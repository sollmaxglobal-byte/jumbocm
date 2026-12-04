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

function env(name: string) {
  return (process.env[name] || "").trim();
}

/** Explicit VAPID_SEED pins the pair so rotating the Supabase key never breaks subscriptions. */
function seedSecret() {
  return env("VAPID_SEED") || env("SUPABASE_SERVICE_ROLE_KEY");
}

function b64url(bytes: Uint8Array) {
  return Buffer.from(bytes).toString("base64url");
}

/** Accepts base64url or standard base64, padded or not. */
function decodeBase64(value: string): Buffer | null {
  const normalized = value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (!normalized || !/^[A-Za-z0-9_-]+$/.test(normalized)) return null;
  const bytes = Buffer.from(normalized, "base64url");
  return bytes.length ? bytes : null;
}

/** The uncompressed P-256 point (65 bytes) that belongs to a private scalar. */
function publicKeyFor(privateKey: Buffer) {
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(privateKey);
  return ecdh.getPublicKey();
}

/**
 * VAPID keys configured in the dashboard. The public half is recomputed from the
 * private scalar, so a stale public value can never produce undeliverable
 * pushes (the browser would subscribe with a key the sender cannot sign with).
 */
function configuredKeys() {
  const privateKey = decodeBase64(env("VAPID_PRIVATE_KEY"));
  if (!privateKey || privateKey.length !== 32) return null;
  try {
    return { publicKey: b64url(publicKeyFor(privateKey)), privateKey: b64url(privateKey) };
  } catch (error) {
    console.error("[push] VAPID_PRIVATE_KEY is not a valid P-256 key", error);
    return null;
  }
}

/**
 * The VAPID key pair the browser subscribes with and the sender signs with.
 *
 * Order matters: an explicitly configured VAPID key pair wins, then a pinned
 * VAPID_SEED, then the Supabase service key. Deriving from the service key means
 * rotating it would silently invalidate every subscription, so a pinned seed is
 * always preferable.
 */
export async function vapidKeys() {
  if (cachedKeys) return cachedKeys;

  const configured = configuredKeys();
  if (configured) {
    cachedKeys = configured;
    return cachedKeys;
  }

  const secret = seedSecret();
  if (!secret) {
    throw new Error(
      "Web push needs VAPID_PRIVATE_KEY (with VAPID_PUBLIC_KEY), VAPID_SEED or SUPABASE_SERVICE_ROLE_KEY",
    );
  }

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

  cachedKeys = { publicKey: b64url(publicKeyFor(Buffer.from(bits))), privateKey: b64url(bits) };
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
