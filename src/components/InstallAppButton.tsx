import { useEffect, useState, type ReactNode } from "react";
import { Download, Loader2, MoreVertical, Plus, Share, Smartphone } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/hooks/useI18n";
import { appInstalled, isIos, isStandalone } from "@/lib/push-client";
import { isInAppBrowser, onInstallStateChange, promptInstall } from "@/lib/pwa-install";

/**
 * "Install app now" button for the auth screens.
 * Uses the browser's native install sheet when available and falls back to
 * step-by-step instructions for iPhone/iPad and in-app browsers.
 */
export function InstallAppButton() {
  const { lang } = useI18n();
  const fr = lang === "fr";
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    return onInstallStateChange(() => setInstalled(appInstalled()));
  }, []);

  if (installed) return null;

  const onClick = async () => {
    setBusy(true);
    try {
      const result = await promptInstall();
      if (result === "accepted") {
        setInstalled(true);
        return;
      }
      if (result === "dismissed") return;
      setHelpOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const inApp = isInAppBrowser();
  const ios = isIos();

  return (
    <>
      <button
        type="button"
        className="auth-install"
        onClick={onClick}
        disabled={busy}
        aria-label={
          fr ? "Installer l’application Glovex Express" : "Install the Glovex Express app"
        }
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Download className="h-4 w-4" aria-hidden />
        )}
        <span>{fr ? "Installer l’application" : "Install app now"}</span>
      </button>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {fr
                ? "Installer Glovex Express sur votre téléphone"
                : "Install Glovex Express on your phone"}
            </DialogTitle>
            <DialogDescription>
              {inApp
                ? fr
                  ? "Ouvrez ce site dans Chrome (Android) ou Safari (iPhone) pour l’installer."
                  : "Open this page in Chrome (Android) or Safari (iPhone) to install it."
                : fr
                  ? "Ajoutez l’application à votre écran d’accueil pour y accéder en un tap."
                  : "Add the app to your home screen so it opens in one tap."}
            </DialogDescription>
          </DialogHeader>

          {!inApp && (
            <ol className="space-y-3 pt-1">
              {ios ? (
                <>
                  <Step icon={<Share className="h-4 w-4" />}>
                    {fr ? (
                      <>
                        Appuyez sur <strong>Partager</strong> dans la barre de Safari.
                      </>
                    ) : (
                      <>
                        Tap the <strong>Share</strong> button in Safari’s toolbar.
                      </>
                    )}
                  </Step>
                  <Step icon={<Plus className="h-4 w-4" />}>
                    {fr ? (
                      <>
                        Choisissez <strong>« Sur l’écran d’accueil »</strong>.
                      </>
                    ) : (
                      <>
                        Choose <strong>“Add to Home Screen”</strong>.
                      </>
                    )}
                  </Step>
                  <Step icon={<Smartphone className="h-4 w-4" />}>
                    {fr ? (
                      <>
                        Appuyez sur <strong>Ajouter</strong>. L’application apparaît sur votre écran
                        d’accueil.
                      </>
                    ) : (
                      <>
                        Tap <strong>Add</strong>. The app appears on your home screen.
                      </>
                    )}
                  </Step>
                </>
              ) : (
                <>
                  <Step icon={<MoreVertical className="h-4 w-4" />}>
                    {fr ? (
                      <>
                        Appuyez sur le menu <strong>⋮</strong> de Chrome, en haut à droite.
                      </>
                    ) : (
                      <>
                        Tap Chrome’s <strong>⋮</strong> menu in the top right.
                      </>
                    )}
                  </Step>
                  <Step icon={<Download className="h-4 w-4" />}>
                    {fr ? (
                      <>
                        Choisissez <strong>Installer l’application</strong> — pas « Ajouter à
                        l’écran d’accueil », qui ouvre Chrome.
                      </>
                    ) : (
                      <>
                        Choose <strong>Install app</strong> — not “Add to Home screen”, which opens
                        in Chrome.
                      </>
                    )}
                  </Step>
                  <Step icon={<Smartphone className="h-4 w-4" />}>
                    {fr
                      ? "Confirmez : Glovex Express s’ouvre comme une application."
                      : "Confirm — Glovex Express then opens like an app."}
                  </Step>
                </>
              )}
            </ol>
          )}

          <p className="text-xs text-muted-foreground">
            {fr
              ? "Après l’installation, ouvrez l’application et activez les notifications pour recevoir les alertes de paiement."
              : "After installing, open the app and turn on notifications to get payout alerts."}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Step({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-sm">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        {icon}
      </span>
      <span className="leading-snug">{children}</span>
    </li>
  );
}
