import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { startRingtone, stopRingtone } from "@/lib/sounds";
import type { GroupCall } from "@/hooks/useGroupCalls";

/**
 * Rings a scheduled group meeting inside the app at the moment it starts.
 *
 * The dashboard and the admin console mount this once, so every signed-in
 * member gets the meeting wherever they are: the app rings, and the dialog
 * offers Join or Not now. Members whose app is closed get the same ring as a
 * push notification from /api/public/group-meeting-ring.
 */

const COLUMNS = "id,created_by,title,note,room,scheduled_at,created_at";
/** A meeting that started up to this long ago is still worth ringing for. */
const WINDOW_MS = 15 * 60 * 1000;
const DISMISSED_KEY = "glovex_meeting_ring_dismissed";

function dismissedIds(): string[] {
  try {
    const raw = sessionStorage.getItem(DISMISSED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function rememberDismissed(id: string) {
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...new Set([...dismissedIds(), id])]));
  } catch {
    /* private mode: the ring simply comes back on the next page */
  }
}

export function useMeetingRing() {
  const { user } = useAuth();
  const [meeting, setMeeting] = useState<GroupCall | null>(null);
  const timer = useRef<number | null>(null);
  const current = useRef<GroupCall | null>(null);

  useEffect(() => {
    current.current = meeting;
  }, [meeting]);

  const ring = useCallback((call: GroupCall) => {
    if (dismissedIds().includes(call.id)) return;
    if (current.current?.id === call.id) return;
    setMeeting(call);
    startRingtone("incoming");
  }, []);

  const scheduleNext = useCallback(async () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!user) return;

    const since = new Date(Date.now() - WINDOW_MS).toISOString();
    const { data, error } = await supabase
      .from("group_calls")
      .select(COLUMNS)
      .gte("scheduled_at", since)
      .order("scheduled_at", { ascending: true })
      .limit(10);
    if (error) return;

    const rows = (data ?? []) as unknown as GroupCall[];
    const due = rows.find(
      (row) => new Date(row.scheduled_at).getTime() <= Date.now() && !dismissedIds().includes(row.id),
    );
    if (due) {
      ring(due);
      return;
    }

    const upcoming = rows.find((row) => new Date(row.scheduled_at).getTime() > Date.now());
    if (!upcoming) return;
    const delay = new Date(upcoming.scheduled_at).getTime() - Date.now() + 500;
    timer.current = window.setTimeout(() => void scheduleNext(), Math.min(delay, 2 ** 31 - 1));
  }, [user, ring]);

  const dismiss = useCallback(() => {
    const call = current.current;
    stopRingtone();
    setMeeting(null);
    if (!call) return;
    rememberDismissed(call.id);
    // A ringing system notification for this meeting has to stop too.
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const message = { type: "call-ended", tag: `group-meeting-${call.id}` };
      navigator.serviceWorker.controller?.postMessage(message);
      void navigator.serviceWorker.ready
        .then((registration) => registration.active?.postMessage(message))
        .catch(() => {});
    }
    // Letting one meeting go must not swallow the next one.
    void scheduleNext();
  }, [scheduleNext]);

  useEffect(() => {
    if (!user) {
      stopRingtone();
      setMeeting(null);
      return;
    }
    void scheduleNext();

    // A meeting scheduled, moved or cancelled re-arms the timer.
    const channel = supabase
      .channel("meeting-ring-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_calls" },
        () => void scheduleNext(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [user, scheduleNext]);

  // The push arrived while the app was open: the service worker hands it over
  // so the in-app dialog rings instead of a system notification.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; meetingId?: string } | null;
      if (data?.type !== "meeting-ring" || !data.meetingId) return;
      const meetingId = data.meetingId;
      void (async () => {
        const { data: row } = await supabase
          .from("group_calls")
          .select(COLUMNS)
          .eq("id", meetingId)
          .maybeSingle();
        if (row) ring(row as unknown as GroupCall);
      })();
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [ring]);

  useEffect(() => () => stopRingtone(), []);

  return { meeting, dismiss };
}
