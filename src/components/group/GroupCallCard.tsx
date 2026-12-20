import { useState } from "react";
import { CalendarClock, PhoneCall, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { callWhen, type GroupCall } from "@/hooks/useGroupChat";

/** Rounds the picker to the next half hour so a new call never starts in the past. */
function defaultSlot() {
  const next = new Date(Date.now() + 30 * 60 * 1000);
  next.setMinutes(next.getMinutes() < 30 ? 30 : 0, 0, 0);
  if (next.getMinutes() === 0) next.setHours(next.getHours() + 1);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(
    next.getHours(),
  )}:${pad(next.getMinutes())}`;
}

type Props = {
  calls: GroupCall[];
  isAdmin: boolean;
  /** The call this member is already in, if any. */
  activeCallId: string | null;
  joining: boolean;
  onJoin: (call: GroupCall) => Promise<void> | void;
  onSchedule: (input: { title: string; note: string; scheduledAt: string }) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
};

/** The next scheduled group call, plus the admin's scheduling dialog. */
export function GroupCallCard({
  calls,
  isAdmin,
  activeCallId,
  joining,
  onJoin,
  onSchedule,
  onCancel,
}: Props) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("Community group call");
  const [note, setNote] = useState("");
  const [slot, setSlot] = useState(defaultSlot);
  const [busy, setBusy] = useState(false);

  const next = calls[0] ?? null;
  const live = next ? new Date(next.scheduled_at).getTime() <= Date.now() : false;

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      await onSchedule({ title, note, scheduledAt: new Date(slot).toISOString() });
      setOpen(false);
      setNote("");
      setSlot(defaultSlot());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      {next && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#00FF88]/20 bg-[#0F1A14] p-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#00FF88]/15 text-[#00FF88]">
            <PhoneCall className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-[#E8FFF4]">
              {next.title}
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  live ? "bg-[#00FF88] text-[#04120B]" : "bg-white/10 text-white/70"
                }`}
              >
                {live ? "Live now" : "Scheduled"}
              </span>
            </p>
            <p className="mt-0.5 text-[11.5px] text-white/55">{callWhen(next.scheduled_at)}</p>
            {next.note ? <p className="mt-1 text-[12px] text-white/70">{next.note}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void onJoin(next)}
              disabled={joining || Boolean(activeCallId)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00FF88] px-3 py-2 text-[12px] font-semibold text-[#04120B] disabled:opacity-50"
            >
              <Video className="h-3.5 w-3.5" />
              {activeCallId === next.id ? "In call" : joining ? "Joining…" : "Join"}
            </button>
            {isAdmin && (
              <button
                type="button"
                aria-label="Cancel this call"
                onClick={() => void onCancel(next.id)}
                className="rounded-full p-1.5 text-white/40 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {isAdmin && (
        <>
          <Button variant="outline" size="sm" className="w-full" onClick={() => setOpen(true)}>
            <CalendarClock className="mr-2 h-4 w-4" /> Schedule a group call
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Schedule a group call</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="call-title">Title</Label>
                  <Input
                    id="call-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Community group call"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="call-time">When</Label>
                  <Input
                    id="call-time"
                    type="datetime-local"
                    value={slot}
                    onChange={(event) => setSlot(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="call-note">Message to members (optional)</Label>
                  <Textarea
                    id="call-note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="What the call is about"
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => void submit()} disabled={busy || !slot}>
                  {busy ? "Scheduling…" : "Schedule"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
