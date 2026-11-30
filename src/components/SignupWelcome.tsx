import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/hooks/useI18n";

/**
 * Shown right after a successful sign-up. Confirms the account, welcomes the new
 * customer, and counts down before sending them to their dashboard.
 */
export function SignupWelcome({
  name,
  seconds = 5,
  onDone,
}: {
  name?: string;
  seconds?: number;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const tick = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const timer = window.setTimeout(() => done.current(), seconds * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(timer);
    };
  }, [seconds]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signup-welcome-title"
      className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      style={{ paddingTop: "max(1rem, env(safe-area-inset-top))" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 22 }}
        className="w-full max-w-sm overflow-hidden rounded-3xl border p-6 text-center shadow-2xl"
        style={{ borderColor: "rgba(216,180,106,0.4)", background: "#0b1416" }}
      >
        <motion.span
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 260, damping: 16 }}
          className="mx-auto grid h-16 w-16 place-items-center rounded-full"
          style={{ background: "rgba(216,180,106,0.14)", color: "#e8c98a" }}
        >
          <CheckCircle2 className="h-8 w-8" strokeWidth={2.2} />
        </motion.span>

        <h2
          id="signup-welcome-title"
          className="mt-4 font-display text-2xl font-bold leading-tight"
          style={{ color: "#f7f4ec" }}
        >
          {t("auth.welcomeTitle")}
        </h2>

        <p className="mt-2 text-sm leading-relaxed" style={{ color: "#9fada6" }}>
          {name ? t("auth.welcomeBodyNamed", { name }) : t("auth.welcomeBody")}
        </p>

        <div className="mt-5">
          <div
            className="h-1.5 w-full overflow-hidden rounded-full"
            style={{ background: "rgba(255,255,255,0.08)" }}
          >
            <motion.div
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: seconds, ease: "linear" }}
              className="h-full rounded-full"
              style={{ background: "linear-gradient(90deg,#8fae9d,#e8c98a)" }}
            />
          </div>
          <p className="mt-2 text-xs" style={{ color: "#93a19a" }} aria-live="polite">
            {t("auth.welcomeRedirect", { seconds: left })}
          </p>
        </div>

        <button
          type="button"
          onClick={onDone}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.99]"
          style={{ background: "#d8b46a", color: "#101a18" }}
        >
          {t("auth.welcomeGo")}
          <ArrowRight className="h-4 w-4" strokeWidth={3} />
        </button>
      </motion.div>
    </div>
  );
}
