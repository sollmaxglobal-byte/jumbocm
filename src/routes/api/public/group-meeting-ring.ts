import { createFileRoute } from "@tanstack/react-router";

/**
 * Rings every registered device the moment a scheduled group meeting starts.
 *
 * Supabase Cron calls this once a minute. A meeting is picked up in the minute
 * it starts, so a meeting is rung exactly once without needing extra state:
 * the window is one minute wide and the ticks are one minute apart.
 *
 * The push is a call-style notification ("meeting"): it rings with Join and
 * Not now, so a member whose app is closed still gets the choice, and the
 * answer opens the meeting room directly.
 */

const WINDOW_MS = 60 * 1000;

type DueMeeting = { id: string; title: string; note: string; scheduled_at: string };

async function dueMeetings(): Promise<DueMeeting[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  const { data, error } = await supabaseAdmin
    .from("group_calls")
    .select("id,title,note,scheduled_at")
    .lte("scheduled_at", new Date(now).toISOString())
    .gte("scheduled_at", new Date(now - WINDOW_MS).toISOString())
    .order("scheduled_at", { ascending: true })
    .limit(5);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as DueMeeting[];
}

async function ringMeetings(dry: boolean) {
  const meetings = await dueMeetings();
  if (!meetings.length) return { rang: 0, devices: 0, meetings: [] as string[] };

  const { audienceTargets, deliverToTargets } = await import("@/lib/push.server");
  const { targets } = await audienceTargets("all");
  if (dry) {
    return { rang: 0, devices: targets.length, meetings: meetings.map((m) => m.title) };
  }

  let rang = 0;
  for (const meeting of meetings) {
    const url = `/dashboard/group-chat?meeting=${meeting.id}`;
    const result = await deliverToTargets(targets, {
      title: "Group meeting starting now",
      body: `${meeting.title} — tap Join to enter the room`,
      url,
      // "Join" opens the room already connected.
      answerUrl: `${url}&join=1`,
      tag: `group-meeting-${meeting.id}`,
      kind: "meeting",
      meetingId: meeting.id,
      requireInteraction: true,
      vibrate: [500, 220, 500, 220, 500],
      timestamp: Date.now(),
    });
    if (result.sent > 0) rang += 1;
  }
  return { rang, devices: targets.length, meetings: meetings.map((m) => m.title) };
}

export const Route = createFileRoute("/api/public/group-meeting-ring")({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
      GET: async ({ request }) => handle(request),
    },
  },
});

async function handle(request: Request) {
  const { isCronRequest } = await import("@/lib/cron-auth.server");
  if (!(await isCronRequest(request))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const dry = new URL(request.url).searchParams.get("dry") === "1";
    const result = await ringMeetings(dry);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
