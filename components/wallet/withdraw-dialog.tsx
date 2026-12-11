"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  MIN_WITHDRAWAL_SANTIM,
  parseEtbToSantim,
  type CreatorWalletBalance,
} from "@/lib/ledger/balance-math";
import type { WalletWithdrawalItem } from "@/lib/ledger/wallet";
import { formatEtb, formatEtbInput } from "@/lib/utils";

interface WithdrawDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableSantim: number;
  telebirrPhone: string;
  onSuccess: (payload: {
    withdrawal: WalletWithdrawalItem;
    balances: CreatorWalletBalance;
  }) => void;
}

const QUICK_AMOUNTS_SANTIM = [20_000, 50_000, 100_000] as const;

export function WithdrawDialog({
  open,
  onOpenChange,
  availableSantim,
  telebirrPhone,
  onSuccess,
}: WithdrawDialogProps) {
  const [amountInput, setAmountInput] = useState(() =>
    formatEtbInput(Math.min(availableSantim, MIN_WITHDRAWAL_SANTIM)),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedSantim = parseEtbToSantim(amountInput);
  const validationError =
    parsedSantim === null
      ? "Enter a valid ETB amount (up to 2 decimal places)."
      : parsedSantim < MIN_WITHDRAWAL_SANTIM
        ? `Minimum withdrawal is ${formatEtb(MIN_WITHDRAWAL_SANTIM)}.`
        : parsedSantim > availableSantim
          ? `Amount exceeds your available balance (${formatEtb(availableSantim)}).`
          : null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (validationError || parsedSantim === null) {
      setError(validationError ?? "Enter a valid ETB amount.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/wallet/withdraw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountSantim: parsedSantim }),
      });

      const data = (await response.json()) as {
        withdrawal?: WalletWithdrawalItem;
        balances?: CreatorWalletBalance;
        error?: string;
      };

      if (!response.ok || !data.withdrawal || !data.balances) {
        throw new Error(data.error ?? "Could not submit withdrawal request.");
      }

      onSuccess({ withdrawal: data.withdrawal, balances: data.balances });
      toast.success(`Requested ${formatEtb(data.withdrawal.amountSantim)} to Telebirr.`);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit withdrawal request.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setError(null);
          setAmountInput(
            formatEtbInput(
              availableSantim >= MIN_WITHDRAWAL_SANTIM
                ? MIN_WITHDRAWAL_SANTIM
                : availableSantim,
            ),
          );
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="rounded-3xl border-surface-border bg-surface p-5 sm:max-w-md sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-copy-primary">
            Withdraw to Telebirr
          </DialogTitle>
          <DialogDescription className="text-sm text-copy-secondary">
            Available balance:{" "}
            <span className="font-mono font-semibold tabular-nums text-copy-primary">
              {formatEtb(availableSantim)}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5 text-sm">
            <span className="flex items-center gap-2 text-copy-secondary">
              <Smartphone className="h-4 w-4 text-brand" aria-hidden="true" />
              Destination
            </span>
            <span className="font-mono font-medium tabular-nums text-copy-primary">
              {telebirrPhone}
            </span>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="withdraw-amount-etb"
              className="text-sm font-semibold text-copy-primary"
            >
              Amount (ETB)
            </label>
            <Input
              id="withdraw-amount-etb"
              type="text"
              inputMode="decimal"
              value={amountInput}
              onChange={(event) => {
                setAmountInput(event.target.value);
                setError(null);
              }}
              placeholder="200"
              className="h-11 rounded-xl font-mono text-base tabular-nums"
              autoComplete="off"
            />
            <div className="flex flex-wrap gap-2">
              {QUICK_AMOUNTS_SANTIM.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={preset > availableSantim}
                  className="rounded-xl font-mono text-xs tabular-nums"
                  onClick={() => {
                    setAmountInput(formatEtbInput(preset));
                    setError(null);
                  }}
                >
                  {formatEtb(preset)}
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={availableSantim < MIN_WITHDRAWAL_SANTIM}
                className="rounded-xl text-xs"
                onClick={() => {
                  setAmountInput(formatEtbInput(availableSantim));
                  setError(null);
                }}
              >
                Max
              </Button>
            </div>
          </div>

          {(error || (amountInput.trim().length > 0 && validationError)) && (
            <p className="rounded-xl bg-error/10 px-3 py-2 text-xs font-medium text-error">
              {error ?? validationError}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-xl"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="min-h-11 rounded-xl"
              disabled={submitting || validationError !== null}
            >
              {submitting ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Requesting...
                </>
              ) : (
                "Request withdrawal"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
