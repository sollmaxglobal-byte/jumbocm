import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PushToggle } from "@/components/PushToggle";
import { useAuth } from "@/hooks/useAuth";
import { pushEnabled, pushStatus } from "@/lib/push-client";
import { sendPushToUser } from "@/lib/push.functions";

/**
 * Always-reachable alerts control for the admin console header.
 *
 * The first-run prompt can be dismissed once and then never returns, which left
 * team devices unregistered and alerts only visible while the app was open.
 * This bell is never dismissible, shows whether this device is registered, and
 * can send a test alert so background delivery is verifiable.
 */
export function AdminDeviceAlerts() {
  const { user } = useAuth();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void pushEnabled().then(setOn);
  }, []);

  const sendTest = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const result = await sendPushToUser({
        data: {
          userId: user.id,
          title: "Glovex Express test alert",
          body: "Background alerts are working on this device.",
          url: "/admin/support",
          tag: "admin-test",
        },
      });
      if (result.sent > 0) {
        toast.success(`Test alert sent to ${result.sent} device(s). Close the app to see it.`);
      } else {
        toast.error("No device is registered yet — turn alerts on first.");
      }
    } catch (err) {
      toast.error((err as Error).message || "Could not send the test alert");
    } finally {
      setBusy(false);
    }
  };

  const status = pushStatus();
  const blocked = status === "denied" || status === "unsupported" || status === "unconfigured";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label={on ? "Alerts on for this device" : "Turn on alerts for this device"}
          className="relative text-sidebar-foreground hover:bg-white/10"
        >
          {on ? <BellRing className="h-5 w-5 text-gold" /> : <Bell className="h-5 w-5" />}
          {!on && (
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-destructive" />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[92vw] max-w-sm overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            {on ? <BellRing className="h-5 w-5 text-primary" /> : <BellOff className="h-5 w-5" />}
            This device
          </SheetTitle>
          <SheetDescription>
            {on
              ? "Registered. New customer messages and calls alert you even when the app is closed."
              : "Not registered. Messages and calls only appear while the app is open until alerts are turned on here."}
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 space-y-3">
          <PushToggle audience="admin" onChange={setOn} />

          <Button
            variant="outline"
            className="w-full"
            disabled={busy || !on || blocked}
            onClick={sendTest}
          >
            {busy ? "Sending…" : "Send a test alert"}
          </Button>

          <p className="text-xs text-muted-foreground">
            On iPhone, alerts arrive only after the app is added to the Home Screen.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
