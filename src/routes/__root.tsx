import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { AuthProvider } from "@/hooks/useAuth";
import { ThemeProvider } from "@/hooks/useTheme";
import { I18nProvider, useI18n } from "@/hooks/useI18n";
import { TidioLoader } from "@/components/TidioLoader";
import { SendPulseLoader } from "@/components/SendPulseLoader";
import { TawkLoader } from "@/components/TawkLoader";
import { ZendeskLoader } from "@/components/ZendeskLoader";
import { Toaster } from "@/components/ui/sonner";
import { AnnouncementPopup } from "@/components/AnnouncementPopup";
import { ForexPreloader } from "@/components/ForexPreloader";
import { registerAppWorker } from "@/lib/pwa-install";

import appCss from "../styles.css?url";

/**
 * `beforeinstallprompt` fires once, possibly before React mounts, and can only be
 * used once — stash it here so the install button can trigger it on demand.
 */
const INSTALL_CAPTURE_SCRIPT = [
  "window.__jumboInstallPrompt=null;",
  'addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__jumboInstallPrompt=e;dispatchEvent(new Event("jumbo:installready"))});',
  'addEventListener("appinstalled",function(){window.__jumboInstallPrompt=null;try{localStorage.setItem("jumbocm_app_installed","1")}catch(_){}dispatchEvent(new Event("jumbo:installready"))});',
].join("");

function NotFoundComponent() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("Page not found")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("The page you're looking for doesn't exist or has been moved.")}
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Go home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("This page didn't load")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("Something went wrong on our end. You can try refreshing or head back home.")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("Try again")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("Go home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Glovex Express" },
      { title: "Glovex Express — Grow your capital with confidence" },
      {
        name: "description",
        content:
          "Glovex Express is a professional investment platform in Cameroon. Earn daily returns in XAF with secure, transparent plans.",
      },
      { name: "author", content: "Glovex Express" },
      { property: "og:title", content: "Glovex Express — Grow your capital with confidence" },
      {
        property: "og:description",
        content:
          "Daily returns in XAF. Secure manual deposits via Mobile Money, bank transfer or crypto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "theme-color", content: "#171a1b" },
      { property: "og:url", content: "https://jumbocm.vercel.app/" },
      { property: "og:site_name", content: "Glovex Express" },
    ],
    links: [
      { rel: "canonical", href: "https://jumbocm.vercel.app/" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700&display=swap",
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Chrome only offers the install prompt when a service worker with a fetch
  // handler is active, so register it on every route (login included).
  useEffect(() => registerAppWorker(), []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <ForexPreloader />
            <Outlet />
            <Toaster richColors position="top-right" />
            <TawkLoader />
            <TidioLoader />
            <SendPulseLoader />
            <ZendeskLoader />
            <AnnouncementPopup />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
