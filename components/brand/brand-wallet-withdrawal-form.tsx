"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Landmark, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import { formatEtb } from "@/lib/utils";

// Requests a manual bank payout of available Brand Credit. The amount is reserved as soon as the request is created.
export function BrandWalletWithdrawalForm({
  availableSantim,
  bare = false,
}: {
  availableSantim: number;
  bare?: boolean;
}) {
  const router = useRouter();
  const amountRef = useRef<HTMLInputElement>(null);
  const [amountEtb, setAmountEtb] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const canWithdraw = availableSantim > 0;
  const parsedAmount = parseEtbToSantim(amountEtb);
  const amountIssue =
    amountEtb.trim().length === 0
      ? "Enter the amount you want to withdraw."
      : parsedAmount === null
        ? "Use numbers only, with up to two decimal places."
        : parsedAmount > availableSantim
          ? `That is more than your available ${formatEtb(availableSantim)}.`
          : null;
  const showAmountIssue = amountTouched && amountIssue !== null;

  function fillMax() {
    setAmountEtb((availableSantim / 100).toFixed(2));
    setAmountTouched(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (!parsedAmount || amountIssue) {
      setAmountTouched(true);
      amountRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/brand/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountSantim: parsedAmount,
          bankName,
          accountNumber,
          accountHolderName,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not request the bank withdrawal.");
      toast.success("Withdrawal requested. Track it under Bank payouts.");
      setAmountEtb("");
      setBankName("");
      setAccountNumber("");
      setAccountHolderName("");
      setAmountTouched(false);
      router.refresh();
    } catch (requestError) {
      toast.error(requestError instanceof Error ? requestError.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className={bare ? "flex flex-col gap-4" : "flex flex-col gap-5 rounded-2xl border border-surface-border bg-surface p-5 shadow-sm"}>
      <header className="space-y-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-subtle text-copy-secondary">
            <Landmark className="size-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-bold text-copy-primary">Withdraw to bank</h2>
        </div>
        <p className="text-sm leading-6 text-copy-secondary">
          Request a payout to your bank account. Our team reviews each request before sending it.
        </p>
      </header>

      {canWithdraw ? (
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor="withdraw-amount" className="text-sm font-semibold text-copy-primary">
                Amount (ETB)
              </label>
              <span className="flex items-center gap-2 text-xs text-copy-muted">
                Available {formatEtb(availableSantim)}
                <button
                  type="button"
                  onClick={fillMax}
                  className="rounded font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  Use full balance
                </button>
              </span>
            </div>
            <Input
              id="withdraw-amount"
              ref={amountRef}
              required
              inputMode="decimal"
              autoComplete="off"
              value={amountEtb}
              onChange={(event) => setAmountEtb(event.target.value)}
              onBlur={() => setAmountTouched(true)}
              aria-invalid={showAmountIssue}
              aria-describedby={showAmountIssue ? "withdraw-amount-error" : undefined}
              className="h-10 text-base"
              placeholder="0.00"
            />
            {showAmountIssue ? (
              <p id="withdraw-amount-error" className="text-xs font-medium text-error">
                {amountIssue}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-bank" className="text-sm font-semibold text-copy-primary">
              Bank name
            </label>
            <Input
              id="withdraw-bank"
              required
              minLength={2}
              maxLength={80}
              autoComplete="off"
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              className="h-10 text-base"
              placeholder="Commercial Bank of Ethiopia"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-account" className="text-sm font-semibold text-copy-primary">
              Account number
            </label>
            <Input
              id="withdraw-account"
              required
              minLength={4}
              maxLength={40}
              autoComplete="off"
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value)}
              className="h-10 text-base"
              placeholder="1000..."
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="withdraw-holder" className="text-sm font-semibold text-copy-primary">
              Account holder name
            </label>
            <Input
              id="withdraw-holder"
              required
              minLength={2}
              maxLength={100}
              autoComplete="off"
              value={accountHolderName}
              onChange={(event) => setAccountHolderName(event.target.value)}
              className="h-10 text-base"
              placeholder="Company or owner name"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Button type="submit" disabled={submitting} className="h-10 w-full rounded-xl">
              {submitting ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
              {submitting ? "Requesting..." : "Request withdrawal"}
            </Button>
            <p className="text-xs leading-5 text-copy-muted">
              No fee, so you receive the full amount. The amount leaves your balance as soon as you
              submit, and returns if the request is cancelled.
            </p>
          </div>
        </form>
      ) : (
        <p className="rounded-xl border border-dashed border-surface-border bg-base p-4 text-sm leading-6 text-copy-secondary">
          Withdrawals open as soon as your Brand Credit balance is above zero. Campaign leftovers and
          verified top-ups land here.
        </p>
      )}
    </section>
  );
}
