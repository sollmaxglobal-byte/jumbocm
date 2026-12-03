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
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader className="items-center text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#25D366] text-white">
            <Mic className="h-7 w-7" />
          </span>
          <DialogTitle className="mt-2 text-lg">Allow microphone access</DialogTitle>
          <DialogDescription className="text-center text-sm leading-relaxed">
            JumboCM needs your microphone to record voice messages. Nothing is recorded until you
            tap Allow.
          </DialogDescription>
        </DialogHeader>

        {error ? (
          <p className="rounded-xl bg-destructive/10 px-3 py-2 text-center text-xs text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Not now
          </Button>
          <Button
            type="button"
            className="bg-[#25D366] text-white hover:bg-[#1EBE5A]"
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
