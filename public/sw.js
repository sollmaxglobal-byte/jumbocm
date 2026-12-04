/* JumboCM push service worker.
   Renders WhatsApp-style message notifications and full call notifications for
   both the website and the installed app. No app-shell caching — pages always
   come from the network. */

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
    answerUrl: pick("answerUrl") || pick("url") || "/dashboard/support",
    tag: pick("tag") || undefined,
    icon: notification.icon || pick("icon") || DEFAULT_ICON,
    badge: pick("badge") || BADGE_ICON,
    lang: pick("lang") || "en",
    renotify: truthy(pick("renotify")) || Boolean(pick("tag")),
    timestamp: Number(pick("timestamp")) || Date.now(),
    requireInteraction: truthy(pick("requireInteraction")),
    vibrate: typeof vibrate === "string" ? vibrate.split(",").map(Number) : vibrate,
    kind: pick("kind") || "message",
    conversationId: pick("conversationId") || "",
    callId: pick("callId") || "",
    topic: pick("topic") || "",
    token: pick("token") || "",
  };
}

async function focusedClient() {
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return all.find((client) => client.focused) || null;
}

/* An incoming call keeps ringing: the notification is re-shown with a fresh
   alert every couple of seconds, like a phone ringtone, until the call is
   answered, declined, or the caller gives up. */
const CALL_RING_MS = 2600;
const CALL_RING_FOR = 40000;
const ringingCalls = new Map();

/** The page reports that the call was answered or ended, so ringing stops. */
self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type !== "call-ended" || !data.tag) return;
  const entry = ringingCalls.get(data.tag);
  if (entry) entry.stop = true;
  ringingCalls.delete(data.tag);
  event.waitUntil(
    self.registration
      .getNotifications({ tag: data.tag })
      .then((list) => list.forEach((notification) => notification.close()))
      .catch(() => {}),
  );
});

/** Rings an incoming call until it is answered, declined, or times out. */
async function ringCall(title, options, payload) {
  const tag = payload.tag || `support-call-${payload.callId || Date.now()}`;
  const entry = { stop: false };
  ringingCalls.set(tag, entry);
  const deadline = Date.now() + CALL_RING_FOR;
  try {
    while (!entry.stop && Date.now() < deadline) {
      await self.registration.showNotification(title, { ...options, tag, renotify: true });
      if (entry.stop) break;
      // Answered inside the app (the page is focused again): stop ringing.
      if (await focusedClient()) break;
      await new Promise((resolve) => setTimeout(resolve, CALL_RING_MS));
    }
  } finally {
    if (ringingCalls.get(tag) === entry) ringingCalls.delete(tag);
  }
}

/** Declines a ringing call without opening the app. */
async function declineCall(payload) {
  if (!payload.topic || !payload.callId || !payload.token) return;
  try {
    await fetch("/api/public/call-signal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        topic: payload.topic,
        callId: payload.callId,
        conversationId: payload.conversationId,
        type: "decline",
        token: payload.token,
      }),
    });
  } catch {
    /* the caller's ring times out on its own */
  }
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    (async () => {
      // Like WhatsApp: while the app is open and focused the page shows its own
      // incoming-call screen or in-app banner instead of a system notification.
      const client = await focusedClient();
      if (client) {
        client.postMessage({ type: "support-push", payload });
        return;
      }

      const isCall = payload.kind === "call";
      const title = (payload.title || "").trim() || "JumboCM";
      const body =
        (payload.body || "").trim() ||
        (isCall ? "Incoming voice call" : "Open JumboCM for the latest update.");

      const options = {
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
        vibrate: payload.vibrate || (isCall ? [500, 220, 500, 220, 500] : [200, 100, 200]),
        // A ringing call offers the two choices a phone call does.
        actions: isCall
          ? [
              { action: "answer", title: "Answer" },
              { action: "decline", title: "Decline" },
            ]
          : [{ action: "open", title: "Open" }],
        data: {
          url: payload.url,
          answerUrl: payload.answerUrl,
          tag: payload.tag,
          kind: payload.kind,
          conversationId: payload.conversationId,
          callId: payload.callId,
          topic: payload.topic,
          token: payload.token,
        },
      };

      if (isCall) {
        await ringCall(title, options, payload);
        return;
      }
      await self.registration.showNotification(title, options);
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const isCall = data.kind === "call";
  // The tap settles the notification, so the ring loop must stop.
  if (isCall && data.tag) {
    const entry = ringingCalls.get(data.tag);
    if (entry) entry.stop = true;
    ringingCalls.delete(data.tag);
  }
  // Tapping the body just opens the app (it keeps ringing there); only the
  // "Answer" button accepts the call straight away.
  const target =
    (isCall && event.action === "answer" ? data.answerUrl : data.url) || "/dashboard/support";

  // "Decline" ends the call right away, even though the app never opens.
  if (isCall && event.action === "decline") {
    event.waitUntil(declineCall(data));
    return;
  }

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
