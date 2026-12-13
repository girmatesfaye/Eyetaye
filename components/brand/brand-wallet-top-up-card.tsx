"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDownToLine, Check, CheckCircle2, Clock, Copy, LoaderCircle, Paperclip } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TRANSFER_CHANNELS } from "@/lib/brand/transfer-proof";
import type { BankTransferInstructions } from "@/lib/brand/bank-instructions";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import { formatEtb } from "@/lib/utils";

type TopUp = {
  id: string;
  amountSantim: number;
  referenceCode: string;
  bankTransactionId: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
};

const TOP_UP_STATUS: Record<string, { label: string; className: string }> = {
  AWAITING_TRANSFER: { label: "Awaiting transfer", className: "border-surface-border bg-subtle text-copy-secondary" },
  SUBMITTED: { label: "In review", className: "border-warning/40 bg-warning/10 text-warning" },
  NEEDS_CLARIFICATION: { label: "Needs details", className: "border-error/40 bg-error/10 text-error" },
  VERIFIED: { label: "Verified", className: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  REJECTED: { label: "Rejected", className: "border-error/40 bg-error/10 text-error" },
};

function TopUpStatusBadge({ status }: { status: string }) {
  const meta = TOP_UP_STATUS[status] ?? { label: status.replaceAll("_", " "), className: "border-surface-border text-copy-secondary" };
  return (
    <Badge variant="outline" className={meta.className}>
      {meta.label}
    </Badge>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy. Select the number and copy it manually.");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      className="grid size-7 shrink-0 place-items-center rounded-md text-copy-muted transition-colors hover:bg-subtle hover:text-copy-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {copied ? (
        <Check className="size-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
    </button>
  );
}

// Lets brands create wallet top-ups, attach transfer evidence, and track admin verification.
export function BrandWalletTopUpCard({
  campaignId,
  suggestedAmountSantim = 0,
  initialEnabled,
  initialInstructions = null,
  showWhenDisabled = false,
  sideContent,
}: {
  campaignId?: string;
  suggestedAmountSantim?: number;
  initialEnabled?: boolean;
  initialInstructions?: BankTransferInstructions | null;
  showWhenDisabled?: boolean;
  sideContent?: ReactNode;
}) {
  const [enabled, setEnabled] = useState(initialEnabled ?? false);
  const [instructions, setInstructions] = useState<BankTransferInstructions | null>(initialInstructions);
  const [topUps, setTopUps] = useState<TopUp[]>([]);
  const [amountEtb, setAmountEtb] = useState(suggestedAmountSantim ? (suggestedAmountSantim / 100).toFixed(2) : "");
  const [activeTopUpId, setActiveTopUpId] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [channel, setChannel] = useState("CBE");
  const [transactionId, setTransactionId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const parsedAmountSantim = parseEtbToSantim(amountEtb);
  const amountIssue =
    amountEtb.trim().length === 0
      ? "Enter the amount you want to add."
      : parsedAmountSantim === null || parsedAmountSantim <= 0
        ? "Use a positive amount with up to two decimal places."
        : null;

  const refresh = useCallback(async () => {
    const query = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : "";
    const response = await fetch(`/api/brand/wallet/top-ups${query}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load wallet top-ups.");
    setEnabled(Boolean(data.enabled));
    setInstructions(data.bankInstructions ?? null);
    setTopUps(data.topUps ?? []);
    if (campaignId && !data.topUps?.some((item: TopUp) => ["AWAITING_TRANSFER", "SUBMITTED", "NEEDS_CLARIFICATION"].includes(item.status))) {
      const suggestedSantim = suggestedAmountSantim > (data.balanceSantim ?? 0)
        ? suggestedAmountSantim - (data.balanceSantim ?? 0)
        : suggestedAmountSantim;
      setAmountEtb(suggestedSantim > 0 ? (suggestedSantim / 100).toFixed(2) : "");
    }
    setActiveTopUpId((current: string) => {
      const existing = data.topUps?.find((item: TopUp) => item.id === current);
      const editable = data.topUps?.find((item: TopUp) => ["AWAITING_TRANSFER", "NEEDS_CLARIFICATION", "REJECTED"].includes(item.status));
      const awaitingReview = data.topUps?.find((item: TopUp) => item.status === "SUBMITTED");
      return existing && ["AWAITING_TRANSFER", "NEEDS_CLARIFICATION", "REJECTED", "SUBMITTED"].includes(existing.status)
        ? existing.id
        : editable?.id || awaitingReview?.id || "";
    });
  }, [campaignId, suggestedAmountSantim]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh().catch((error) => toast.error(error instanceof Error ? error.message : "Could not load wallet top-ups."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function createTopUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amountIssue || !parsedAmountSantim) {
      setAmountTouched(true);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/brand/wallet/top-ups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amountSantim: parsedAmountSantim, ...(campaignId ? { campaignId } : {}) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create top-up request.");
      setActiveTopUpId(data.topUp.id);
      toast.success("Transfer request created. Send the transfer, then add its reference here.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create top-up request.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadReceipt(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.append("kind", "receipt");
      body.append("file", file);
      const response = await fetch("/api/brand/upload", { method: "POST", body });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not upload receipt.");
      setReceiptUrl(data.url);
      setReceiptName(file.name);
      toast.success("Receipt attached.");
    } catch (error) {
      setReceiptName("");
      toast.error(error instanceof Error ? error.message : "Could not upload receipt.");
    } finally {
      setUploading(false);
    }
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeTopUpId) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/brand/wallet/top-ups/${encodeURIComponent(activeTopUpId)}/proof`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel, bankTransactionId: transactionId, receiptUrl: receiptUrl || null }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not submit transfer details.");
      toast.success("Transfer details sent. We review them before the credit is added.");
      setTransactionId("");
      setReceiptUrl("");
      setReceiptName("");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit transfer details.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) {
    if (!showWhenDisabled) return null;
    return (
      <>
        <section id={campaignId ? undefined : "add-credit"} className="order-1 rounded-2xl border border-surface-border bg-surface p-5 shadow-sm lg:col-start-1 lg:row-start-1">
          <header className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-dim text-brand">
              <ArrowDownToLine className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-copy-primary">Add Brand Credit</h2>
          </header>
          <p className="mt-1 text-sm leading-6 text-copy-secondary">
            Bank top-ups are turned off right now. You can still fund a campaign directly by bank transfer
            when you create or open it.
          </p>
        </section>
        {sideContent ? (
          <aside className="order-2 flex flex-col rounded-2xl border border-surface-border bg-surface p-5 shadow-sm lg:col-start-2 lg:row-start-1">
            {sideContent}
          </aside>
        ) : null}
      </>
    );
  }

  const activeTopUp = topUps.find((item) => item.id === activeTopUpId);
  const needsDetails = activeTopUp?.status === "NEEDS_CLARIFICATION" || activeTopUp?.status === "REJECTED";

  return (
    <>
    <section
      id={campaignId ? undefined : "add-credit"}
      className="order-1 flex flex-col gap-4 rounded-2xl border border-surface-border bg-surface p-5 shadow-sm lg:col-start-1 lg:row-start-1"
    >
      <header className="space-y-1">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-dim text-brand">
            <ArrowDownToLine className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold text-copy-primary">
            {campaignId ? "Pay by bank transfer" : "Add Brand Credit"}
          </h2>
        </div>
        <p className="text-sm leading-6 text-copy-secondary">
          {campaignId
            ? "Choose an amount, then transfer it to our account and send us the bank reference."
            : "Choose an amount to get a transfer reference, send the money to our bank account, then add the reference here. We add the credit once the payment is verified."}
        </p>
      </header>

      {!activeTopUp ? (
        <form onSubmit={createTopUp} className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1 space-y-1.5">
            <label htmlFor="top-up-amount" className="text-sm font-semibold text-copy-primary">
              {campaignId ? "Amount to transfer (ETB)" : "Amount to add (ETB)"}
            </label>
            <Input
              id="top-up-amount"
              inputMode="decimal"
              required
              autoComplete="off"
              min="1"
              step="0.01"
              value={amountEtb}
              onChange={(event) => {
                setAmountEtb(event.target.value);
                if (!amountTouched) setAmountTouched(true);
              }}
              onBlur={() => setAmountTouched(true)}
              aria-invalid={amountTouched && amountIssue !== null}
              aria-describedby={amountTouched && amountIssue ? "top-up-amount-error" : undefined}
              placeholder="e.g. 5000"
              className="h-10 text-base"
            />
            {amountTouched && amountIssue ? (
              <p id="top-up-amount-error" className="text-xs font-medium text-error">
                {amountIssue}
              </p>
            ) : null}
          </div>
          <Button disabled={busy} className="h-10 rounded-xl px-4">
            {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            Create transfer request
          </Button>
        </form>
      ) : (
        <div className="space-y-4 rounded-xl border border-brand/30 bg-brand-dim p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-copy-secondary">Step 1: send this amount</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums text-copy-primary">
                {formatEtb(activeTopUp.amountSantim)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-copy-secondary">Transfer reference</p>
              <p className="mt-0.5 flex items-center gap-1.5">
                <span className="font-mono text-lg font-bold tracking-wide text-copy-primary">
                  {activeTopUp.referenceCode}
                </span>
                <CopyButton value={activeTopUp.referenceCode} label="transfer reference" />
              </p>
            </div>
          </div>

          <p className="text-xs leading-5 text-copy-secondary">
            Include this reference in the transfer narration or remark so we can match your payment.
          </p>

          {instructions ? (
            <div className="rounded-lg border border-border-subtle bg-surface p-3">
              <h3 className="text-xs font-semibold text-copy-secondary">Transfer to</h3>
              <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-copy-muted">Bank</dt>
                  <dd className="mt-0.5 text-sm font-medium text-copy-primary">{instructions.bankName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-copy-muted">Account number</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-copy-primary">
                    <span className="font-mono tabular-nums">{instructions.accountNumber}</span>
                    <CopyButton value={instructions.accountNumber} label="account number" />
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-copy-muted">Account name</dt>
                  <dd className="mt-0.5 text-sm font-medium text-copy-primary">{instructions.accountName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-copy-muted">Branch</dt>
                  <dd className="mt-0.5 text-sm font-medium text-copy-primary">{instructions.branch}</dd>
                </div>
              </dl>
            </div>
          ) : null}

          {activeTopUp.status === "SUBMITTED" ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-border-subtle bg-surface p-3 text-sm leading-6 text-copy-secondary">
              <Clock className="mt-0.5 size-4 shrink-0 text-copy-muted" aria-hidden="true" />
              <p>Transfer details sent. We check payments before adding them to your balance.</p>
            </div>
          ) : (
            <form onSubmit={submitProof} className="space-y-4 border-t border-brand/15 pt-4">
              <h3 className="text-sm font-semibold text-copy-primary">Step 2: send us the transfer details</h3>

              {needsDetails ? (
                <p className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm leading-6 text-error">
                  {activeTopUp.adminNote || "We could not match this transfer. Update the details below."}
                </p>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="top-up-channel" className="text-sm font-semibold text-copy-primary">
                    Paid with
                  </label>
                  <select
                    id="top-up-channel"
                    value={channel}
                    onChange={(event) => setChannel(event.target.value)}
                    className="h-10 w-full rounded-lg border border-surface-border bg-elevated px-2.5 text-base text-copy-primary outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
                  >
                    {TRANSFER_CHANNELS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="top-up-transaction" className="text-sm font-semibold text-copy-primary">
                    Bank transaction ID
                  </label>
                  <Input
                    id="top-up-transaction"
                    required
                    minLength={4}
                    maxLength={80}
                    autoComplete="off"
                    value={transactionId}
                    onChange={(event) => setTransactionId(event.target.value)}
                    placeholder="Transaction or FT reference"
                    className="h-10 text-base"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <span className="text-sm font-semibold text-copy-primary">Receipt (optional)</span>
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-surface-border bg-elevated px-3 py-2 text-sm font-medium text-copy-secondary transition-colors hover:border-brand hover:text-brand focus-within:ring-3 focus-within:ring-ring/50">
                    <Paperclip className="size-4" aria-hidden="true" />
                    <span className="max-w-56 truncate">
                      {uploading ? "Uploading..." : receiptName || "Attach a photo or PDF"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      disabled={uploading || busy}
                      onChange={(event) => void uploadReceipt(event.target.files?.[0])}
                      className="sr-only"
                    />
                  </label>
                  {receiptUrl ? (
                    <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      Receipt attached
                    </p>
                  ) : null}
                </div>
              </div>

              <Button type="submit" disabled={busy || uploading} className="h-10 w-full rounded-xl">
                {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
                Send for review
              </Button>
            </form>
          )}
        </div>
      )}

    </section>

      {!campaignId && (sideContent || topUps.length > 0) ? (
        <aside className="order-2 flex flex-col rounded-2xl border border-surface-border bg-surface p-5 shadow-sm lg:col-start-2 lg:row-start-1">
          {sideContent}
          {topUps.length > 0 ? (
            <section className={sideContent ? "mt-4 border-t border-surface-border pt-4" : ""}>
              <h2 className="text-sm font-bold text-copy-primary">Recent top-up requests</h2>
              <ul className="mt-2 divide-y divide-border-subtle">
            {topUps.map((item) => {
              const canContinue = ["AWAITING_TRANSFER", "NEEDS_CLARIFICATION", "REJECTED"].includes(item.status);
              const isSelected = item.id === activeTopUpId;
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold tabular-nums text-copy-primary">
                      {formatEtb(item.amountSantim)}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-copy-muted">
                      <span>{new Date(item.createdAt).toLocaleDateString("en-ET", { dateStyle: "medium" })}</span>
                      <span className="font-mono">{item.referenceCode}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <TopUpStatusBadge status={item.status} />
                    {canContinue && !isSelected ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-lg"
                        onClick={() => setActiveTopUpId(item.id)}
                      >
                        Continue
                      </Button>
                    ) : null}
                  </div>
                </li>
              );
            })}
              </ul>
            </section>
          ) : null}
        </aside>
      ) : null}
    </>
  );
}
