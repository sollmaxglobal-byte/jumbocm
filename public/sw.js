/* JumboCM push service worker.
   Handles Firebase Cloud Messaging (and plain web push) notifications.
   No app-shell caching — pages always come from the network. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/* Pass-through fetch handler. Chrome only shows the PWA install prompt for a
   service worker that handles `fetch`; nothing is cached — pages always come
   from the network. */
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(fetch(event.request));
});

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
  return {
    title: data.title || notification.title || payload.title || "JumboCM",
    body: data.body || notification.body || payload.body || "",
    url: data.url || payload.url || "/dashboard",
    tag: data.tag || payload.tag || undefined,
    icon: notification.icon || data.icon || "/jumbocm-app-icon-192.png",
  };
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  const options = {
    body: payload.body,
    icon: payload.icon,
    badge: "/jumbocm-app-icon-192.png",
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    vibrate: [80, 40, 80],
    data: { url: payload.url },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/dashboard";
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
