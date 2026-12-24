import { useNavigate } from "@tanstack/react-router";
import { PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMeetingRing } from "@/hooks/useMeetingRing";
import { callWhen } from "@/hooks/useGroupCalls";

/** The in-app ring for a scheduled group meeting: join it, or let it go. */
export function MeetingRing() {
  const { meeting, dismiss } = useMeetingRing();
  const nav = useNavigate();
  if (!meeting) return null;

  return (
    <Dialog open onOpenChange={(open) => (!open ? dismiss() : undefined)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#00FF88]/15 text-[#00FF88]">
            <PhoneCall className="h-5 w-5 animate-pulse" />
          </span>
          <DialogTitle className="text-center">Group meeting starting now</DialogTitle>
          <DialogDescription className="text-center">
            {meeting.title} · {callWhen(meeting.scheduled_at)}
          </DialogDescription>
        </DialogHeader>

        {meeting.note ? (
          <p className="text-center text-sm text-muted-foreground">{meeting.note}</p>
        ) : null}

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            className="w-full"
            onClick={() => {
              dismiss();
              nav({
                to: "/dashboard/group-chat",
                search: { meeting: meeting.id, join: true },
              });
            }}
          >
            Join meeting
          </Button>
          <Button variant="ghost" className="w-full" onClick={dismiss}>
            Not now
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
