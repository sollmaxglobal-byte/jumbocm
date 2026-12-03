import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useI18n } from "@/hooks/useI18n";

/**
 * Brand-neutral fintech splash: a rotating progress ring over a deep navy
 * surface, shown on first app load and faded out once the app is ready.
 * Deliberately carries no site name — just a calm, premium loading state.
 *
 * Uses a `mounted` guard so the server and client initial render match
 * (both render null), avoiding SSR hydration mismatches.
 */
export function ForexPreloader() {
  const { t } = useI18n();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [mounted, setMounted] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setMounted(true);
    const timer = window.setTimeout(() => setHidden(true), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // Auth screens must paint immediately: a splash over the sign-in form reads as a hang.
  if (/^\/(login|register|forgot-password|reset-password|auth)\b/.test(path)) return null;
  if (!mounted || hidden) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070B10] transition-opacity duration-500"
      style={{ opacity: hidden ? 0 : 1 }}
    >
      {/* Soft ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute h-[360px] w-[360px] rounded-full opacity-70 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(13,148,136,0.30) 0%, rgba(13,148,136,0.08) 45%, transparent 70%)",
        }}
      />

      {/* Progress ring */}
      <div className="relative grid h-24 w-24 place-items-center">
        <span className="absolute inset-0 rounded-full border border-white/[0.06]" />
        <span
          className="absolute inset-0 rounded-full"
          style={{
            border: "2px solid transparent",
            borderTopColor: "#2DD4BF",
            borderRightColor: "rgba(201,241,88,0.45)",
            animation: "fxSpin 1.1s linear infinite",
          }}
        />
        <span
          className="absolute inset-3 rounded-full"
          style={{ border: "1px solid rgba(255,255,255,0.05)" }}
        />
        <span className="h-2 w-2 rounded-full bg-[#2DD4BF] shadow-[0_0_14px_rgba(45,212,191,0.9)]" />
      </div>

      <p className="mt-7 text-[10px] font-medium uppercase tracking-[0.32em] text-white/35">
        {t("Securing your session")}
      </p>

      {/* Thin progress line */}
      <div className="mt-5 h-[2px] w-40 overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="h-full rounded-full"
          style={{
            background: "linear-gradient(90deg, #0F766E 0%, #2DD4BF 55%, #C9F158 100%)",
            animation: "fxBar 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards",
          }}
        />
      </div>

      <style>{`
        @keyframes fxSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes fxBar {
          0% { width: 4%; }
          100% { width: 100%; }
        }
      `}</style>
    </div>
  );
}
