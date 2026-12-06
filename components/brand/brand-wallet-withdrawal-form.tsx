"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark } from "lucide-react";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import { formatEtb } from "@/lib/utils";

export function BrandWalletWithdrawalForm({ availableSantim }: { availableSantim: number }) {
  const router = useRouter();
  const [amountEtb, setAmountEtb] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountSantim = parseEtbToSantim(amountEtb);
    if (amountSantim === null) {
      setError("Enter a positive amount with no more than two decimal places.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/brand/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountSantim, bankName, accountNumber, accountHolderName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not request the bank withdrawal.");
      setSubmitted(true);
      setAmountEtb("");
      setBankName("");
      setAccountNumber("");
      setAccountHolderName("");
      router.refresh();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 border-b border-surface-border pb-6">
      <div>
        <h2 className="text-lg font-bold">Withdraw Brand Credit</h2>
        <p className="mt-1 text-sm text-copy-secondary">
          Request a manual bank transfer from your available balance of {formatEtb(availableSantim)} ETB.
        </p>
      </div>
      {submitted && (
        <p role="status" className="rounded-lg border border-state-success/30 bg-state-success/10 px-3 py-2 text-sm text-state-success">
          Request submitted. It will appear below while the bank transfer is processed.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-state-error">{error}</p>}
      {availableSantim <= 0 ? (
        <p className="text-sm text-copy-muted">There is no available credit to withdraw.</p>
      ) : (
        <form onSubmit={submit} className="grid gap-3 rounded-xl border border-surface-border bg-surface p-4 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-copy-secondary">
            Amount (ETB)
            <input required inputMode="decimal" value={amountEtb} onChange={(event) => setAmountEtb(event.target.value)} placeholder="0.00" className="h-10 rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-copy-secondary">
            Bank name
            <input required minLength={2} maxLength={80} value={bankName} onChange={(event) => setBankName(event.target.value)} placeholder="Commercial Bank of Ethiopia" className="h-10 rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-copy-secondary">
            Account number
            <input required minLength={4} maxLength={40} value={accountNumber} onChange={(event) => setAccountNumber(event.target.value)} className="h-10 rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary" />
          </label>
          <label className="grid gap-1 text-xs font-medium text-copy-secondary">
            Account holder name
            <input required minLength={2} maxLength={100} value={accountHolderName} onChange={(event) => setAccountHolderName(event.target.value)} className="h-10 rounded-lg border border-surface-border bg-base px-3 text-sm text-copy-primary" />
          </label>
          <button type="submit" disabled={submitting} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-on-brand disabled:opacity-50 sm:col-span-2 sm:justify-self-start">
            <Landmark className="size-4" aria-hidden="true" />
            {submitting ? "Submitting…" : "Request bank withdrawal"}
          </button>
        </form>
      )}
    </section>
  );
}