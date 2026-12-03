import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * WhatsApp-style microphone prompt: the browser only shows its own permission
 * bubble after we ask for the microphone, so the app asks first and explains
 * why. "Allow" triggers the browser prompt; a blocked microphone stays here
 * with instructions instead of failing silently.
 */
export function MicPermissionDialog({
  open,
  error,
  busy,
  onOpenChange,
  onAllow,
}: {
  open: boolean;
  error: string | null;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onAllow: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl border-white/10 bg-[#111318] text-[#E9EDF0] [&>button]:text-white/60 [&>button]:hover:text-white">
        <DialogHeader className="items-center text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#00FF88] text-[#04120B]">
            <Mic className="h-7 w-7" />
          </span>
          <DialogTitle className="mt-2 text-lg text-[#F2F5F7]">Allow microphone access</DialogTitle>
          <DialogDescription className="text-center text-sm leading-relaxed text-[#9AA3AE]">
            JumboCM needs your microphone to record voice messages. Nothing is recorded until you
            tap Allow.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="rounded-xl bg-red-500/10 px-3 py-2 text-center text-xs text-red-400">
            {error}
          </p>
        ) : null}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="ghost"
            className="text-[#9AA3AE] hover:bg-white/[0.06] hover:text-white"
            onClick={() => onOpenChange(false)}
          >
            Not now
          </Button>
          <Button
            type="button"
            className="bg-[#00FF88] text-[#04120B] hover:bg-[#00E67A]"
            disabled={busy}
            onClick={onAllow}
          >
            {busy ? "Asking…" : error ? "Try again" : "Allow"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
