import { Link } from "@tanstack/react-router";
import { Eye, EyeOff, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { BrandLogo } from "@/components/BrandLogo";
import { useI18n } from "@/hooks/useI18n";

/**
 * Full-screen auth layout: brand bar, one centred card, security footer.
 * `referralName` is shown in the top bar while a referred visitor registers.
 * `footer` renders under the card (the "already have an account" / "new here" line).
 */
export function AuthTerminalShell({
  children,
  referralName,
  footer,
}: {
  children: ReactNode;
  referralName?: string | null;
  footer?: ReactNode;
}) {
  const { t } = useI18n();

  return (
    <div className="auth-root">
      <header className="auth-top">
        <Link to="/" aria-label="Glovex Express home" className="auth-brandmark">
          <BrandLogo className="auth-logo" />
        </Link>

        <div className="auth-top-mid">
          {referralName && (
            <div className="auth-refchip" title={`${t("auth.invitedBy")} ${referralName}`}>
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span className="auth-refchip-label">{t("auth.invitedBy")}</span>
              <strong>{referralName}</strong>
            </div>
          )}
        </div>

        <LanguageToggle variant="auth" />
      </header>

      <main className="auth-main">
        <div className="auth-card">{children}</div>

        {footer && <div className="auth-after">{footer}</div>}

        <div className="auth-secured">
          <span className="auth-secured-badge">
            <ShieldCheck className="h-3.5 w-3.5" />
          </span>
          <strong>{t("Secured")}</strong>
          <span className="auth-secured-div" aria-hidden="true" />
          <span>{t("Your data is protected")}</span>
          <Lock className="h-3 w-3" />
        </div>
      </main>
    </div>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> & {
  label: string;
  error?: string | null;
  /** Fixed adornment shown before the input, e.g. a dial code. */
  prefix?: ReactNode;
};

/** Labelled input; password fields get a show/hide toggle. */
export function TerminalField({ label, error, type = "text", id, prefix, ...rest }: FieldProps) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className={`auth-input${error ? " is-error" : ""}`}>
        {prefix && <span className="auth-prefix">{prefix}</span>}
        <input id={id} type={isPw && show ? "text" : type} {...rest} />
        {isPw && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t("Hide password") : t("Show password")}
            className="auth-eye"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && <p className="auth-error">{error}</p>}
    </div>
  );
}
