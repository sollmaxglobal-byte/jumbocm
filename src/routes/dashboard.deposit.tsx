import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { ArrowLeft, Check, Clock3, FileImage, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { checkKorapayDeposit, startKorapayDeposit } from "@/lib/korapay.functions";
import { startNowpaymentsDeposit } from "@/lib/nowpayments.functions";
import { notifyAdminsOfRequest } from "@/lib/admin-alerts.functions";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { NumericKeypad } from "@/components/NumericKeypad";
import { MethodPaymentScreen } from "@/components/deposit/MethodPaymentScreen";
import { rememberPendingPlan } from "@/hooks/usePendingPlan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/dashboard/deposit")({
  // `upgrade` carries the pending plan upgrade this deposit is paying for, so the
  // upgrade completes automatically once the payment is approved.
  validateSearch: z.object({
    amount: z.coerce.number().optional(),
    upgrade: z.string().optional(),
    // `plan` + `need` carry the investment plan this payment is funding, so the
    // plan activates automatically once the deposit is approved.
    plan: z.string().optional(),
    need: z.coerce.number().optional(),
  }),
  component: DepositPage,
});

type MethodId = string;
type Method = {
  id: MethodId;
  name: string;
  number: string;
  enabled: boolean;
  instructions?: string;
  accountName?: string;
};
type Settings = {
  deposit_min_amount?: number;
  deposit_max_amount?: number;
  korapay_enabled?: boolean;
  nowpayments_enabled?: boolean;
};

const KORAPAY = "korapay";
const NOWPAYMENTS = "nowpayments";

const QUICK_AMOUNTS = [5000, 10000, 25000, 50000];
const fallbackSettings = { deposit_min_amount: 1000, deposit_max_amount: 1000000 };

const GOLD = "#f6c85a";
const INK = "#0f0f12";
const CARD = "#17171c";

