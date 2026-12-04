import { useEffect, useState } from "react";
import { Bell, BellOff, Share, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import {
  appInstalled,
  enablePush,
  pushStatus,
  registerPushWorker,
  type PushStatus,
} from "@/lib/push-client";
import { onSupportAlertChange } from "@/lib/support-alert";

const DISMISS_KEY = "jumbocm_push_prompt_dismissed";

export function PushSetup() {
  const { user } = useAuth();
  const { lang } = useI18n();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  // A chat alert sits at the very top: step down so both stay readable.
  const [alertOpen, setAlertOpen] = useState(false);

  useEffect(() => onSupportAlertChange(setAlertOpen), []);
  const fr = lang === "fr";

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      await registerPushWorker().catch(() => null);
      const current = pushStatus();
      if (cancelled) return;

      if (current === "ready" || current === "needs-install") {
        // Already allowed: register this device again quietly, without prompting.
        // This heals a cleared token, a new browser profile or a subscription the
        // browser dropped, so the device keeps showing up in the admin list.
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          await enablePush().catch(() => {});
          return;
        }
      }
      if (current === "unconfigured") return;
      // The app is already installed: never ask the user to install it again.
      if (current === "needs-install" && appInstalled()) return;
      if (localStorage.getItem(DISMISS_KEY) === "1") return;

      setStatus(current);
      setShow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!show || !status) return null;

  const copy = {
    ready: {
      title: fr ? "Alertes de transaction" : "Transaction alerts",
      body: fr
        ? "Recevez une notification dès qu’un dépôt ou retrait est traité."
        : "Get notified the moment a deposit or withdrawal is processed.",
      action: fr ? "Activer" : "Enable",
    },
    "needs-install": {
      title: fr ? "Ajouter à l’écran d’accueil" : "Add to your Home Screen",
      body: fr
        ? "Sur iPhone, les alertes arrivent uniquement à l’app installée. Appuyez sur Partager, puis « Sur l’écran d’accueil »."
        : "iPhone only delivers alerts to the installed app. Tap Share, then “Add to Home Screen”.",
      action: null,
    },
    denied: {
      title: fr ? "Alertes bloquées" : "Alerts are blocked",
      body: fr
        ? "Autorisez les notifications pour JumboCM dans les réglages du navigateur pour les recevoir."
        : "Allow notifications for JumboCM in your browser settings to receive them.",
      action: null,
    },
    unsupported: {
      title: fr ? "Alertes indisponibles" : "Alerts unavailable here",
      body: fr
        ? "Ouvrez JumboCM dans Chrome (Android) ou Safari (iPhone) pour recevoir des notifications."
        : "Open JumboCM in Chrome (Android) or Safari (iPhone) to receive notifications.",
      action: null,
    },
    unconfigured: {
      title: fr ? "Alertes bientôt disponibles" : "Alerts coming soon",
      body: fr
        ? "Les notifications push ne sont pas encore disponibles."
        : "Push notifications are not available yet.",
      action: null,
    },
  }[status];

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  };

  const turnOn = async () => {
    setBusy(true);
    try {
      const result = await enablePush();
      if (result === "enabled") {
        toast.success(fr ? "Notifications activées" : "Notifications enabled");
        setShow(false);
      } else if (result === "denied") {
        toast.error(fr ? "Notifications refusées" : "Notifications blocked");
        setShow(false);
      } else {
        setStatus(result);
      }
    } catch {
      toast.error(fr ? "Impossible d’activer les notifications" : "Could not enable notifications");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`fixed inset-x-3 ${
        alertOpen ? "top-24" : "top-3"
      } z-[80] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-primary/30 bg-card p-3 shadow-elegant`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        {status === "denied" ? <BellOff className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{copy.title}</p>
        <p className="text-xs text-muted-foreground">{copy.body}</p>
      </div>
      {copy.action && (
        <Button size="sm" onClick={turnOn} disabled={busy}>
          {copy.action}
        </Button>
      )}
      {status === "needs-install" && <Share className="h-5 w-5 shrink-0 text-primary" aria-hidden />}
      <Button size="icon" variant="ghost" onClick={dismiss} aria-label={fr ? "Fermer" : "Dismiss"}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
