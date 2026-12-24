"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { parseEtbToSantim } from "@/lib/ledger/balance-math";
import {
  MIN_WITHDRAWAL_SANTIM,
  PAYOUT_PROVIDER_LABELS,
} from "@/lib/ledger/payout-validation";
import type { WalletPayoutMethodItem } from "@/lib/ledger/wallet";
import { formatEtb } from "@/lib/utils";

interface WithdrawDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableSantim: number;
  methods: WalletPayoutMethodItem[];
  onSuccess: () => void | Promise<void>;
}

export function WithdrawDialog({
  open,
  onOpenChange,
  availableSantim,
  methods,
  onSuccess,
}: WithdrawDialogProps) {
  const defaultMethodId = methods.find((m) => m.isDefault)?.id ?? methods[0]?.id ?? "";
  const [selectedMethodId, setSelectedMethodId] = useState(defaultMethodId);
  const [amountInput, setAmountInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveMethodId = methods.some((m) => m.id === selectedMethodId)
    ? selectedMethodId
    : defaultMethodId;

  const parsedSantim = parseEtbToSantim(amountInput);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!effectiveMethodId) {
      setError("Select a payout method.");
      return;
    }
    if (!parsedSantim || parsedSantim < MIN_WITHDRAWAL_SANTIM) {
      setError("Minimum withdrawal is 200 ETB.");
      return;
    }
    if (parsedSantim > availableSantim) {
      setError("Amount exceeds your available balance.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payoutMethodId: effectiveMethodId,
          amountSantim: parsedSantim,
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Withdrawal request failed.");
        return;
      }
      setAmountInput("");
      onOpenChange(false);
      await onSuccess();
    } catch {
      setError("Network error while submitting withdrawal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Withdraw Earnings</DialogTitle>
          <DialogDescription>
            Send earnings to your saved Telebirr, M-PESA, or bank account. Minimum 200 ETB · 0% creator fee.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl border border-border-subtle bg-elevated px-4 py-3">
            <p className="text-xs text-copy-muted">Available to withdraw</p>
            <p className="font-mono text-xl font-bold tabular-nums text-copy-primary">
              {formatEtb(availableSantim)}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="withdraw-method" className="text-sm font-medium text-copy-primary">Payout method</label>
            <select
              id="withdraw-method"
              value={effectiveMethodId}
              onChange={(event) => setSelectedMethodId(event.target.value)}
              className="flex h-10 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-copy-primary outline-none focus:border-brand"
            >
              {methods.map((method) => (
                <option key={method.id} value={method.id}>
                  {method.label ?? PAYOUT_PROVIDER_LABELS[method.provider]} · {method.maskedAccountNumber}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="withdraw-amount" className="text-sm font-medium text-copy-primary">Amount (ETB)</label>
              <button
                type="button"
                className="text-xs font-semibold text-brand hover:underline"
                onClick={() => {
                  const whole = Math.floor(availableSantim / 100);
                  const frac = String(availableSantim % 100).padStart(2, "0");
                  setAmountInput(frac === "00" ? String(whole) : `${whole}.${frac}`);
                }}
              >
                Use max
              </button>
            </div>
            <Input
              id="withdraw-amount"
              inputMode="decimal"
              value={amountInput}
              onChange={(event) => setAmountInput(event.target.value)}
              placeholder="200"
              required
            />
          </div>

          {error && (
            <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              className="min-h-10 rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting} className="min-h-10 rounded-xl">
              {submitting ? "Processing…" : "Request withdrawal"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

