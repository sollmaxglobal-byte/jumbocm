import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Copy, Gift, ReceiptText, Sparkles, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Money } from "@/components/Money";
import { formatDate, txRef } from "@/lib/format";
import { useI18n } from "@/hooks/useI18n";
import type { TransactionRow } from "./TransactionLedger";

type Detail = {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  reviewed_at?: string | null;
  admin_note?: string | null;
  reference?: string | null;
  payer_phone?: string | null;
  payment_method_id?: string | null;
  method?: string | null;
  account_name?: string | null;
  account_number?: string | null;
  description?: string | null;
  ref_id?: string | null;
};

const KIND_META: Record<
  TransactionRow["kind"],
  { icon: typeof Sparkles; className: string; en: string; fr: string }
> = {
  deposit: {
    icon: TrendingUp,
    className: "bg-success/10 text-success",
    en: "Deposit",
    fr: "Dépôt",
  },
  withdrawal: {
    icon: ReceiptText,
    className: "bg-warning/10 text-warning",
    en: "Withdrawal",
    fr: "Retrait",
  },
  profit: { icon: Sparkles, className: "bg-gold/10 text-gold", en: "Profit", fr: "Profit" },
  investment: {
    icon: TrendingUp,
    className: "bg-primary/10 text-primary",
    en: "Investment",
    fr: "Investissement",
  },
  referral: {
    icon: Gift,
    className: "bg-primary/10 text-primary",
    en: "Referral",
    fr: "Parrainage",
  },
};

function statusMeta(status: string) {
  const s = status.toLowerCase();
  if (s === "approved" || s === "paid" || s === "completed")
    return { label: "Completed", labelFr: "Terminé", className: "bg-success/10 text-success" };
  if (s === "rejected" || s === "failed" || s === "cancelled")
    return {
      label: "Rejected",
      labelFr: "Refusé",
      className: "bg-destructive/10 text-destructive",
    };
  return { label: "Pending", labelFr: "En attente", className: "bg-warning/10 text-warning" };
}

/** UTC clock time, matching the UTC date shown next to it. */
function timeOf(iso: string) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/**
 * Full details for one ledger entry: the transaction ID plus the deposit or
 * withdrawal information behind it, opened by tapping the row.
 */
