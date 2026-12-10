"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Landmark, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import { formatEtb } from "@/lib/utils";

export function BrandWalletWithdrawalForm({ availableSantim }: { availableSantim: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amountEtb, setAmountEtb] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolderName, setAccountHolderName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canWithdraw = availableSantim > 0;

  function fillMax() {
    setAmountEtb((availableSantim / 100).toFixed(2));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const amountSantim = parseEtbToSantim(amountEtb);
    if (amountSantim === null) {
      toast.error("Enter a positive amount with no more than two decimal places.");
      return;
    }
    if (amountSantim > availableSantim) {
      toast.error(`Amount exceeds your available balance of ${formatEtb(availableSantim)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/brand/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountSantim, bankName, accountNumber, accountHolderName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not request the bank withdrawal.");
      toast.success("Bank withdrawal requested. Track its status under Bank refunds.");
      setAmountEtb("");
      setBankName("");
      setAccountNumber("");
      setAccountHolderName("");
      setOpen(false);
      router.refresh();
    } catch (requestError) {
      toast.error(requestError instanceof Error ? requestError.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-surface-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-subtle text-copy-primary">
            <Landmark className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-copy-primary">Withdraw to bank account</h2>
            <p className="text-xs text-copy-muted">
              {canWithdraw
                ? `Transfer up to ${formatEtb(availableSantim)} via manual bank payout.`
                : "Available once you have a positive Brand Credit balance."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant={open ? "ghost" : "outline"}
          size="sm"
          disabled={!canWithdraw}
          onClick={() => setOpen((prev) => !prev)}
          className="rounded-xl"
        >
          {open ? (
            <>
              Hide form
              <ChevronUp className="size-4" aria-hidden="true" />
            </>
          ) : (
            <>
              Request withdrawal
              <ChevronDown className="size-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      {open && canWithdraw && (
        <form onSubmit={submit} className="mt-4 grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="withdraw-amount" className="text-xs font-medium text-copy-secondary">
                Amount (ETB)
              </label>
              <button
                type="button"
                onClick={fillMax}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Use max ({formatEtb(availableSantim)})
              </button>
            </div>
            <Input
              id="withdraw-amount"
              required
              inputMode="decimal"
              value={amountEtb}
              onChange={(event) => setAmountEtb(event.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-bank" className="text-xs font-medium text-copy-secondary">
              Bank name
            </label>
            <Input
              id="withdraw-bank"
              required
              minLength={2}
              maxLength={80}
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              placeholder="Commercial Bank of Ethiopia"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-account" className="text-xs font-medium text-copy-secondary">
              Account number
            </label>
            <Input
              id="withdraw-account"
              required
              minLength={4}
              maxLength={40}
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value)}
              placeholder="1000..."
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-holder" className="text-xs font-medium text-copy-secondary">
              Account holder name
            </label>
            <Input
              id="withdraw-holder"
              required
              minLength={2}
              maxLength={100}
              value={accountHolderName}
              onChange={(event) => setAccountHolderName(event.target.value)}
              placeholder="Company or owner name"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end pt-1">
            <Button type="submit" disabled={submitting} className="rounded-xl">
              {submitting ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Landmark className="size-4" aria-hidden="true" />
              )}
              {submitting ? "Submitting..." : "Submit withdrawal request"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
