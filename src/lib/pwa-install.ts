import { markAppInstalled } from "./push-client";

/**
 * PWA install helpers.
 *
 * Chrome/Android only offer the native install prompt when the site registers a
 * service worker that handles `fetch`, so the worker is registered from the root
 * layout on every page (not just the dashboard).
 *
 * `beforeinstallprompt` fires once, and the deferred event is stashed by the
 * inline script in `__root.tsx` before React mounts — listening for it here would
 * miss it on a cold load.
 */

export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type PromptWindow = Window & { __jumboInstallPrompt?: InstallPromptEvent | null };

const READY_EVENT = "jumbo:installready";

function deferredPrompt(): InstallPromptEvent | null {
  if (typeof window === "undefined") return null;
  return (window as PromptWindow).__jumboInstallPrompt ?? null;
}

/** True when the browser has handed us an install prompt we can show on demand. */
export function installPromptReady() {
  return deferredPrompt() !== null;
}

/** Fires when the install prompt becomes available or the app got installed. */
export function onInstallStateChange(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(READY_EVENT, callback);
  return () => window.removeEventListener(READY_EVENT, callback);
}

/**
 * Show the native install sheet. Returns "unavailable" when the browser has not
 * offered a prompt (iOS Safari, Firefox, in-app browsers, or before the service
 * worker is active) so the caller can show manual steps instead.
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = deferredPrompt();
  if (!event) return "unavailable";

  // The event can only be used once.
  (window as PromptWindow).__jumboInstallPrompt = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  if (outcome === "accepted") markAppInstalled();
  return outcome;
}

/** Facebook/Instagram/TikTok etc. cannot install PWAs — the user must open a real browser. */
export function isInAppBrowser() {
  if (typeof navigator === "undefined") return false;
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|; wv\)/i.test(
    navigator.userAgent,
  );
}

/** Register the service worker everywhere so installability never depends on the page. */
export function registerAppWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .catch((error) => console.warn("[pwa] service worker registration failed", error));
}
