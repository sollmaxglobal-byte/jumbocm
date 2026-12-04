import { getPushConfig, registerPushDevice, unregisterPushDevice } from "./push.functions";

const TOKEN_KEY = "jumbocm_fcm_token";
const INSTALLED_KEY = "jumbocm_app_installed";

type FirebaseWebConfig = {
  apiKey: string;
  projectId: string;
  messagingSenderId: string;
  appId: string;
  vapidKey: string;
};

/** Public Firebase web config (safe for the browser). Null until the project is set up. */
function firebaseConfig(): FirebaseWebConfig | null {
  const env = import.meta.env as unknown as Record<string, string | undefined>;
  const apiKey = env["VITE_FIREBASE_API_KEY"];
  const projectId = env["VITE_FIREBASE_PROJECT_ID"];
  const messagingSenderId = env["VITE_FIREBASE_MESSAGING_SENDER_ID"];
  const appId = env["VITE_FIREBASE_APP_ID"];
  const vapidKey = env["VITE_FIREBASE_VAPID_KEY"];
  if (!apiKey || !projectId || !messagingSenderId || !appId || !vapidKey) return null;
  return { apiKey, projectId, messagingSenderId, appId, vapidKey };
}

export function pushConfigured() {
  return firebaseConfig() !== null;
}

export function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadOs =
    navigator.platform === "MacIntel" &&
    (navigator as unknown as { maxTouchPoints: number }).maxTouchPoints > 1;
  return iOS || iPadOs;
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  const modes = ["standalone", "fullscreen", "minimal-ui", "window-controls-overlay"];
  return (
    modes.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches) ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function markAppInstalled() {
  try {
    localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    // Private mode / storage disabled: the display-mode check still applies.
  }
}

/**
 * True once this device has the app installed. The installed app records the flag on
 * launch, so the browser tab stops asking the user to install it again.
 */
export function appInstalled() {
  if (typeof window === "undefined") return false;
  if (isStandalone()) {
    markAppInstalled();
    return true;
  }
  try {
    return localStorage.getItem(INSTALLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function pushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export type PushStatus = "ready" | "needs-install" | "denied" | "unsupported" | "unconfigured";

/** Why push can or cannot be turned on right now, in the order that matters to the user. */
export function pushStatus(): PushStatus {
  // Standard web push needs no third-party project, so the browser is the only gate.
  if (!pushSupported()) return "unsupported";
  // iPhone/iPad only deliver web push to apps added to the Home Screen.
  if (isIos() && !isStandalone()) return "needs-install";
  if (Notification.permission === "denied") return "denied";
  return "ready";
}

/** The VAPID applicationServerKey the browser subscribes with. */
function applicationServerKey(value: string) {
  const padded = (value + "=".repeat((4 - (value.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function sameKey(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

let workerMessageBound = false;

export async function registerPushWorker() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  if (!workerMessageBound) {
    workerMessageBound = true;
    navigator.serviceWorker.addEventListener("message", (event) => {
      const data = event.data as { type?: string } | null;
      // The browser rotated this device's subscription: re-register silently so
      // background delivery keeps working.
      if (data?.type === "push-resubscribe") void enablePush().catch(() => {});
    });
  }
  return registration;
}

async function messagingInstance(registration: ServiceWorkerRegistration) {
  const config = firebaseConfig();
  if (!config) throw new Error("Push notifications are not configured");
  const { initializeApp, getApp, getApps } = await import("firebase/app");
  const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) throw new Error("Push notifications are not supported here");
  const app = getApps().length ? getApp() : initializeApp(config);
  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey: config.vapidKey,
    serviceWorkerRegistration: registration,
  });
  return { messaging, token, getToken };
}

export type EnableResult = "enabled" | "prompt" | PushStatus;

/** Safari can leave the permission promise pending forever outside a gesture. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise.catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function enablePush(): Promise<EnableResult> {
  const status = pushStatus();
  if (status !== "ready") return status;

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await withTimeout(Notification.requestPermission(), 20000);
  // Dismissed, ignored or timed out: keep the Enable button rather than
  // claiming the browser blocked notifications.
  if (permission !== "granted") return permission === "denied" ? "denied" : "prompt";

  const registration = await registerPushWorker();
  if (!registration) return "unsupported";
  await navigator.serviceWorker.ready;

  const config = await getPushConfig().catch(() => null);
  if (!config) return "unconfigured";

  // Installed app on a Firebase project: FCM tokens.
  if (config.fcm && firebaseConfig()) {
    const { token } = await messagingInstance(registration);
    await registerPushDevice({
      data: {
        endpoint: token,
        platform: isIos() ? "ios" : "android",
        userAgent: navigator.userAgent,
      },
    });
    localStorage.setItem(TOKEN_KEY, token);
    return "enabled";
  }

  // Website and app alike: standard web push, no third-party project required.
  if (!config.webPushKey) return "unconfigured";
  const key = applicationServerKey(config.webPushKey);
  let existing = await registration.pushManager.getSubscription();
  // A subscription signed with an older VAPID key can never be delivered to, so
  // replace it instead of silently reusing it (server keys can rotate).
  const subscribedWith = existing?.options?.applicationServerKey
    ? new Uint8Array(existing.options.applicationServerKey)
    : null;
  if (existing && (!subscribedWith || !sameKey(subscribedWith, key))) {
    await existing.unsubscribe().catch(() => false);
    existing = null;
  }
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    }));
  const json = subscription.toJSON() as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return "unsupported";
  await registerPushDevice({
    data: {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      platform: isIos() ? "ios" : "web",
      userAgent: navigator.userAgent,
    },
  });
  localStorage.setItem(TOKEN_KEY, json.endpoint);
  return "enabled";
}

/**
 * Turns alerts on without waiting for a tap: registers silently when the browser
 * already allows notifications, otherwise asks once. Called straight after sign-in
 * so the request still belongs to the user's gesture.
 */
export async function autoEnablePush(): Promise<EnableResult | "skipped"> {
  const status = pushStatus();
  if (status !== "ready") return status;
  // A permission sheet opened without a tap is ignored by Safari (iPhone) and
  // remembered as "dismissed" by Chrome, which then blocks the real prompt. So
  // only an already-allowed device is re-registered here; everyone else gets
  // the Enable button, whose tap is a real gesture.
  if (Notification.permission !== "granted") return "skipped";
  return enablePush();
}

export async function disablePush() {
  const endpoint = localStorage.getItem(TOKEN_KEY);
  if (endpoint) await unregisterPushDevice({ data: { endpoint } }).catch(() => {});
  localStorage.removeItem(TOKEN_KEY);

  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) return;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      return;
    }
    const config = firebaseConfig();
    if (!config) return;
    const { initializeApp, getApp, getApps } = await import("firebase/app");
    const { getMessaging, deleteToken } = await import("firebase/messaging");
    const app = getApps().length ? getApp() : initializeApp(config);
    await deleteToken(getMessaging(app));
  } catch (err) {
    console.warn("[push] could not delete FCM token", err);
  }
}

export async function pushEnabled() {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  if (localStorage.getItem(TOKEN_KEY)) return true;
  // The cached token can be missing (cleared storage, another browser profile)
  // while the browser still holds a live subscription: trust the subscription
  // and re-register it with the server.
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      localStorage.setItem(TOKEN_KEY, subscription.endpoint);
      return true;
    }
  } catch {
    // Fall through: treat the device as not registered.
  }
  return false;
}

export function pushPermission() {
  if (!pushSupported()) return "unsupported" as const;
  return Notification.permission;
}