function money(value: string | number) {
  return Number(value || 0).toLocaleString("en-US");
}
function shortMoney(value: number) {
  return value >= 1000 ? `${value / 1000}k` : String(value);
}
/** Groups a half-typed amount, keeping a trailing "." while the customer types. */
function typedMoney(value: string) {
  const [whole, decimals] = value.split(".");
  const grouped = Number(whole || "0").toLocaleString("en-US");
  return value.includes(".") ? `${grouped}.${decimals ?? ""}` : grouped;
}
function makeReference() {
  return `JCM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}
function methodName(method: Method | undefined) {
  return method?.name ?? "Mobile Money";
}

function MethodLogo({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes("mtn"))
    return (
      <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md bg-[#ffcb05] text-[13px] font-black italic tracking-tight text-[#0b3f8f]">
        MTN
      </span>
    );
  if (lower.includes("orange"))
    return (
      <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md bg-[#ff7900] text-[11px] font-bold lowercase text-white">
        orange
      </span>
    );
  return (
    <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md bg-white/10 text-[11px] font-bold text-white">
      {name.slice(0, 3).toUpperCase()}
    </span>
  );
}

function DepositPage() {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const {
    amount: presetAmount,
    upgrade: upgradeId,
    plan: planId,
    need: planNeed,
  } = Route.useSearch();
  const [amount, setAmount] = useState(presetAmount ? String(Math.round(presetAmount)) : "");
  const [method, setMethod] = useState<MethodId | null>(null);
  const [reference] = useState(makeReference);
  // A prefilled amount (an investment shortfall, a plan upgrade) already answers the
  // amount question, so the customer lands straight on the payment-method picker.
  const [step, setStep] = useState<1 | 2 | 3 | 4>(presetAmount ? 2 : 1);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [settings, setSettings] = useState<Settings>(fallbackSettings);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [remaining, setRemaining] = useState(900);
  // Wall-clock end of the 15-minute payment window, so the countdown stays
  // accurate instead of drifting with every re-created interval.
  const [paymentDeadline, setPaymentDeadline] = useState(0);
  const [depositStatus, setDepositStatus] = useState("pending");
  const [payPhone, setPayPhone] = useState("");
  const [charging, setCharging] = useState(false);
  const [chargeId, setChargeId] = useState<string | null>(null);
  const startCharge = useServerFn(startKorapayDeposit);
  const checkCharge = useServerFn(checkKorapayDeposit);
  const startCrypto = useServerFn(startNowpaymentsDeposit);
  const [cryptoBusy, setCryptoBusy] = useState(false);
  const [planName, setPlanName] = useState("");

  // Name of the investment plan this payment funds, shown in the banner.
  useEffect(() => {
    if (!planId) return;
    let mounted = true;
    void (async () => {
      const { data } = await supabase.from("plans").select("name").eq("id", planId).maybeSingle();
      if (mounted && data?.name) setPlanName(data.name);
    })();
    return () => {
      mounted = false;
    };
  }, [planId]);

  /** Ties this payment to the pending plan upgrade so approving it completes the upgrade. */
  async function linkUpgrade(depositId?: string | null) {
    if (!upgradeId) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).rpc("link_upgrade_deposit", {
        _upgrade_id: upgradeId,
        _deposit_id: depositId ?? null,
        _reference: depositId ? null : reference,
      });
    } catch {
      // The upgrade simply stays pending; the customer can retry from the upgrade page.
    }
  }

  /** Remembers the plan this payment funds, so approval activates it. */
  function rememberPlan(depositId?: string | null) {
    if (!planId || !depositId) return;
    rememberPendingPlan({
      planId,
      planName,
      need: Number(planNeed ?? amountNumber),
      depositId,
    });
  }

  const [activeMethods, setActiveMethods] = useState<Method[]>([]);
  const selectedMethod = activeMethods.find((m) => m.id === method);
  const instant = method === KORAPAY;
  const instantEnabled = Boolean(settings.korapay_enabled);
  const crypto = method === NOWPAYMENTS;
  const cryptoEnabled = Boolean(settings.nowpayments_enabled);
  const amountNumber = Number(amount);
  const minAmount = Number(settings.deposit_min_amount ?? fallbackSettings.deposit_min_amount);
  const maxAmount = Number(settings.deposit_max_amount ?? fallbackSettings.deposit_max_amount);
  const amountError =
    amount && (amountNumber < minAmount || amountNumber > maxAmount)
      ? t("Enter an amount between {min} and {max} FCFA.", {
          min: money(minAmount),
          max: money(maxAmount),
        })
      : "";

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [{ data: settingsData }, { data: methodsData }, { data: cryptoData }] =
        await Promise.all([
          supabase
            .from("public_settings")
            .select("deposit_min_amount, deposit_max_amount, korapay_enabled")
            .eq("id", 1)
            .maybeSingle(),
          supabase
            .from("payment_methods")
            .select("id, label, account_name, account_number, instructions, active, scope")
            .eq("active", true)
            .in("scope", ["deposit", "both"])
            .order("type"),
          // Queried separately: the column only exists after the NOWPayments migration,
          // so a failure here must not disable the other deposit methods.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (supabase as any)
            .from("public_settings")
            .select("nowpayments_enabled")
            .eq("id", 1)
            .maybeSingle(),
        ]);
      if (mounted && settingsData) {
        setSettings({
          ...(settingsData as Settings),
          nowpayments_enabled: Boolean(cryptoData?.nowpayments_enabled),
        });
        // A prefilled shortfall can sit below the deposit minimum; pay the minimum.
        const min = Number(settingsData.deposit_min_amount ?? fallbackSettings.deposit_min_amount);
        if (presetAmount && presetAmount < min) setAmount(String(min));
      }
      if (mounted && methodsData)
        setActiveMethods(
          methodsData
            .map((item) => ({
              id: item.id,
              name: item.label,
              number: item.account_number ?? "",
              enabled: item.active,
              instructions: item.instructions ?? undefined,
              accountName: item.account_name ?? undefined,
            }))
            .filter((item) => item.number),
        );
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [presetAmount]);

  useEffect(() => {
    if (step === 2 && activeMethods.length === 1 && !settings.korapay_enabled)
      setMethod(activeMethods[0].id);
  }, [step, activeMethods, settings.korapay_enabled]);

  useEffect(() => {
    if (step !== 3 || paymentDeadline) return;
    setPaymentDeadline(Date.now() + 15 * 60 * 1000);
  }, [step, paymentDeadline]);

  useEffect(() => {
    if (step !== 3 || !paymentDeadline) return;
    const tick = () => setRemaining(Math.max(0, Math.round((paymentDeadline - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [step, paymentDeadline]);

  useEffect(() => {
    if (!submitted) return;
    const poll = window.setInterval(async () => {
      const { data } = await supabase
        .from("deposits")
        .select("status")
        .eq("reference", reference)
        .maybeSingle();
      if (data?.status) setDepositStatus(data.status);
    }, 10000);
    return () => window.clearInterval(poll);
  }, [submitted, reference]);

  useEffect(() => {
    if (!chargeId) return;
    const poll = window.setInterval(async () => {
      try {
        const res = await checkCharge({ data: { depositId: chargeId } });
        if (res.status === "approved") {
          window.clearInterval(poll);
          navigate({ to: "/deposit-pending/$id", params: { id: chargeId } });
        } else if (res.status === "rejected") {
          window.clearInterval(poll);
          setCharging(false);
          setChargeId(null);
          toast.error(t("The payment was not completed. Please try again."));
        }
      } catch {
        /* keep polling */
      }
    }, 5000);
    return () => window.clearInterval(poll);
  }, [chargeId, checkCharge, navigate]);

  async function copy(value: string) {
    await navigator.clipboard.writeText(value);
    toast.success(t("Copied to clipboard"));
  }

  // The amount is typed on the on-screen keypad only, so the device keyboard never opens.
  function pressKey(key: string) {
    setAmount((prev) => {
      if (key === ".") {
        if (prev.includes(".")) return prev;
        return prev ? `${prev}.` : "0.";
      }
      const [whole, decimals] = prev.split(".");
      if (decimals !== undefined && decimals.length >= 2) return prev;
      if (decimals === undefined && whole.length >= 10) return prev;
      return `${prev}${key}`;
    });
  }

  function pressDelete() {
    setAmount((prev) => prev.slice(0, -1));
  }

  function next() {
    if (step === 1) {
      if (!amount || amountNumber < minAmount || amountNumber > maxAmount) {
        toast.error(amountError || t("Enter a valid amount."));
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!method) {
        toast.error(t("Choose an active payment method."));
        return;
      }
      setStep(3);
    } else if (step === 3) setStep(4);
  }

  async function payInstantly() {
    if (charging) return;
    const phone = payPhone.replace(/\D/g, "");
    if (phone.replace(/^237/, "").length !== 9) {
      toast.error(t("Enter your 9-digit mobile money number."));
      return;
    }
    setCharging(true);
    setDepositStatus("pending");
    try {
      const res = await startCharge({ data: { amount: amountNumber, phone } });
      setChargeId(res.depositId);
      rememberPlan(res.depositId);
      await linkUpgrade(res.depositId);
      if (res.status === "success") {
        navigate({ to: "/deposit-pending/$id", params: { id: res.depositId } });
      } else {
        toast.success(t("Approve the payment prompt on your phone."));
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Could not start the payment."),
      );
      setCharging(false);
    }
  }

  async function payWithCrypto() {
    if (cryptoBusy) return;
    setCryptoBusy(true);
    try {
      const res = await startCrypto({ data: { amount: amountNumber } });
      rememberPlan(res.depositId);
      await linkUpgrade(res.depositId);
      window.location.href = res.invoiceUrl;
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Could not start the crypto payment."),
      );
      setCryptoBusy(false);
    }
  }

  async function submitProof() {
    if (!user || !uploadedFile || !selectedMethod) {
      toast.error(t("Upload your payment proof to continue."));
      return;
    }
    setSubmitting(true);
    try {
      const path = `${user.id}/${reference}`;
      const { error: uploadError } = await supabase.storage
        .from("payment-proofs")
        .upload(path, uploadedFile, { upsert: true, contentType: uploadedFile.type });
      if (uploadError) throw uploadError;
      const { data: createdDeposit, error } = await supabase
        .from("deposits")
        .insert({
          user_id: user.id,
          amount: amountNumber,
          payment_method_id: method,
          reference,
          proof_url: path,
          status: "pending",
        })
        .select("id")
        .single();
      if (error) throw error;
      if (!createdDeposit) throw new Error("Deposit was created without an ID.");
      rememberPlan(createdDeposit.id);
      await linkUpgrade(createdDeposit.id);
      // Ring every admin device now, so the deposit is reviewed in time.
      void notifyAdminsOfRequest({ data: { type: "deposit", id: createdDeposit.id } }).catch(
        (error) => console.warn("[admin-alert] deposit push failed", error),
      );
      toast.success(t("Proof uploaded successfully"));
      navigate({ to: "/deposit-pending/$id", params: { id: createdDeposit.id } });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Could not submit your deposit."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  const timer = `${String(Math.floor(remaining / 60)).padStart(2, "0")}:${String(remaining % 60).padStart(2, "0")}`;

  if (loading)
    return (
      <div className="grid h-dvh place-items-center text-sm text-[#a9a9b0]" style={{ background: INK }}>
        {t("Loading deposit options…")}
      </div>
    );

  // Manual mobile-money transfer: show the provider-branded send-money screen.
  if (step === 3 && !instant && !crypto && selectedMethod)
    return (
      <MethodPaymentScreen
        methodName={selectedMethod.name}
        accountName={selectedMethod.accountName ?? selectedMethod.name}
        number={selectedMethod.number}
        amount={amountNumber}
        timer={timer}
        instructions={selectedMethod.instructions}
        onBack={() => setStep(2)}
        onPaid={() => setStep(4)}
        onCopy={copy}
      />
    );

  return (
    <main
      className="fixed inset-0 z-30 mx-auto flex w-full max-w-md flex-col overflow-hidden px-5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-4 text-white"
      style={{ background: INK }}
    >
      {/* progress */}
      <div className="flex shrink-0 items-center gap-2">
        <span className="h-1.5 w-24 rounded-full" style={{ background: GOLD }} />
        {[1, 2, 3, 4].map((n) => (
          <span
            key={n}
            className="h-2 w-2 rounded-full transition-colors"
            style={{ background: step >= n ? GOLD : "#3a3a42" }}
          />
        ))}
        <span className="h-1.5 flex-1 rounded-full bg-[#2c2c33]" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto py-3">
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="amount"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            className="flex flex-col gap-4"
          >
            <h1 className="text-[24px] font-extrabold leading-[1.1] tracking-tight">
              {t("How much do you want to deposit?")}
            </h1>

            {upgradeId && (
              <div
                className="rounded-2xl border px-3 py-2 text-[12px] leading-snug"
                style={{ borderColor: GOLD, background: "rgba(246,200,90,0.08)", color: GOLD }}
              >
                {t(
                  "Plan upgrade — pay {amount} FCFA to complete it. Your investment moves to the new plan automatically once this deposit is approved.",
                  { amount: money(presetAmount ?? 0) },
                )}
              </div>
            )}

            {planId && (
              <div
                className="rounded-2xl border px-3 py-2 text-[12px] leading-snug"
                style={{
                  borderColor: "#00C389",
                  background: "rgba(0,195,137,0.08)",
                  color: "#00C389",
                }}
              >
                {t(
                  "Paying {amount} FCFA towards {plan}. Your plan activates automatically once this deposit is approved.",
                  {
                    amount: money(amountNumber),
                    plan: planName || t("your investment plan"),
                  },
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div
                className="flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3"
                style={{ borderColor: GOLD, background: "#141418" }}
              >
                {/* Plain text, not an input: tapping it can never open the device keyboard. */}
                <span
                  role="textbox"
                  aria-readonly="true"
                  aria-label={t("Amount in FCFA")}
                  className="min-w-0 flex-1 truncate text-[28px] font-extrabold tracking-tight"
                  style={{ color: amount ? GOLD : "rgba(246,200,90,0.4)" }}
                >
                  {amount ? typedMoney(amount) : "0"}
                </span>
                <span className="shrink-0 text-[24px] font-extrabold" style={{ color: GOLD }}>
                  FCFA
                </span>
              </div>
              <p className="text-center text-sm text-[#9a9aa2]">
                {t("Min {min} • Max {max}", { min: money(minAmount), max: money(maxAmount) })}
              </p>
              {amountError && <p className="text-center text-sm text-destructive">{amountError}</p>}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {QUICK_AMOUNTS.map((value) => {
                const active = amountNumber === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAmount(String(value))}
                    className="rounded-xl border-2 py-2.5 text-base font-bold transition"
                    style={{
                      borderColor: GOLD,
                      background: active ? GOLD : "transparent",
                      color: active ? "#141418" : GOLD,
                    }}
                  >
                    {shortMoney(value)}
                  </button>
                );
              })}
            </div>

            <NumericKeypad onKey={pressKey} onDelete={pressDelete} accent={GOLD} ink="#141418" />
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="method"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            className="flex flex-col gap-4"
          >
            <div
              className="flex items-center justify-between gap-2 rounded-2xl border px-3 py-2"
              style={{ borderColor: "#3c3c47" }}
            >
              <span className="text-[12px] text-[#9a9aa2]">{t("Amount")}</span>
              <span className="flex items-center gap-2">
                <span className="text-[17px] font-extrabold tabular-nums" style={{ color: GOLD }}>
                  {money(amount)} FCFA
                </span>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                  style={{ borderColor: GOLD, color: GOLD }}
                >
                  {t("Change")}
                </button>
              </span>
            </div>

            {planId && (
              <p
                className="rounded-xl border px-3 py-1.5 text-[11px] leading-snug"
                style={{
                  borderColor: "#00C389",
                  background: "rgba(0,195,137,0.08)",
                  color: "#00C389",
                }}
              >
                {t(
                  "Paying towards {plan}. Your plan activates automatically once this deposit is approved.",
                  { plan: planName || t("your investment plan") },
                )}
              </p>
            )}

            <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-tight">
              {t("Select payment method")}
            </h1>

            {instantEnabled && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setMethod(KORAPAY)}
                className="relative flex items-center gap-4 rounded-2xl border-2 p-4 text-left"
                style={{
                  borderColor: GOLD,
                  background: instant ? GOLD : "#141418",
                }}
              >
                <span
                  className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md text-[11px] font-black"
                  style={{ background: instant ? "#141418" : GOLD, color: instant ? GOLD : "#141418" }}
                >
                  PAY
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className="truncate text-lg font-bold"
                    style={{ color: instant ? "#141418" : "#ffffff" }}
                  >
                    {t("Pay instantly")}
                  </span>
                  <span
                    className="truncate text-sm"
                    style={{ color: instant ? "rgba(20,20,24,0.7)" : "#9a9aa2" }}
                  >
                    {t("MTN / Orange prompt • credited automatically")}
                  </span>
                </span>
                {instant && (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#141418]/15">
                    <Check className="size-4 text-[#141418]" />
                  </span>
                )}
              </motion.button>
            )}

            {cryptoEnabled && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setMethod(NOWPAYMENTS)}
                className="relative flex items-center gap-4 rounded-2xl border-2 p-4 text-left"
                style={{ borderColor: GOLD, background: crypto ? GOLD : "#141418" }}
              >
                <span
                  className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md text-[10px] font-black"
                  style={{ background: crypto ? "#141418" : GOLD, color: crypto ? GOLD : "#141418" }}
                >
                  CRYPTO
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className="truncate text-lg font-bold"
                    style={{ color: crypto ? "#141418" : "#ffffff" }}
                  >
                    {t("Pay with crypto")}
                  </span>
                  <span
                    className="truncate text-sm"
                    style={{ color: crypto ? "rgba(20,20,24,0.7)" : "#9a9aa2" }}
                  >
                    {t("BTC, ETH, USDT & more • credited automatically")}
                  </span>
                </span>
                {crypto && (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#141418]/15">
                    <Check className="size-4 text-[#141418]" />
                  </span>
                )}
              </motion.button>
            )}

            {activeMethods.length === 0 && !instantEnabled && !cryptoEnabled ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#3c3c47] p-8 text-center">
                <Clock3 className="size-8 text-[#9a9aa2]" />
                <p className="text-sm text-[#9a9aa2]">
                  {t("There are no active deposit methods right now.")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {activeMethods.map((item) => {
                  const active = method === item.id;
                  return (
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      key={item.id}
                      type="button"
                      onClick={() => setMethod(item.id)}
                      className="relative flex items-center gap-4 rounded-2xl p-4 text-left"
                      style={{ background: active ? GOLD : "#6d6d75" }}
                    >
                      <MethodLogo name={item.name} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-lg font-bold text-[#141418]">
                          {item.name}
                        </span>
                        <span className="truncate text-sm text-[#141418]/70">
                          {t("Mobile Money • Instant")}
                        </span>
                      </span>
                      {active && (
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#141418]/15">
                          <Check className="size-4 text-[#141418]" />
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {step === 3 && instant && (
          <motion.div
            key="instant"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            className="flex flex-col gap-4 text-center"
          >
            <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-tight">
              {chargeId ? t("Check your phone") : t("Pay instantly")}
            </h1>
            <p className="text-base font-semibold" style={{ color: GOLD }}>
              {money(amount)} FCFA
            </p>

            {chargeId ? (
              <div className="flex flex-col items-center gap-3">
                <Clock3 className="size-10 animate-pulse" style={{ color: GOLD }} />
                <p className="text-sm text-[#c8c8d0]">
                  {t(
                    "Enter your mobile money PIN on the prompt sent to {phone}. Your wallet is credited automatically once the payment goes through.",
                    { phone: payPhone },
                  )}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2 text-left">
                <label htmlFor="pay-phone" className="text-sm font-semibold" style={{ color: GOLD }}>
                  {t("Mobile money number")}
                </label>
                <Input
                  id="pay-phone"
                  value={payPhone}
                  inputMode="numeric"
                  placeholder="6XX XXX XXX"
                  onChange={(e) => setPayPhone(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  className="h-14 rounded-2xl border-2 bg-[#141418] text-center text-2xl font-extrabold text-white"
                  style={{ borderColor: GOLD }}
                />
                <p className="text-xs text-[#9a9aa2]">
                  {t("You will receive a payment prompt on this number. No screenshot needed.")}
                </p>
              </div>
            )}
          </motion.div>
        )}

        {step === 3 && crypto && (
          <motion.div
            key="crypto"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            className="flex flex-col items-center gap-4 text-center"
          >
            <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-tight">
              {t("Pay with crypto")}
            </h1>
            <p className="text-base font-semibold" style={{ color: GOLD }}>
              {money(amount)} FCFA
            </p>
            <p className="text-sm text-[#c8c8d0]">
              {t(
                "You will be redirected to the secure NOWPayments checkout to pay in BTC, ETH, USDT or any supported coin. Your wallet is credited automatically once the network confirms the payment.",
              )}
            </p>
          </motion.div>
        )}

        {step === 4 && !submitted && (
          <motion.div
            key="proof"
            initial={{ opacity: 0, x: 15 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -15 }}
            className="flex flex-col gap-3 text-center"
          >
            <label
              htmlFor="proof"
              className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4"
              style={{ borderColor: GOLD }}
            >
              <Upload className="size-9" style={{ color: GOLD }} />
              <span className="text-2xl font-bold" style={{ color: GOLD }}>
                {t("Tap to upload")}
              </span>
              <Input
                id="proof"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && file.size > 5 * 1024 * 1024)
                    toast.error(t("File must be smaller than 5MB."));
                  else setUploadedFile(file ?? null);
                }}
              />
            </label>
            <p className="text-base font-semibold">{t("Upload payment screenshot or receipt")}</p>
            {uploadedFile && (
              <div className="flex items-center gap-3 rounded-xl border border-[#3c3c47] p-3 text-left">
                <FileImage className="size-5" style={{ color: GOLD }} />
                <span className="min-w-0 flex-1 truncate text-sm">{uploadedFile.name}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setUploadedFile(null)}
                  aria-label={t("Remove proof")}
                >
                  <X />
                </Button>
              </div>
            )}
            <p className="text-sm text-[#9a9aa2]">
              {t("Depositing {amount} FCFA via {method}", {
                amount: money(amount),
                method: methodName(selectedMethod),
              })}
            </p>
          </motion.div>
        )}

        {submitted && (
          <motion.div
            key="submitted"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-7 text-center"
          >
            <div className="flex items-center gap-3">
              <span
                className="flex size-11 items-center justify-center rounded-full"
                style={{ background: GOLD }}
              >
                <Check className="size-6 text-[#141418]" />
              </span>
              <span className="text-2xl font-extrabold" style={{ color: GOLD }}>
                {t("Payment submitted!")}
              </span>
            </div>

            <div className="flex w-full items-center justify-between gap-1">
              {(
                [
                  [t("Uploaded"), true],
                  [t("Verifying"), true],
                  [t("Credited"), depositStatus === "approved"],
                ] as const
              ).map(([label, done], i) => (
                <div key={label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-sm font-semibold text-white/90">{label}</span>
                  <div className="flex w-full items-center">
                    {i > 0 && <span className="h-px flex-1" style={{ background: GOLD }} />}
                    <span
                      className="flex size-6 shrink-0 items-center justify-center rounded-full border-2"
                      style={{
                        borderColor: GOLD,
                        background: done ? GOLD : "transparent",
                      }}
                    >
                      {done ? (
                        <Check className="size-3.5 text-[#141418]" />
                      ) : (
                        <Clock3 className="size-3.5" style={{ color: GOLD }} />
                      )}
                    </span>
                    {i < 2 && <span className="h-px flex-1" style={{ background: GOLD }} />}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <p className="text-base font-semibold">{t("Estimated time: 5–15 minutes")}</p>
              <p className="mt-2 text-sm text-[#9a9aa2]">
                {t("We’ll notify you once credited")}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3">
              <Button
                onClick={() => navigate({ to: "/dashboard" })}
                className="h-12 w-full rounded-xl text-base font-bold"
                style={{ background: GOLD, color: "#141418" }}
              >
                {t("Back to dashboard")}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      </div>

      {!submitted && (
        <div
          className="shrink-0 rounded-2xl border-t border-[#26262d] pt-3"
          style={{ background: `${CARD}00` }}
        >
          <div className="mx-auto flex max-w-md gap-3">
            <Button
              variant="outline"
              onClick={() =>
                step > 1 ? setStep((step - 1) as 1 | 2 | 3) : navigate({ to: "/dashboard" })
              }
              className="h-12 shrink-0 rounded-xl border-[#3c3c47] bg-transparent px-5 text-base font-bold text-white hover:bg-white/5"
            >
              <ArrowLeft className="mr-1.5 size-4" />
              {t("Back")}
            </Button>
            <Button
              onClick={
                step === 3 && instant
                  ? payInstantly
                  : step === 3 && crypto
                    ? payWithCrypto
                    : step < 4
                      ? next
                      : submitProof
              }
              disabled={
                (step === 2 && activeMethods.length === 0 && !instantEnabled && !cryptoEnabled) ||
                (step === 3 && instant && charging) ||
                (step === 3 && crypto && cryptoBusy) ||
                (step === 4 && (!uploadedFile || submitting))
              }
              className="h-12 flex-1 rounded-xl text-base font-bold hover:opacity-90"
              style={{ background: GOLD, color: "#141418" }}
            >
              {step === 3 && instant
                ? chargeId
                  ? t("Waiting for your approval…")
                  : charging
                    ? t("Starting…")
                    : t("Pay now")
                : step === 3 && crypto
                  ? cryptoBusy
                    ? t("Redirecting…")
                    : t("Pay with crypto")
                  : step === 3
                    ? t("I have paid")
                    : step === 4
                      ? submitting
                        ? t("Submitting…")
                        : t("Submit proof")
                      : t("Continue")}
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
