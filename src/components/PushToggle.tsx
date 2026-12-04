import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/useI18n";
import { disablePush, enablePush, pushEnabled, pushStatus, type PushStatus } from "@/lib/push-client";

const STATUS_NOTE: Record<PushStatus, { en: string; fr: string }> = {
  ready: {
    en: "Get instant alerts for every deposit, withdrawal and announcement.",
    fr: "Recevez une alerte instantanée pour chaque dépôt, retrait et annonce.",
  },
  "needs-install": {
    en: "On iPhone, tap Share → “Add to Home Screen”, then turn alerts on from the installed app.",
    fr: "Sur iPhone, appuyez sur Partager → « Sur l’écran d’accueil », puis activez les alertes depuis l’app installée.",
  },
  embedded: {
    en: "This preview window blocks notifications. Open the app in its own tab to turn alerts on.",
    fr: "Cette fenêtre d’aperçu bloque les notifications. Ouvrez l’app dans son propre onglet pour activer les alertes.",
  },
  denied: {
    en: "Blocked in your browser. Allow notifications for JumboCM in site settings to turn alerts back on.",
    fr: "Bloquées par le navigateur. Autorisez les notifications pour JumboCM dans les réglages du site.",
  },
  unsupported: {
    en: "This browser can’t receive push notifications. Use Chrome on Android or Safari on iPhone.",
    fr: "Ce navigateur ne gère pas les notifications push. Utilisez Chrome (Android) ou Safari (iPhone).",
  },
  unconfigured: {
    en: "Push notifications are not available yet.",
    fr: "Les notifications push ne sont pas encore disponibles.",
  },
};

type PushToggleProps = {
  /** "admin" points the copy at the admin console alerts. */
  audience?: "customer" | "admin";
  /** Called after this device is turned on or off. */
  onChange?: (on: boolean) => void;
};

const ADMIN_READY = {
  en: "Get an instant alert on this device for every new customer message, deposit and withdrawal.",
  fr: "Recevez une alerte instantanée sur cet appareil pour chaque message client, dépôt et retrait.",
};

export function PushToggle({ audience = "customer", onChange }: PushToggleProps = {}) {
  const { lang } = useI18n();
  const fr = lang === "fr";
  const [on, setOn] = useState(false);
  const [status, setStatus] = useState<PushStatus>("ready");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setStatus(pushStatus());
    void pushEnabled().then(setOn);
  }, []);

  const canToggle = status === "ready";

  const toggle = async () => {
    setBusy(true);
    try {
      if (on) {
        await disablePush();
        setOn(false);
        onChange?.(false);
        toast.success(fr ? "Notifications désactivées" : "Notifications turned off");
      } else {
        const res = await enablePush();
        if (res === "enabled") {
          setOn(true);
          setStatus("ready");
          onChange?.(true);
          toast.success(fr ? "Notifications activées" : "Notifications turned on");
        } else if (res === "denied") {
          setStatus("denied");
          toast.error(
            fr ? "Notifications bloquées par le navigateur" : "Notifications blocked in your browser",
          );
        } else {
          setStatus(res);
        }
      }
    } catch {
      toast.error(fr ? "Action impossible" : "Could not update notifications");
    } finally {
      setBusy(false);
    }
  };

  const note = status === "ready" && audience === "admin" ? ADMIN_READY : STATUS_NOTE[status];

  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {on ? (
            <Bell className="h-4 w-4 text-primary" />
          ) : (
            <BellOff className="h-4 w-4 text-muted-foreground" />
          )}
          <span className="font-display text-base text-primary">
            {fr ? "Notifications push" : "Push notifications"}
          </span>
        </div>
        <Button
          size="sm"
          variant={on ? "outline" : "default"}
          disabled={busy || (!canToggle && !on)}
          onClick={toggle}
        >
          {on
            ? fr
              ? "Désactiver"
              : "Turn off"
            : fr
              ? "Activer"
              : "Turn on"}
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{fr ? note.fr : note.en}</p>
    </div>
  );
}