export function TransactionDetailDialog({
  row,
  onClose,
}: {
  row: TransactionRow | null;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const fr = lang === "fr";
  const [detail, setDetail] = useState<Detail | null>(null);
  const [methodLabel, setMethodLabel] = useState("—");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!row) return;
    let cancelled = false;
    setDetail(null);
    setMethodLabel("—");
    setCopied(false);
    setLoading(true);
    (async () => {
      const query =
        row.kind === "deposit"
          ? supabase.from("deposits").select("*").eq("id", row.refId).maybeSingle()
          : row.kind === "withdrawal"
            ? supabase.from("withdrawals").select("*").eq("id", row.refId).maybeSingle()
            : supabase.from("transactions").select("*").eq("id", row.refId).maybeSingle();
      const { data } = await query;
      if (cancelled) return;
      const record = (data as Detail | null) ?? null;
      setDetail(record);
      if (record && row.kind === "deposit" && record.payment_method_id) {
        const { data: m } = await supabase
          .from("payment_methods")
          .select("label")
          .eq("id", record.payment_method_id)
          .maybeSingle();
        if (!cancelled) setMethodLabel(m?.label ?? "—");
      } else if (record && row.kind === "withdrawal") {
        setMethodLabel(String(record.method ?? "—").replace(/_/g, " "));
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [row]);

  if (!row) return null;

  const kind = KIND_META[row.kind];
  const Icon = kind.icon;
  const status = statusMeta(row.status);
  const income = row.amount >= 0;
  const reference = `#${txRef(row.refId)}`;

  const rows: Array<[string, React.ReactNode]> = [
    [
      fr ? "Identifiant de transaction" : "Transaction ID",
      <span className="font-mono text-[12.5px] font-semibold tracking-wide">{reference}</span>,
    ],
    [fr ? "Type" : "Type", fr ? kind.fr : kind.en],
    [
      fr ? "Statut" : "Status",
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${status.className}`}
      >
        {fr ? status.labelFr : status.label}
      </span>,
    ],
    [
      fr ? "Date" : "Date",
      `${formatDate(row.date)}${timeOf(row.date) ? ` · ${timeOf(row.date)} UTC` : ""}`,
    ],
  ];

  if (detail?.reviewed_at)
    rows.push([
      fr ? "Traité le" : "Processed",
      `${formatDate(detail.reviewed_at)}${timeOf(detail.reviewed_at) ? ` · ${timeOf(detail.reviewed_at)} UTC` : ""}`,
    ]);

  if (row.kind === "withdrawal") {
    rows.push([fr ? "Méthode de paiement" : "Payout method", methodLabel]);
    if (detail?.account_name)
      rows.push([fr ? "Nom du compte" : "Account name", detail.account_name]);
    if (detail?.account_number)
      rows.push([
        fr ? "Numéro du compte" : "Account number",
        <span className="font-mono text-[12.5px]">{detail.account_number}</span>,
      ]);
  } else if (row.kind === "deposit") {
    rows.push([fr ? "Méthode de paiement" : "Payment method", methodLabel]);
    if (detail?.reference) rows.push([fr ? "Référence" : "Payment reference", detail.reference]);
    if (detail?.payer_phone)
      rows.push([fr ? "Téléphone payeur" : "Payer phone", detail.payer_phone]);
  } else if (row.kind === "referral" && detail?.ref_id) {
    rows.push([
      fr ? "Dépôt source" : "Source deposit",
      <span className="font-mono text-[12.5px]">#{txRef(detail.ref_id)}</span>,
    ]);
  } else if (detail?.description) {
    rows.push([fr ? "Description" : "Description", detail.description]);
  }

  if (detail?.admin_note)
    rows.push([fr ? "Note de JumboCM" : "Note from JumboCM", detail.admin_note]);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(txRef(row.refId));
      setCopied(true);
      toast.success(fr ? "Identifiant copié" : "Transaction ID copied");
    } catch {
      toast.error(fr ? "Copie impossible" : "Could not copy");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 text-left">
            <span
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${kind.className}`}
              aria-hidden
            >
              <Icon className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base">
                {fr ? kind.fr : kind.en}
                {row.kind === "deposit"
                  ? fr
                    ? " (Crédit)"
                    : " (Credit)"
                  : row.kind === "withdrawal"
                    ? fr
                      ? " (Débit)"
                      : " (Debit)"
                    : ""}
              </DialogTitle>
              <DialogDescription className="text-xs">{row.label}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-2xl border border-border bg-muted/30 px-4 py-5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {fr ? "Montant" : "Amount"}
          </p>
          <p className={`mt-1.5 text-2xl font-bold ${income ? "text-success" : "text-foreground"}`}>
            {income ? "+" : "−"}
            <Money value={Math.abs(row.amount)} />
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {row.kind === "withdrawal"
                ? fr
                  ? "Informations du retrait"
                  : "Withdrawal information"
                : row.kind === "deposit"
                  ? fr
                    ? "Informations du dépôt"
                    : "Deposit information"
                  : fr
                    ? "Détails de la transaction"
                    : "Transaction details"}
            </h3>
            <button
              type="button"
              onClick={() => void copyId()}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Copy className="h-3 w-3" />
              {copied ? (fr ? "Copié" : "Copied") : fr ? "Copier l’ID" : "Copy ID"}
            </button>
          </div>

          <dl className="mt-2 divide-y divide-border/70 overflow-hidden rounded-xl border border-border/70">
            {loading ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                {fr ? "Chargement des détails…" : "Loading details…"}
              </div>
            ) : (
              rows.map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 px-3 py-2.5">
                  <dt className="text-[12px] text-muted-foreground">{label}</dt>
                  <dd className="max-w-[62%] break-words text-right text-[12.5px] font-medium text-foreground">
                    {value}
                  </dd>
                </div>
              ))
            )}
          </dl>
        </div>

        {(row.kind === "deposit" || row.kind === "withdrawal") && (
          <Button asChild variant="outline" className="w-full">
            <Link to="/dashboard/receipt/$kind/$id" params={{ kind: row.kind, id: row.refId }}>
              <ReceiptText className="mr-2 h-4 w-4" />
              {fr ? "Voir le reçu complet" : "View full receipt"}
            </Link>
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
