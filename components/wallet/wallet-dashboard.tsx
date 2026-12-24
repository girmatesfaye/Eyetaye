"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, RotateCcw, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreatorWorkspacePageHeader } from "@/components/layout/creator-workspace-page-header";
import { MIN_WITHDRAWAL_SANTIM, PAYOUT_PROVIDER_LABELS } from "@/lib/ledger/payout-validation";
import type {
  CreatorWalletSnapshot,
  WalletLedgerItem,
  WalletWithdrawalItem,
} from "@/lib/ledger/wallet";
import { formatEtb } from "@/lib/utils";
import { PayoutMethodsCard } from "./payout-methods-card";
import { WithdrawDialog } from "./withdraw-dialog";

interface WalletDashboardProps {
  initialSnapshot: CreatorWalletSnapshot | null;
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function ledgerTitle(entry: WalletLedgerItem): string {
  if (entry.entryType === "PAYOUT_DEBIT") return "Withdrawal debit";
  if (entry.entryType === "PAYOUT_REVERSAL") return "Withdrawal reversal";
  return entry.campaign ? `Campaign payout · ${entry.campaign.title}` : "Campaign payout";
}

function statusPillClasses(status: WalletWithdrawalItem["status"]): string {
  if (status === "PAID") return "bg-success/15 text-success";
  if (status === "FAILED") return "bg-danger/15 text-danger";
  return "bg-brand/15 text-brand";
}

function statusLabel(status: WalletWithdrawalItem["status"]): string {
  if (status === "PAID") return "Paid";
  if (status === "FAILED") return "Failed (Reversed)";
  if (status === "PROCESSING") return "Processing";
  return "Pending";
}

export function WalletDashboard({ initialSnapshot }: WalletDashboardProps) {
  const [snapshot, setSnapshot] = useState<CreatorWalletSnapshot | null>(initialSnapshot);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  async function refreshSnapshot() {
    const response = await fetch("/api/wallet", { cache: "no-store" });
    if (!response.ok) return;
    const next = (await response.json()) as CreatorWalletSnapshot;
    setSnapshot(next);
  }

  if (!snapshot) {
    return (
      <section className="space-y-6">
        <CreatorWorkspacePageHeader title="Wallet" />
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-center">
          <WalletCards className="mx-auto h-8 w-8 text-copy-muted" aria-hidden="true" />
          <p className="text-sm text-copy-secondary">
            Sign in to your creator account to view your earnings and settlement history.
          </p>
          <Button asChild className="min-h-11 rounded-xl">
            <Link href="/sign-in?next=/wallet">Sign in</Link>
          </Button>
        </section>
      </section>
    );
  }

  const {
    balances,
    estimatedPendingSantim,
    activeApprovedClipsCount,
    payoutGatewayConfigured,
    payoutMethods,
    withdrawals,
    ledgerEntries,
  } = snapshot;

  const canWithdraw =
    payoutGatewayConfigured &&
    payoutMethods.length > 0 &&
    balances.availableSantim >= MIN_WITHDRAWAL_SANTIM &&
    !snapshot.profile.isBanned;

  let withdrawHint: string | null = null;
  if (!payoutGatewayConfigured) {
    withdrawHint = "Automated payout provider credentials are not configured yet.";
  } else if (payoutMethods.length === 0) {
    withdrawHint = "Add a payout method below to enable withdrawals.";
  } else if (balances.availableSantim < MIN_WITHDRAWAL_SANTIM) {
    withdrawHint = "Minimum withdrawal is 200 ETB.";
  }

  return (
    <div className="space-y-6">
      <CreatorWorkspacePageHeader
        title="Wallet"
        action={
          <Button
            type="button"
            disabled={!canWithdraw}
            onClick={() => setWithdrawOpen(true)}
            className="min-h-10 rounded-xl"
          >
            Withdraw
          </Button>
        }
      />

      {withdrawHint && (
        <p className="rounded-xl border border-border-subtle bg-elevated px-4 py-2.5 text-xs text-copy-secondary">
          {withdrawHint}
        </p>
      )}

      {/* Balance Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <p className="text-sm font-medium text-copy-secondary">Available Balance</p>
          <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary sm:text-3xl">
            {formatEtb(balances.availableSantim)}
          </p>
          <p className="text-xs text-copy-muted">Ready to withdraw (0% fee)</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-copy-secondary">Estimated Pending</p>
            <Link href="/clips" className="text-xs font-semibold text-brand hover:underline">
              Clips
            </Link>
          </div>
          <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-brand sm:text-3xl">
            {formatEtb(estimatedPendingSantim)}
          </p>
          <p className="text-xs text-copy-muted">
            {activeApprovedClipsCount === 0
              ? "No active approved clips"
              : `${activeApprovedClipsCount} active ${activeApprovedClipsCount === 1 ? "clip" : "clips"}`}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <p className="text-sm font-medium text-copy-secondary">Pending Withdrawals</p>
          <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-copy-primary sm:text-3xl">
            {formatEtb(balances.pendingWithdrawalSantim)}
          </p>
          <p className="text-xs text-copy-muted">In progress with provider</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <p className="text-sm font-medium text-copy-secondary">Total Paid</p>
          <p className="font-mono text-2xl font-bold tracking-tight tabular-nums text-success sm:text-3xl">
            {formatEtb(balances.totalPaidSantim)}
          </p>
          <p className="text-xs text-copy-muted">Completed withdrawals</p>
        </div>
      </section>

      <PayoutMethodsCard methods={payoutMethods} onChanged={refreshSnapshot} />

      {/* Withdrawal History */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
        <h2 className="text-base font-bold text-copy-primary">Withdrawals</h2>
        {withdrawals.length === 0 ? (
          <EmptyHistoryState message="No withdrawal requests yet." />
        ) : (
          <div className="space-y-3">
            {withdrawals.map((w) => (
              <div
                key={w.id}
                className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-copy-primary">
                    <span>
                      {PAYOUT_PROVIDER_LABELS[w.provider]} ·{" "}
                      <span className="font-mono tabular-nums">{w.maskedAccountNumber}</span>
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusPillClasses(w.status)}`}>
                      {statusLabel(w.status)}
                    </span>
                  </p>
                  <p className="text-xs text-copy-muted">
                    {formatDateTime(w.createdAt)}
                    {w.providerRef ? ` · Ref: ${w.providerRef}` : ""}
                  </p>
                  {w.failureReason && (
                    <p className="text-xs text-danger">{w.failureReason}</p>
                  )}
                </div>

                <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-copy-primary">
                  {formatEtb(w.amountSantim)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Settlement & Ledger History */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
        <h2 className="text-base font-bold text-copy-primary">Earnings &amp; Settlement History</h2>

        {ledgerEntries.length === 0 ? (
          <EmptyHistoryState message="No settled campaign earnings yet. Approved clips are credited when a campaign closes." />
        ) : (
          <div className="space-y-3">
            {ledgerEntries.map((entry) => {
              const isDebit = entry.entryType === "PAYOUT_DEBIT";
              const isReversal = entry.entryType === "PAYOUT_REVERSAL";
              const Icon = isDebit ? ArrowUpRight : isReversal ? RotateCcw : ArrowDownLeft;
              const badgeClass = isDebit
                ? "bg-danger/15 text-danger"
                : isReversal
                  ? "bg-brand/15 text-brand"
                  : "bg-success/15 text-success";
              const amountClass = isDebit ? "text-danger" : "text-success";
              const prefix = entry.amountSantim >= 0 ? "+" : "";

              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${badgeClass}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-copy-primary">
                        {ledgerTitle(entry)}
                      </p>
                      <p className="text-xs text-copy-muted">
                        {formatDateTime(entry.createdAt)}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </p>
                    </div>
                  </div>

                  <span className={`shrink-0 font-mono text-sm font-bold tabular-nums ${amountClass}`}>
                    {prefix}
                    {formatEtb(entry.amountSantim)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <WithdrawDialog
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        availableSantim={balances.availableSantim}
        methods={payoutMethods}
        onSuccess={refreshSnapshot}
      />
    </div>
  );
}

function EmptyHistoryState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-border-subtle bg-elevated px-4 py-8 text-center">
      <WalletCards className="mx-auto mb-2 h-8 w-8 text-copy-muted" aria-hidden="true" />
      <p className="text-sm text-copy-secondary">{message}</p>
    </div>
  );
}
