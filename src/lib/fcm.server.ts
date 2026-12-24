// Server-only Firebase Cloud Messaging (HTTP v1) sender.
// Never imported by client code: it reads the Firebase service account.

export type FcmPayload = {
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
  answerUrl?: string;
  callId?: string;
  topic?: string;
  token?: string;
  /** Scheduled group meeting this notification rings for. */
  meetingId?: string;
};

type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string };

function readServiceAccount(): ServiceAccount | null {
  const raw = process.env["FIREBASE_SERVICE_ACCOUNT_JSON"]?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id,
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      console.error("[fcm] FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON");
    }
  }
  const projectId = process.env["FIREBASE_PROJECT_ID"];
  const clientEmail = process.env["FIREBASE_CLIENT_EMAIL"];
  const privateKey = process.env["FIREBASE_PRIVATE_KEY"]?.replace(/\\n/g, "\n");
  if (projectId && clientEmail && privateKey) return { projectId, clientEmail, privateKey };
  return null;
}

export function fcmConfigured() {
  return readServiceAccount() !== null;
}

function base64Url(input: ArrayBuffer | Uint8Array | string) {
  const bytes =
    typeof input === "string"
      ? new TextEncoder().encode(input)
      : input instanceof Uint8Array
        ? input
        : new Uint8Array(input);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToDer(pem: string) {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const der = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) der[i] = binary.charCodeAt(i);
  return der;
}

let cached: { accessToken: string; expiresAt: number; projectId: string } | null = null;

async function accessToken(account: ServiceAccount) {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached;

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64Url(
    JSON.stringify({
      iss: account.clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToDer(account.privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  const assertion = `${header}.${claims}.${base64Url(signature)}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`Firebase auth failed: ${json.error ?? res.status}`);
  }
  cached = {
    accessToken: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    projectId: account.projectId,
  };
  return cached;
}

export type FcmResult = {
  sent: number;
  failed: number;
  invalidTokens: string[];
  errors: string[];
};

/**
 * Sends one message to each FCM registration token.
 * Invalid/unregistered tokens are reported so the caller can prune them.
 */
export async function sendFcm(tokens: string[], message: FcmPayload): Promise<FcmResult> {
  const account = readServiceAccount();
  if (!account) throw new Error("Firebase Cloud Messaging is not configured");
  const unique = [...new Set(tokens.filter(Boolean))];
  if (!unique.length) return { sent: 0, failed: 0, invalidTokens: [], errors: [] };

  const { accessToken: bearer, projectId } = await accessToken(account);
  const data: Record<string, string> = { title: message.title, body: message.body };
  if (message.url) data["url"] = message.url;
  if (message.tag) data["tag"] = message.tag;
  if (message.icon) data["icon"] = message.icon;
  if (message.renotify) data["renotify"] = "1";
  if (message.timestamp) data["timestamp"] = String(message.timestamp);
  if (message.requireInteraction) data["requireInteraction"] = "1";
  if (message.vibrate?.length) data["vibrate"] = message.vibrate.join(",");
  if (message.conversationId) data["conversationId"] = message.conversationId;
  if (message.kind) data["kind"] = message.kind;
  // A call notification must stay answerable/declinable without the app open.
  if (message.answerUrl) data["answerUrl"] = message.answerUrl;
  if (message.callId) data["callId"] = message.callId;
  if (message.topic) data["topic"] = message.topic;
  if (message.token) data["token"] = message.token;
  if (message.meetingId) data["meetingId"] = message.meetingId;

  const result: FcmResult = { sent: 0, failed: 0, invalidTokens: [], errors: [] };

  // Small batches keep the fan-out fast without tripping FCM rate limits.
  for (let i = 0; i < unique.length; i += 25) {
    const batch = unique.slice(i, i + 25);
    await Promise.all(
      batch.map(async (token) => {
        try {
          const res = await fetch(`https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`, {
            method: "POST",
            headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              message: {
                token,
                data,
                webpush: { headers: { Urgency: "high", TTL: "3600" } },
              },
            }),
          });
          if (res.ok) {
            result.sent += 1;
            return;
          }
          const text = (await res.text()).slice(0, 300);
          result.failed += 1;
          const gone = /UNREGISTERED|INVALID_ARGUMENT|NOT_FOUND|registration token/i.test(text);
          if (gone) result.invalidTokens.push(token);
          if (result.errors.length < 5) result.errors.push(`${res.status}: ${text}`);
        } catch (err) {
          result.failed += 1;
          if (result.errors.length < 5) result.errors.push((err as Error).message);
        }
      }),
    );
  }

  return result;
}
