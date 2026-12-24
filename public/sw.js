/* Glovex Express push service worker.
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

const DEFAULT_ICON = "/glovex-icon-192.png";
/* Android draws the badge as a monochrome silhouette in the status bar, so it
   must be a white-on-transparent glyph — the colour app icon would show up as
   a grey square. */
const BADGE_ICON = "/glovex-badge-96.png";

function truthy(value) {
  return value === true || value === "1" || value === "true";
}

function readPayload(event) {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    return { title: "Glovex Express", body: event.data ? event.data.text() : "" };
  }
  // FCM delivers { data: {...}, notification: {...} }; plain web push sends the
  // fields at the top level.
  const data = payload.data || {};
  const notification = payload.notification || {};
  const pick = (key) => data[key] || payload[key];

  const vibrate = pick("vibrate");
  return {
    title: pick("title") || notification.title || "Glovex Express",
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
    meetingId: pick("meetingId") || "",
  };
}

/* Only the signed-in part of the app can show the in-app ring. Anywhere else
   (landing page, login) the system notification has to do the ringing. */
function onAppScreen(client) {
  try {
    return /^\/(dashboard|admin)(\/|$)/.test(new URL(client.url).pathname);
  } catch {
    return false;
  }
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
/* A focused app that already shows the call screen acknowledges it here, so the
   phone does not ring twice (in the app and as a system notification). */
const callClaimWaiters = new Map();
const recentlyClaimed = new Map();

function callTag(callId) {
  return callId ? `support-call-${callId}` : "";
}

function stopRinging(tag) {
  if (!tag) return Promise.resolve();
  const entry = ringingCalls.get(tag);
  if (entry) entry.stop = true;
  ringingCalls.delete(tag);
  return self.registration
    .getNotifications({ tag })
    .then((list) => list.forEach((notification) => notification.close()))
    .catch(() => {});
}

/** Resolves true when the app says it has this call on screen. */
function waitForCallClaim(callId, ms) {
  if (!callId) return Promise.resolve(false);
  // The app may have taken the call (its realtime offer beat this push).
  const claimedAt = recentlyClaimed.get(callId);
  if (claimedAt && Date.now() - claimedAt < 10000) return Promise.resolve(true);
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      callClaimWaiters.delete(callId);
      resolve(false);
    }, ms);
    callClaimWaiters.set(callId, () => {
      clearTimeout(timer);
      callClaimWaiters.delete(callId);
      resolve(true);
    });
  });
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "call-open-ack" && data.callId) {
    recentlyClaimed.set(data.callId, Date.now());
    const claim = callClaimWaiters.get(data.callId);
    if (claim) claim();
    event.waitUntil(stopRinging(callTag(data.callId)));
    return;
  }
  if (data.type !== "call-ended" || !data.tag) return;
  event.waitUntil(stopRinging(data.tag));
});

