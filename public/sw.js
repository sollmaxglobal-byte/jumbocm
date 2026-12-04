/* JumboCM push service worker.
   Renders WhatsApp-style message notifications for both the website and the
   installed app. No app-shell caching — pages always come from the network. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/* Pass-through fetch handler. Chrome only shows the PWA install prompt for a
   service worker that handles `fetch`; nothing is cached — pages always come
   from the network. */
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});

const DEFAULT_ICON = "/jumbocm-app-icon-192.png";
/* Android draws the badge as a monochrome silhouette in the status bar, so it
   must be a white-on-transparent glyph — the colour app icon would show up as
   a grey square. */
const BADGE_ICON = "/jumbocm-badge-96.png";

function truthy(value) {
  return value === true || value === "1" || value === "true";
}

function readPayload(event) {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    return { title: "JumboCM", body: event.data ? event.data.text() : "" };
  }
  // FCM delivers { data: {...}, notification: {...} }; plain web push sends the
  // fields at the top level.
  const data = payload.data || {};
  const notification = payload.notification || {};
  const pick = (key) => data[key] || payload[key];

  const vibrate = pick("vibrate");
  return {
    title: pick("title") || notification.title || "JumboCM",
    body: pick("body") || notification.body || "",
    url: pick("url") || "/dashboard/support",
    tag: pick("tag") || undefined,
    icon: notification.icon || pick("icon") || DEFAULT_ICON,
    badge: pick("badge") || BADGE_ICON,
    lang: pick("lang") || "en",
    renotify: truthy(pick("renotify")) || Boolean(pick("tag")),
    timestamp: Number(pick("timestamp")) || Date.now(),
    requireInteraction: truthy(pick("requireInteraction")),
    vibrate: typeof vibrate === "string" ? vibrate.split(",").map(Number) : vibrate,
    kind: pick("kind") || "message",
  };
}

async function focusedClient() {
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return all.find((client) => client.focused) || null;
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    (async () => {
      // Like WhatsApp: while the app is open and focused the page shows its own
      // in-app banner instead of a system notification.
      const client = await focusedClient();
      if (client) {
        client.postMessage({ type: "support-push", payload });
        return;
      }

      const isCall = payload.kind === "call";
      const title = (payload.title || "").trim() || "JumboCM";
      const body = (payload.body || "").trim() || "Open JumboCM for the latest update.";
      await self.registration.showNotification(title, {
        body,
        icon: payload.icon,
        badge: payload.badge,
        dir: "auto",
        lang: payload.lang,
        silent: false,
        // One notification per chat: a new message replaces the previous one.
        tag: payload.tag,
        renotify: payload.renotify,
        timestamp: payload.timestamp,
        requireInteraction: isCall || payload.requireInteraction,
        vibrate: payload.vibrate || (isCall ? [400, 200, 400, 200, 400] : [200, 100, 200]),
        // Native-style action button instead of a bare system alert.
        actions: [{ action: "open", title: isCall ? "Answer" : "Open" }],
        data: { url: payload.url, tag: payload.tag, kind: payload.kind },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/dashboard/support";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(target);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
