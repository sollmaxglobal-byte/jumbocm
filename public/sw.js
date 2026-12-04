/* JumboCM push service worker.
   Renders WhatsApp-style message notifications for both the website and the
   installed app. No app-shell caching — pages always come from the network. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/* Pass-through fetch handler. Chrome only shows the PWA install prompt for a
   service worker that handles `fetch`; nothing is cached — pages always come
   from the network. */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith("http")) return;
  // Pure pass-through: nothing is cached. A network failure must surface as the
  // browser's own error, never as a rejected event that breaks the page.
  event.respondWith(fetch(request).catch(() => Response.error()));
});

/* The browser can rotate a subscription at any time. Ask the open page to
   re-register it, otherwise background delivery stops without any error. */
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of all) client.postMessage({ type: "push-resubscribe" });
    })(),
  );
});

const DEFAULT_ICON = "/jumbocm-app-icon-192.png";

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
    badge: pick("badge") || DEFAULT_ICON,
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
      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: payload.icon,
        badge: payload.badge,
        // One notification per chat: a new message replaces the previous one.
        tag: payload.tag,
        renotify: payload.renotify,
        timestamp: payload.timestamp,
        requireInteraction: isCall || payload.requireInteraction,
        vibrate: payload.vibrate || (isCall ? [400, 200, 400, 200, 400] : [200, 100, 200]),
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
