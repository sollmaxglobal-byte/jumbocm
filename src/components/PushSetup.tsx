import { useEffect, useState } from "react";
import { Bell, BellOff, Share, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import {
  appInstalled,
  autoEnablePush,
  enablePush,
  pushConfigError,
  pushStatus,
  registerPushWorker,
  type PushStatus,
} from "@/lib/push-client";
import { onSupportAlertChange } from "@/lib/support-alert";

const DISMISS_KEY = "jumbocm_push_prompt_dismissed";

export function PushSetup() {
  const { user, isAdmin } = useAuth();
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
      if (cancelled) return;
      if (pushStatus() === "unconfigured") return;
      // The app is already installed: never ask the user to install it again.
      if (pushStatus() === "needs-install" && appInstalled()) return;

      const current = pushStatus();
      if (current === "unconfigured") return;

      // An already-allowed device is re-registered silently on every load.
      if (Notification.permission === "granted") {
        await autoEnablePush().catch(() => null);
        return;
      }

      // Alerts are part of using the app, so the prompt is shown right away and
      // the phone's own permission sheet opens on the user's next tap (see
      // autoEnablePush). iPhone refuses the request without a tap and leaves the
      // permission at "default": keep the Enable button instead of calling it blocked.
      if (sessionStorage.getItem(DISMISS_KEY) !== "1") {
        setStatus(
          current === "denied" && Notification.permission === "default" ? "ready" : current,
        );
        setShow(true);
      }

      const result = await autoEnablePush().catch(() => null);
      if (cancelled) return;
      if (result === "enabled") {
        setShow(false);
        return;
      }
      // The server cannot sign alerts: say so instead of offering an Enable
      // button that can only fail.
      if (result === "unconfigured") {
        setStatus("unconfigured");
        setShow(true);
        return;
      }
      if (result && result !== "skipped") {
        setStatus(
          result === "denied" && Notification.permission === "default" ? "ready" : result,
        );
        setShow(true);
      }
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
    embedded: {
      title: fr ? "Ouvrez l’app pour les alertes" : "Open the app for alerts",
      body: fr
        ? "Cette fenêtre d’aperçu bloque les notifications. Ouvrez l’app dans son propre onglet, puis appuyez sur Activer."
        : "This preview window blocks notifications. Open the app in its own tab, then tap Enable.",
      action: fr ? "Ouvrir" : "Open app",
    },
    denied: {
      title: fr ? "Autorisez les alertes" : "Allow alerts to continue",
      body: fr
        ? "Appuyez sur le cadenas à côté de l’adresse → Notifications → Autoriser, puis Réessayer."
        : "Tap the lock icon in the address bar → Notifications → Allow, then Retry.",
      action: fr ? "Réessayer" : "Retry",
    },
    unsupported: {
      title: fr ? "Alertes indisponibles" : "Alerts unavailable here",
      body: fr
        ? "Ouvrez JumboCM dans Chrome (Android) ou Safari (iPhone) pour recevoir des notifications."
        : "Open JumboCM in Chrome (Android) or Safari (iPhone) to receive notifications.",
      action: null,
    },
    unconfigured: {
      title: fr ? "Alertes indisponibles" : "Alerts unavailable",
      // Team accounts get the real cause; customers get a message they can act on.
      body:
        (isAdmin ? pushConfigError() : null) ||
        (fr
          ? "Les notifications ne peuvent pas être envoyées pour le moment. Réessayez plus tard."
          : "Notifications can't be sent right now. Please try again later."),
      action: fr ? "Réessayer" : "Retry",
    },
  }[status];

  // Hidden for this session only: alerts stay required, so the prompt returns.
  const dismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  };

  // A window the host does not allow notifications in can never ask for them,
  // so the app opens itself in a real window where the permission sheet appears.
  const openOwnWindow = () => {
    window.open(location.href, "_blank", "noopener,noreferrer");
  };

  const turnOn = async () => {
    setBusy(true);
    try {
      const result = await enablePush();
      if (result === "enabled") {
        toast.success(fr ? "Notifications activées" : "Notifications enabled");
        setShow(false);
      } else if (result === "denied") {
        // Keep the prompt up: once the user allows it in the browser settings,
        // Retry turns alerts on without reloading the page.
        toast.error(fr ? "Notifications toujours bloquées" : "Notifications are still blocked");
        setStatus(pushStatus());
        setShow(true);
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
        {status === "denied" || status === "embedded" ? (
          <BellOff className="h-5 w-5" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{copy.title}</p>
        <p className="text-xs text-muted-foreground">{copy.body}</p>
      </div>
      {copy.action && (
        <Button
          size="sm"
          onClick={status === "embedded" ? openOwnWindow : turnOn}
          disabled={busy}
        >
          {copy.action}
        </Button>
      )}
      {status === "needs-install" && (
        <Share className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      )}
      <Button size="icon" variant="ghost" onClick={dismiss} aria-label={fr ? "Fermer" : "Dismiss"}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