/** Rings an incoming call until it is answered, declined, or times out. */
async function ringCall(title, options, payload) {
  const tag = payload.tag || callTag(payload.callId) || `support-call-${Date.now()}`;
  // A repeated ring (the caller re-sends the push while nobody answers) must not
  // start a second loop for the same call.
  if (ringingCalls.has(tag)) return;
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

/* A deposit or withdrawal request is money waiting on the admin: the
   notification is re-shown with a fresh alert and vibration a few times, so a
   request is not missed just because the phone was glanced away from. */
const REQUEST_ALERT_MS = 3500;
const REQUEST_ALERT_FOR = 14000;
const repeatingRequests = new Map();

async function repeatRequest(title, options, payload) {
  const tag = payload.tag || `admin-request-${Date.now()}`;
  if (repeatingRequests.has(tag)) return;
  const entry = { stop: false };
  repeatingRequests.set(tag, entry);
  const deadline = Date.now() + REQUEST_ALERT_FOR;
  try {
    while (!entry.stop && Date.now() < deadline) {
      await self.registration.showNotification(title, { ...options, tag, renotify: true });
      await new Promise((resolve) => setTimeout(resolve, REQUEST_ALERT_MS));
    }
  } finally {
    if (repeatingRequests.get(tag) === entry) repeatingRequests.delete(tag);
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
      const isCall = payload.kind === "call";
      const isMeeting = payload.kind === "meeting";

      // Like WhatsApp: while the app is open and focused the page shows its own
      // incoming-call screen or in-app banner instead of a system notification.
      const client = await focusedClient();
      if (client) {
        if (isMeeting) {
          // The dashboard/admin shell rings with its own Join / Not now dialog.
          if (onAppScreen(client)) {
            client.postMessage({
              type: "meeting-ring",
              meetingId: payload.meetingId,
              title: payload.title,
              body: payload.body,
              url: payload.url,
            });
            return;
          }
        } else if (isCall) {
          client.postMessage({
            type: "call-open",
            conversationId: payload.conversationId,
            callId: payload.callId,
            answer: false,
          });
          // The app takes the call when its realtime offer arrives. If it does
          // not (signed-out page, dropped socket), ring the phone instead.
          if (await waitForCallClaim(payload.callId, 1500)) return;
        } else {
          const type = payload.kind === "admin-request" ? "admin-request" : "support-push";
          client.postMessage({ type, payload });
          return;
        }
      }
      const title = (payload.title || "").trim() || "Glovex Express";
      const body =
        (payload.body || "").trim() ||
        (isCall
          ? "Incoming voice call"
          : isMeeting
            ? "A scheduled group meeting is starting now."
            : "Open Glovex Express for the latest update.");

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
        requireInteraction: isCall || isMeeting || payload.requireInteraction,
        vibrate:
          payload.vibrate ||
          (isCall || isMeeting ? [500, 220, 500, 220, 500] : [200, 100, 200]),
        // A ringing call (or a meeting starting) offers its two choices.
        actions: isCall
          ? [
              { action: "answer", title: "Answer" },
              { action: "decline", title: "Decline" },
            ]
          : isMeeting
            ? [
                { action: "join", title: "Join" },
                { action: "decline", title: "Not now" },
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
          meetingId: payload.meetingId,
        },
      };

      if (isCall || isMeeting) {
        await ringCall(title, options, payload);
        return;
      }
      if (payload.kind === "admin-request") {
        await repeatRequest(title, options, payload);
        return;
      }
      await self.registration.showNotification(title, options);
    })(),
  );
});

/**
 * Brings the app to the call. A running app gets the call as a message, so the
 * call screen opens on whatever screen the user was on (no reload). A closed app
 * is opened on the call URL, which the call screen picks up on launch.
 */
async function openCall(data, answer) {
  const fallback = data.url || "/dashboard/support";
  const raw = answer ? data.answerUrl || fallback : fallback;
  const target = new URL(raw, self.location.origin).href;
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const client = all.find((candidate) => candidate.focused) || all[0];
  if (!client) {
    await self.clients.openWindow(target);
    return;
  }
  await client.focus();
  client.postMessage({
    type: "call-open",
    conversationId: data.conversationId,
    callId: data.callId,
    answer,
  });
  // A window outside the app shell has no call screen to show.
  let inApp = false;
  try {
    inApp = /^\/(dashboard|admin)(\/|$)/.test(new URL(client.url).pathname);
  } catch {
    inApp = false;
  }
  if (!inApp && "navigate" in client) await client.navigate(target);
}

/** Opens a page in the running app (or a new window when it is closed). */
async function openUrl(target) {
  const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of all) {
    if ("focus" in client) {
      await client.focus();
      if ("navigate" in client) await client.navigate(target);
      return;
    }
  }
  await self.clients.openWindow(target);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const isCall = data.kind === "call";
  const isMeeting = data.kind === "meeting";
  // The tap settles the notification, so the ring loop must stop.
  const ringTag = data.tag || callTag(data.callId);
  if ((isCall || isMeeting) && ringTag) event.waitUntil(stopRinging(ringTag));
  // Tapping a request alert settles it, so its repeat loop stops.
  if (!isCall && !isMeeting && ringTag) {
    const entry = repeatingRequests.get(ringTag);
    if (entry) entry.stop = true;
  }

  // "Decline" ends the call right away, even though the app never opens.
  if (isCall && event.action === "decline") {
    event.waitUntil(declineCall(data));
    return;
  }

  // "Answer" opens the app on the call and connects it; tapping the body opens
  // the call screen so the user can answer or reject there.
  if (isCall) {
    event.waitUntil(openCall(data, event.action === "answer"));
    return;
  }

  // A meeting: "Join" opens the room already connected, "Not now" just stops
  // the ring, and tapping the body opens the room with the choice inside.
  if (isMeeting) {
    if (event.action === "decline") return;
    const raw = event.action === "join" ? data.answerUrl || data.url : data.url;
    event.waitUntil(
      openUrl(new URL(raw || "/dashboard/group-chat", self.location.origin).href),
    );
    return;
  }

  const target = new URL(data.url || "/dashboard/support", self.location.origin).href;
  event.waitUntil(openUrl(target));
});
