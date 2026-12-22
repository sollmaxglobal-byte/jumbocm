import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { sendEmail } from "@/lib/email-client";
import { registerAccount } from "@/lib/register.functions";
import { AuthTerminalShell, TerminalField } from "@/components/AuthTerminal";
import { SignupWelcome } from "@/components/SignupWelcome";
import { autoEnablePush } from "@/lib/push-client";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create your account — Glovex Express" },
      {
        name: "description",
        content:
          "Register a free Glovex Express account in under a minute and start investing in XAF.",
      },
      { property: "og:title", content: "Create your account — Glovex Express" },
      {
        property: "og:description",
        content: "Register a free Glovex Express account in under a minute.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

const signupSchema = z.object({
  full_name: z.string().min(2, "Enter your full name").max(80),
  phone: z.string().min(7, "Enter a valid phone number").max(20),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").max(72),
});

/** The dial code is a fixed prefix on the field, so a bare local number gets it added. */
function withDialCode(raw: string) {
  const value = raw.trim();
  return value.startsWith("+") ? value : `+237 ${value}`.trim();
}

function RegisterPage() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [refName, setRefName] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [welcome, setWelcome] = useState<{ name: string } | null>(null);

  useEffect(() => {
    if (!loading && user && !welcome) nav({ to: "/dashboard" });
  }, [user, loading, welcome, nav]);

  useEffect(() => {
    let cancelled = false;
    const code = new URLSearchParams(window.location.search).get("ref")?.trim() ?? "";
    if (!code) return;

    setRefCode(code);
    supabase.rpc("referrer_name", { _code: code }).then(({ data, error }) => {
      if (cancelled || error) return;
      setRefName(typeof data === "string" && data.trim() ? data.trim() : null);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pw !== confirm) {
      toast.error(t("Passwords do not match"));
      return;
    }
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      const v = signupSchema.parse({
        full_name: fd.get("full_name"),
        phone: withDialCode(String(fd.get("phone") ?? "")),
        email: fd.get("email"),
        password: fd.get("password"),
      });
      // Account is created server-side (email auto-confirmed, no strong-password policy).
      await registerAccount({
        data: {
          full_name: v.full_name,
          phone: v.phone,
          email: v.email,
          password: v.password,
          referral_code: refCode,
        },
      });
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: v.email,
        password: v.password,
      });
      if (signInError) throw signInError;
      // A new account gets alerts on this device without hunting for a setting.
      void autoEnablePush().catch(() => {});
      sendEmail({ to: v.email, template_key: "welcome", variables: { name: v.full_name } });
      setWelcome({ name: v.full_name });
    } catch (err) {
      const msg = err instanceof z.ZodError ? err.issues[0].message : (err as Error).message;
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  const mismatch = confirm.length > 0 && pw !== confirm ? t("Passwords do not match") : null;

  return (
    <>
      <AuthTerminalShell
        referralName={refName}
        footer={
          <>
            {t("auth.haveAccount")} <Link to="/login">{t("auth.loginLink")}</Link>
          </>
        }
      >
        <span className="auth-pill">{t("Open your account")}</span>
        <h1 className="auth-title">{t("auth.registerTitle")}</h1>
        <p className="auth-sub">{t("auth.signUpSub")}</p>
        <span className="auth-rule" aria-hidden="true" />

        <form onSubmit={onSubmit} className="auth-form">
          <TerminalField
            id="full_name"
            name="full_name"
            label={t("auth.fullName")}
            required
            maxLength={80}
            autoComplete="name"
            placeholder={t("Jane Doe")}
          />
          <TerminalField
            id="phone"
            name="phone"
            type="tel"
            inputMode="tel"
            label={t("auth.phone")}
            required
            maxLength={20}
            autoComplete="tel-national"
            placeholder="6XX XXX XXX"
            prefix={
              <>
                <span className="auth-flag" aria-hidden="true">
                  🇨🇲
                </span>
                <span>+237</span>
              </>
            }
          />
          <TerminalField
            id="email"
            name="email"
            type="email"
            label={t("auth.email")}
            required
            autoComplete="email"
            placeholder="you@example.com"
          />
          <TerminalField
            id="password"
            name="password"
            type="password"
            label={t("auth.password")}
            required
            minLength={6}
            autoComplete="new-password"
            placeholder={t("Password")}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <TerminalField
            id="confirm_password"
            name="confirm_password"
            type="password"
            label={t("Confirm password")}
            required
            autoComplete="new-password"
            placeholder={t("Repeat password")}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            error={mismatch}
          />
          <p className="auth-note">
            {t("By continuing you agree to the Glovex Express terms and privacy policy.")}
          </p>
          <button type="submit" disabled={busy || !!mismatch} className="auth-submit">
            <span>{busy ? t("common.pleaseWait") : t("auth.signUp")}</span>
            {busy ? (
              <Loader2 className="h-[18px] w-[18px] animate-spin" />
            ) : (
              <ArrowRight className="h-[18px] w-[18px]" strokeWidth={3} />
            )}
          </button>
        </form>
      </AuthTerminalShell>

      {welcome && (
        <SignupWelcome name={welcome.name} seconds={5} onDone={() => nav({ to: "/dashboard" })} />
      )}
    </>
  );
}
