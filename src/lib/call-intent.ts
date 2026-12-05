// The call a notification opened the app for.
//
// A ringing call notification carries `?call=<conversationId>&callId=<id>` (and
// `&answer=1` when the user tapped "Answer"). The app reads it on launch, shows
// the call screen and asks the caller to repeat its offer, so a phone that was
// asleep still joins the call in progress.

export type CallIntent = {
  conversationId: string;
  callId: string | null;
  /** True when the app was opened from the notification's "Answer" button. */
  answer: boolean;
};

export function readCallIntent(): CallIntent | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const conversationId = (params.get("call") ?? "").trim();
  if (!conversationId) return null;
  return {
    conversationId,
    callId: (params.get("callId") ?? "").trim() || null,
    answer: params.get("answer") === "1",
  };
}

/** Drops the call parameters so a reload cannot re-open a finished call. */
export function clearCallIntent() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has("call")) return;
  for (const key of ["call", "callId", "answer"]) url.searchParams.delete(key);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}
