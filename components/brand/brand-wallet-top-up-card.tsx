"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { LoaderCircle, Upload, Wallet } from "lucide-react";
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

// Lets brands create wallet top-ups, attach transfer evidence, and track admin verification.
export function BrandWalletTopUpCard({ campaignId, suggestedAmountSantim = 0 }: { campaignId?: string; suggestedAmountSantim?: number }) {
  const [enabled, setEnabled] = useState(false);
  const [balanceSantim, setBalanceSantim] = useState(0);
  const [instructions, setInstructions] = useState<BankTransferInstructions | null>(null);
  const [topUps, setTopUps] = useState<TopUp[]>([]);
  const [amountEtb, setAmountEtb] = useState(suggestedAmountSantim ? (suggestedAmountSantim / 100).toFixed(2) : "");
  const [activeTopUpId, setActiveTopUpId] = useState("");
  const [channel, setChannel] = useState("CBE");
  const [transactionId, setTransactionId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const query = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : "";
    const response = await fetch(`/api/brand/wallet/top-ups${query}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not load wallet top-ups.");
    setEnabled(Boolean(data.enabled));
    setBalanceSantim(data.balanceSantim ?? 0);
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
    const amountSantim = parseEtbToSantim(amountEtb);
    if (!amountSantim || amountSantim <= 0) return toast.error("Enter a valid amount in ETB with up to two decimal places.");
    setBusy(true);
    try {
      const response = await fetch("/api/brand/wallet/top-ups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amountSantim, ...(campaignId ? { campaignId } : {}) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not create top-up request.");
      setActiveTopUpId(data.topUp.id);
      toast.success("Top-up request created. Transfer the amount and submit its reference.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create top-up request.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadReceipt(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append("kind", "receipt");
      body.append("file", file);
      const response = await fetch("/api/brand/upload", { method: "POST", body });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error ?? "Could not upload receipt.");
      setReceiptUrl(data.url);
      toast.success("Receipt attached.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload receipt.");
    } finally {
      setBusy(false);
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
      toast.success("Transfer details sent for payment review.");
      setTransactionId("");
      setReceiptUrl("");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit transfer details.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;
  const activeTopUp = topUps.find((item) => item.id === activeTopUpId);

  return (
    <section className="space-y-5 rounded-2xl border border-surface-border bg-surface p-5">
      <header className="flex items-start justify-between gap-3">
        <section>
          <h2 className="flex items-center gap-2 text-lg font-bold"><Wallet className="size-5 text-brand" aria-hidden="true" />{campaignId ? "Bank transfer" : "Add Brand Credit"}</h2>
          {!campaignId ? <p className="mt-1 text-sm text-copy-secondary">Verified deposits become reusable wallet credit.</p> : null}
        </section>
        {!campaignId ? <p className="text-right text-sm"><small className="block text-copy-muted">Available</small><strong className="font-mono tabular-nums">{formatEtb(balanceSantim)}</strong></p> : null}
      </header>
      {instructions ? <section className="rounded-xl bg-subtle p-4 text-sm">
        <h3 className="font-semibold">{campaignId ? "Send payment to" : "Bank transfer details"}</h3>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          <p><dt className="inline text-copy-muted">Bank: </dt><dd className="inline font-medium">{instructions.bankName}</dd></p>
          <p><dt className="inline text-copy-muted">Account: </dt><dd className="inline font-mono font-medium">{instructions.accountNumber}</dd></p>
          <p><dt className="inline text-copy-muted">Name: </dt><dd className="inline font-medium">{instructions.accountName}</dd></p>
          <p><dt className="inline text-copy-muted">Branch: </dt><dd className="inline font-medium">{instructions.branch}</dd></p>
        </dl>
        {!campaignId ? <p className="mt-2 text-xs text-copy-muted">{instructions.instructions}</p> : null}
      </section> : null}
      {!activeTopUp ? <form onSubmit={createTopUp} className="flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1 space-y-1.5 text-sm font-semibold">{campaignId ? "Amount to transfer (ETB)" : "Amount to add (ETB)"}
          <Input inputMode="decimal" required min="1" step="0.01" value={amountEtb} onChange={(event) => setAmountEtb(event.target.value)} placeholder="e.g. 5000" />
        </label>
        <Button disabled={busy} className="rounded-xl">{busy ? <LoaderCircle className="size-4 animate-spin" /> : null}Create transfer request</Button>
      </form> : <section className="space-y-3 rounded-xl border border-brand/30 bg-brand-dim/20 p-4">
        <p className="text-sm">Transfer <strong className="font-mono">{formatEtb(activeTopUp.amountSantim)}</strong> using reference <strong className="font-mono">{activeTopUp.referenceCode}</strong>.</p>
        {activeTopUp.status === "NEEDS_CLARIFICATION" || activeTopUp.status === "REJECTED" ? <p className="text-sm text-state-error">{activeTopUp.adminNote || "Please update your transfer details."}</p> : null}
        {activeTopUp.status === "SUBMITTED" ? <p className="text-sm text-copy-secondary">Payment proof submitted · awaiting review.</p> : <form onSubmit={submitProof} className="grid gap-3 sm:grid-cols-2">
          {campaignId ? <p className="text-sm text-copy-secondary sm:col-span-2">After transferring, add the bank transaction ID.</p> : null}
          <label className="space-y-1.5 text-sm font-semibold">Paid with
            <select className="h-10 w-full rounded-xl border border-surface-border bg-base px-3" value={channel} onChange={(event) => setChannel(event.target.value)}>{TRANSFER_CHANNELS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
          </label>
          <label className="space-y-1.5 text-sm font-semibold">Bank transaction ID
            <Input required minLength={4} maxLength={80} value={transactionId} onChange={(event) => setTransactionId(event.target.value)} placeholder="Transaction or FT reference" />
          </label>
          <label className="flex items-center gap-2 text-sm text-copy-secondary sm:col-span-2"><Upload className="size-4" aria-hidden="true" />Optional receipt<input type="file" accept="image/*,application/pdf" disabled={busy} onChange={(event) => void uploadReceipt(event.target.files?.[0])} /></label>
          {receiptUrl ? <p className="text-xs text-copy-muted sm:col-span-2">Receipt attached</p> : null}
          <Button disabled={busy} className="rounded-xl sm:col-span-2">{busy ? <LoaderCircle className="size-4 animate-spin" /> : null}Send for payment review</Button>
        </form>}
      </section>}
      {!campaignId && topUps.length > 0 ? <section className="space-y-2">
        <h3 className="text-sm font-semibold">Recent top-ups</h3>
        <ul className="divide-y divide-surface-border">{topUps.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <p><strong className="font-mono">{formatEtb(item.amountSantim)}</strong> · {item.referenceCode}</p>
          <p className="text-copy-secondary">{item.status.replaceAll("_", " ")}</p>
          {item.id !== activeTopUpId && ["AWAITING_TRANSFER", "NEEDS_CLARIFICATION", "REJECTED"].includes(item.status) ? <Button type="button" variant="outline" size="sm" onClick={() => setActiveTopUpId(item.id)}>Continue</Button> : null}
        </li>)}</ul>
      </section> : null}
    </section>
  );
}
