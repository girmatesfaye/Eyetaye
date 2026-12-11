"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Share2,
  Smartphone,
  WalletCards,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PayoutCardDialog } from "@/components/wallet/payout-card-dialog";
import { WithdrawDialog } from "@/components/wallet/withdraw-dialog";
import { CreatorWorkspacePageHeader } from "@/components/layout/creator-workspace-page-header";
import { MIN_WITHDRAWAL_SANTIM } from "@/lib/ledger/balance-math";
import type {
  CreatorWalletSnapshot,
  WalletLedgerItem,
  WalletWithdrawalItem,
} from "@/lib/ledger/wallet";
import { formatEtb } from "@/lib/utils";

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

function WithdrawalStatusBadge({ status }: { status: WalletWithdrawalItem["status"] }) {
  if (status === "PAID") {
    return (
      <Badge className="gap-1 rounded-xl bg-success/15 text-success hover:bg-success/15">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        Paid
      </Badge>
    );
  }
  if (status === "FAILED") {
    return (
      <Badge className="gap-1 rounded-xl bg-error/15 text-error hover:bg-error/15">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Failed
      </Badge>
    );
  }
  return (
    <Badge className="gap-1 rounded-xl bg-warning/15 text-warning hover:bg-warning/15">
      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
      Pending
    </Badge>
  );
}

function ledgerTitle(entry: WalletLedgerItem): string {
  if (entry.entryType === "CREATOR_EARNING") {
    return entry.campaign ? `Campaign payout · ${entry.campaign.title}` : "Campaign payout";
  }
  if (entry.entryType === "PAYOUT_REVERSAL") {
    return "Withdrawal reversal";
  }
  return "Telebirr withdrawal";
}

