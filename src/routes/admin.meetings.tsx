import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarClock, Loader2, MessagesSquare, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { callLink, callWhen, nextMeetingSlot, useGroupCalls } from "@/hooks/useGroupCalls";
import { sendPushNotification } from "@/lib/push.functions";

export const Route = createFileRoute("/admin/meetings")({
  head: () => ({
    meta: [
      { title: "Group meetings — JumboCM Admin" },
      {
        name: "description",
        content: "Schedule and cancel planned meetings in the community group chat.",
      },
    ],
  }),
  component: AdminMeetings,
});

function AdminMeetings() {
  const { calls, loading, unavailable, error, scheduleCall, cancelCall } = useGroupCalls();
  const [title, setTitle] = useState("Community group meeting");
  const [note, setNote] = useState("");
  const [slot, setSlot] = useState(nextMeetingSlot);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!slot) return toast.error("Pick a date and time for the meeting");
    const when = new Date(slot);
    if (Number.isNaN(when.getTime())) return toast.error("That date and time is not valid");
    if (when.getTime() < Date.now()) return toast.error("Pick a time in the future");

    setBusy(true);
    try {
      const { call } = await scheduleCall({
        title,
        note,
        scheduledAt: when.toISOString(),
      });
      toast.success("Meeting scheduled in the group chat");
      setNote("");
      setSlot(nextMeetingSlot());
      // Best effort: alert every device that has notifications on.
      void sendPushNotification({
        data: {
          audience: "all",
          title: "Group meeting scheduled",
          body: `${call.title} — ${callWhen(call.scheduled_at)}`,
          url: "/dashboard/group-chat",
        },
      }).catch(() => {});
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setCancelling(id);
    try {
      await cancelCall(id);
      toast.success("Meeting cancelled");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setCancelling(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-primary md:text-4xl">Group meetings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Plan a meeting for the community group chat. It is posted in the room straight away and
          every member can join the meeting room at the scheduled time.
        </p>
      </div>

      {unavailable && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <p className="font-semibold text-amber-700">Group meetings are not set up yet</p>
          <p className="mt-1 text-muted-foreground">
            The group chat tables are missing from this database. Apply
            <code className="mx-1 rounded bg-muted px-1 py-0.5 text-[11px]">
              supabase/migrations/20261205090000_group_chat.sql
            </code>
            and meetings can be scheduled here.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">Could not load the meeting schedule</p>
          <p className="mt-1 text-muted-foreground">{error}</p>
        </div>
      )}

      <form
        onSubmit={submit}
        className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:max-w-xl"
      >
        <div className="flex items-start gap-3 rounded-xl bg-muted/40 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
            <CalendarClock className="h-4 w-4" />
          </span>
          <div className="text-sm">
            <div className="font-medium">Schedule a planned event</div>
            <div className="text-xs text-muted-foreground">
              Members see it at the top of the group chat and in the room thread.
            </div>
          </div>
        </div>

        <div>
          <Label htmlFor="meeting-title">Title</Label>
          <Input
            id="meeting-title"
            value={title}
            maxLength={80}
            required
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Community group meeting"
          />
        </div>

        <div>
          <Label htmlFor="meeting-time">When</Label>
          <Input
            id="meeting-time"
            type="datetime-local"
            value={slot}
            required
            onChange={(event) => setSlot(event.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="meeting-note">Message to members (optional)</Label>
          <Textarea
            id="meeting-note"
            value={note}
            rows={3}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
            placeholder="What the meeting is about"
          />
        </div>

        <Button type="submit" disabled={busy || unavailable}>
          {busy ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scheduling…
            </>
          ) : (
            "Schedule meeting"
          )}
        </Button>
      </form>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-primary">Upcoming meetings</h2>
          <Link
            to="/dashboard/group-chat"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <MessagesSquare className="h-4 w-4" /> Open group chat
          </Link>
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading the schedule…
          </p>
        ) : calls.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            No meeting is scheduled. The next one you plan appears here and in the group chat.
          </p>
        ) : (
          <ul className="space-y-2">
            {calls.map((call) => {
              const live = new Date(call.scheduled_at).getTime() <= Date.now();
              return (
                <li
                  key={call.id}
                  className="flex flex-wrap items-start gap-3 rounded-2xl border border-border bg-card p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {call.title}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          live
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {live ? "Live now" : "Scheduled"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {callWhen(call.scheduled_at)}
                    </p>
                    {call.note ? (
                      <p className="mt-1 text-sm text-muted-foreground">{call.note}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={callLink(call.room)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                    >
                      <Video className="h-3.5 w-3.5" /> Join room
                    </a>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={cancelling === call.id}
                      onClick={() => void cancel(call.id)}
                    >
                      {cancelling === call.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      <span className="ml-1.5">Cancel</span>
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
