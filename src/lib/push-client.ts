import { getPushConfig, registerPushDevice, unregisterPushDevice } from "./push.functions";

const TOKEN_KEY = "jumbocm_fcm_token";
const AUTO_ASK_KEY = "jumbocm_push_asked";
const INSTALLED_KEY = "jumbocm_app_installed";

// Why the last enable attempt could not get a signing key, so the UI can say it.
let lastConfigError: string | null = null;

export function pushConfigError() {
  return lastConfigError;
}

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

export type PushStatus =
  "ready" | "needs-install" | "denied" | "embedded" | "unsupported" | "unconfigured";

/** True when the app runs inside another page (the editor preview window). */
export function embeddedInFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/** Why push can or cannot be turned on right now, in the order that matters to the user. */
export function pushStatus(): PushStatus {
  // Standard web push needs no third-party project, so the browser is the only gate.
  if (!pushSupported()) return "unsupported";
  // iPhone/iPad only deliver web push to apps added to the Home Screen.
  if (isIos() && !isStandalone()) return "needs-install";
  if (Notification.permission === "denied") {
    // A frame the host did not allow notifications in reports "denied" without
    // ever asking, so send the user to the app's own window instead of settings.
    return embeddedInFrame() ? "embedded" : "denied";
  }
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

export async function registerPushWorker() {
  if (!pushSupported()) return null;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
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

export type EnableResult = "enabled" | PushStatus;

export async function enablePush(): Promise<EnableResult> {
  const status = pushStatus();
  if (status !== "ready") return status;

  const permission =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return "denied";

  const registration = await registerPushWorker();
  if (!registration) return "unsupported";
  await navigator.serviceWorker.ready;

  lastConfigError = null;
  const config = await getPushConfig().catch((error) => {
    lastConfigError = `Could not reach the notification service: ${(error as Error).message}`;
    return null;
  });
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
  if (!config.webPushKey) {
    lastConfigError = config.reason ?? "Push signing keys are not configured on the server";
    return "unconfigured";
  }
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

/** Resolves on the user's next tap or keypress. */
function nextGesture(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      document.removeEventListener("pointerdown", done, true);
      document.removeEventListener("keydown", done, true);
      resolve();
    };
    document.addEventListener("pointerdown", done, true);
    document.addEventListener("keydown", done, true);
  });
}

/** True when the current code still runs inside the user's tap. */
function insideGesture() {
  const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } })
    .userActivation;
  return activation ? activation.isActive : true;
}

/**
 * Turns alerts on without waiting for a tap: registers silently when the browser
 * already allows notifications, otherwise asks once.
 *
 * Phones only show their notification sheet for a real tap and silently drop a
 * request made while the page loads, so when there is no tap in progress we wait
 * for the user's next one and ask inside it.
 */
export async function autoEnablePush(): Promise<EnableResult | "skipped"> {
  const status = pushStatus();
  if (status !== "ready") return status;
  if (Notification.permission === "granted") return enablePush();
  try {
    if (sessionStorage.getItem(AUTO_ASK_KEY) === "1") return "skipped";
    sessionStorage.setItem(AUTO_ASK_KEY, "1");
  } catch {
    // Storage disabled: one prompt is still worth it.
  }
  if (!insideGesture()) await nextGesture();
  if (pushStatus() !== "ready") return pushStatus();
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

/**
 * Tells the service worker the app itself has the incoming call on screen, so a
 * call notification that was about to ring the phone can stay quiet.
 */
export function notifyServiceWorkerCallOpened(callId: string | null) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !callId) return;
  const message = { type: "call-open-ack", callId };
  try {
    navigator.serviceWorker.controller?.postMessage(message);
    void navigator.serviceWorker.ready
      .then((registration) => registration.active?.postMessage(message))
      .catch(() => {});
  } catch {
    // No worker: the call still rings on screen.
  }
}

/**
 * Tells the service worker a call is no longer ringing (answered or ended), so
 * the background ringtone notification stops instead of ringing on.
 */
export function notifyServiceWorkerCallEnded(tag: string) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || !tag) return;
  const message = { type: "call-ended", tag };
  try {
    navigator.serviceWorker.controller?.postMessage(message);
    void navigator.serviceWorker.ready
      .then((registration) => registration.active?.postMessage(message))
      .catch(() => {});
  } catch {
    // No worker yet: the notification stops on its own after its ring window.
  }
}