export function WalletDashboard({ initialSnapshot }: WalletDashboardProps) {
  const [snapshot, setSnapshot] = useState<CreatorWalletSnapshot | null>(initialSnapshot);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [shareWithdrawal, setShareWithdrawal] = useState<WalletWithdrawalItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  if (!snapshot) {
    return (
      <section className="space-y-6">
        <CreatorWorkspacePageHeader
          title="Wallet"
          description="Track settled clip earnings and cash out via Telebirr."
        />
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-center">
          <WalletCards className="mx-auto h-8 w-8 text-copy-muted" aria-hidden="true" />
          <p className="text-sm text-copy-secondary">
            Sign in to your creator account to view your earnings and request Telebirr payouts.
          </p>
          <Button asChild className="min-h-11 rounded-xl">
            <Link href="/sign-in?next=/wallet">Sign in</Link>
          </Button>
        </section>
      </section>
    );
  }

  const { balances, estimatedPendingSantim, activeApprovedClipsCount, profile, ledgerEntries, withdrawals } = snapshot;
  const hasTelebirr = Boolean(profile.telebirrPhone);
  const meetsMinimum = balances.availableSantim >= MIN_WITHDRAWAL_SANTIM;
  const canWithdraw = !profile.isBanned && hasTelebirr && meetsMinimum;
  const remainingToMinSantim = Math.max(0, MIN_WITHDRAWAL_SANTIM - balances.availableSantim);

  const withdrawalsById = new Map(withdrawals.map((w) => [w.id, w]));

  async function refreshWallet() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/wallet", { cache: "no-store" });
      if (!response.ok) return;
      const next = (await response.json()) as CreatorWalletSnapshot;
      setSnapshot(next);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-6">
      <CreatorWorkspacePageHeader
        title="Wallet"
        description="Track settled clip earnings and cash out via Telebirr."
        action={(
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start rounded-xl sm:self-auto"
            disabled={refreshing}
            onClick={refreshWallet}
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
        )}
      />

      {/* Primary Available Balance Hero Card */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-copy-secondary">Available Balance</p>
            <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-copy-primary sm:text-4xl">
              {formatEtb(balances.availableSantim)}
            </p>
            {profile.telebirrPhone ? (
              <p className="flex items-center gap-1.5 text-xs text-copy-muted">
                <Smartphone className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Telebirr destination:{" "}
                <span className="font-mono font-medium tabular-nums text-copy-secondary">
                  {profile.telebirrPhone}
                </span>
              </p>
            ) : null}
          </div>

          <Button
            type="button"
            className="min-h-11 rounded-xl px-5"
            disabled={!canWithdraw}
            onClick={() => setWithdrawOpen(true)}
          >
            Withdraw to Telebirr
          </Button>
        </div>

        {!canWithdraw && (
          <div className="rounded-xl border border-border-subtle bg-elevated px-4 py-3 text-sm text-copy-secondary">
            {profile.isBanned ? (
              <span>Withdrawals are disabled while your account is suspended.</span>
            ) : !hasTelebirr ? (
              <span>
                Add your Telebirr mobile number in{" "}
                <Link href="/profile" className="font-semibold text-brand underline underline-offset-4">
                  Profile
                </Link>{" "}
                before requesting a withdrawal.
              </span>
            ) : (
              <span>
                Minimum withdrawal is{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {formatEtb(MIN_WITHDRAWAL_SANTIM)}
                </span>
                . Earn{" "}
                <span className="font-mono font-semibold tabular-nums">
                  {formatEtb(remainingToMinSantim)}
                </span>{" "}
                more to cash out.
              </span>
            )}
          </div>
        )}
      </section>

      {/* Secondary Balance Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium text-copy-secondary">Estimated Pending</p>
            <Link href="/clips" className="text-xs font-semibold text-brand hover:underline">
              View clips
            </Link>
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-brand">
            {formatEtb(estimatedPendingSantim)}
          </p>
          <p className="text-xs text-copy-muted">
            {activeApprovedClipsCount === 0
              ? "No active approved clips yet"
              : `From ${activeApprovedClipsCount} active ${activeApprovedClipsCount === 1 ? "clip" : "clips"} (settles at close)`}
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <p className="text-sm font-medium text-copy-secondary">Pending Withdrawals</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {formatEtb(balances.pendingWithdrawalSantim)}
          </p>
          <p className="text-xs text-copy-muted">Locked while Telebirr payout is processed</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-1">
          <p className="text-sm font-medium text-copy-secondary">Total Paid</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {formatEtb(balances.totalPaidSantim)}
          </p>
          <p className="text-xs text-copy-muted">
            Lifetime earned:{" "}
            <span className="font-mono tabular-nums">
              {formatEtb(balances.totalEarnedSantim)}
            </span>
          </p>
        </div>
      </section>

      {/* History */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
        <Tabs defaultValue="all" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-copy-primary">Transaction History</h2>
            <TabsList className="rounded-xl">
              <TabsTrigger value="all" className="rounded-lg">
                All activity
              </TabsTrigger>
              <TabsTrigger value="withdrawals" className="rounded-lg">
                Withdrawals
              </TabsTrigger>
              <TabsTrigger value="earnings" className="rounded-lg">
                Earnings
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="all" className="space-y-3">
            {ledgerEntries.length === 0 ? (
              <EmptyHistoryState message="No wallet activity yet. Settled campaign clips and withdrawals will appear here." />
            ) : (
              ledgerEntries.map((entry) => {
                const isCredit = entry.amountSantim >= 0;
                const linkedWithdrawal = entry.withdrawal
                  ? withdrawalsById.get(entry.withdrawal.id)
                  : undefined;

                return (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                          isCredit ? "bg-success/15 text-success" : "bg-subtle text-copy-primary"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-copy-primary">
                            {ledgerTitle(entry)}
                          </p>
                          {linkedWithdrawal && (
                            <WithdrawalStatusBadge status={linkedWithdrawal.status} />
                          )}
                        </div>
                        <p className="text-xs text-copy-muted">
                          {formatDateTime(entry.createdAt)}
                        </p>
                        {linkedWithdrawal?.status === "PAID" && linkedWithdrawal.providerRef && (
                          <p className="text-xs text-copy-secondary">
                            Telebirr ref:{" "}
                            <span className="font-mono font-medium">
                              {linkedWithdrawal.providerRef}
                            </span>
                          </p>
                        )}
                        {linkedWithdrawal?.status === "FAILED" && linkedWithdrawal.failureReason && (
                          <p className="text-xs text-error">
                            {linkedWithdrawal.failureReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isCredit ? "text-success" : "text-copy-primary"
                        }`}
                      >
                        {isCredit ? "+" : "-"}
                        {formatEtb(Math.abs(entry.amountSantim))}
                      </span>
                      {linkedWithdrawal?.status === "PAID" && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-xl"
                          onClick={() => setShareWithdrawal(linkedWithdrawal)}
                        >
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Share Payout Card
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </TabsContent>

          <TabsContent value="withdrawals" className="space-y-3">
            {withdrawals.length === 0 ? (
              <EmptyHistoryState message="No withdrawal requests yet. Once your balance reaches 200 ETB, you can cash out to Telebirr." />
            ) : (
              withdrawals.map((withdrawal) => (
                <div
                  key={withdrawal.id}
                  className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm font-bold tabular-nums text-copy-primary">
                        {formatEtb(withdrawal.amountSantim)}
                      </p>
                      <WithdrawalStatusBadge status={withdrawal.status} />
                    </div>
                    <p className="text-xs text-copy-muted">
                      Requested {formatDateTime(withdrawal.createdAt)} ·{" "}
                      <span className="font-mono tabular-nums">{withdrawal.telebirrPhone}</span>
                    </p>
                    {withdrawal.status === "PAID" && withdrawal.providerRef && (
                      <p className="text-xs text-copy-secondary">
                        Telebirr ref:{" "}
                        <span className="font-mono font-medium">{withdrawal.providerRef}</span>
                      </p>
                    )}
                    {withdrawal.status === "FAILED" && withdrawal.failureReason && (
                      <p className="text-xs text-error">{withdrawal.failureReason}</p>
                    )}
                  </div>

                  {withdrawal.status === "PAID" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl self-start sm:self-center"
                      onClick={() => setShareWithdrawal(withdrawal)}
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Share Payout Card
                    </Button>
                  )}
                </div>
              ))
            )}
          </TabsContent>

          <TabsContent value="earnings" className="space-y-3">
            {ledgerEntries.filter((entry) => entry.entryType === "CREATOR_EARNING").length === 0 ? (
              <EmptyHistoryState message="No settled campaign earnings yet. Approved clips are credited when a campaign closes." />
            ) : (
              ledgerEntries
                .filter((entry) => entry.entryType === "CREATOR_EARNING")
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated p-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-copy-primary">
                        {ledgerTitle(entry)}
                      </p>
                      <p className="text-xs text-copy-muted">{formatDateTime(entry.createdAt)}</p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-success">
                      +{formatEtb(entry.amountSantim)}
                    </span>
                  </div>
                ))
            )}
          </TabsContent>
        </Tabs>
      </section>

      {profile.telebirrPhone && (
        <WithdrawDialog
          open={withdrawOpen}
          onOpenChange={setWithdrawOpen}
          availableSantim={balances.availableSantim}
          telebirrPhone={profile.telebirrPhone}
          onSuccess={({ withdrawal, balances: nextBalances }) => {
            setSnapshot((prev) => {
              if (!prev) return prev;
              const newLedgerItem: WalletLedgerItem = {
                id: `debit-${withdrawal.id}`,
                entryType: "PAYOUT_DEBIT",
                amountSantim: -withdrawal.amountSantim,
                note: "Telebirr withdrawal request",
                createdAt: withdrawal.createdAt,
                campaign: null,
                withdrawal: {
                  id: withdrawal.id,
                  status: withdrawal.status,
                  providerRef: withdrawal.providerRef,
                },
              };
              return {
                ...prev,
                balances: nextBalances,
                withdrawals: [withdrawal, ...prev.withdrawals],
                ledgerEntries: [newLedgerItem, ...prev.ledgerEntries],
              };
            });
          }}
        />
      )}

      <PayoutCardDialog
        withdrawal={shareWithdrawal}
        publicHandle={profile.publicHandle}
        open={shareWithdrawal !== null}
        onOpenChange={(open) => {
          if (!open) setShareWithdrawal(null);
        }}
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
