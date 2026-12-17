"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, RefreshCw, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CreatorWorkspacePageHeader } from "@/components/layout/creator-workspace-page-header";
import type { CreatorWalletSnapshot, WalletLedgerItem } from "@/lib/ledger/wallet";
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

function ledgerTitle(entry: WalletLedgerItem): string {
  return entry.campaign ? `Campaign payout · ${entry.campaign.title}` : "Campaign payout";
}

export function WalletDashboard({ initialSnapshot }: WalletDashboardProps) {
  const [snapshot, setSnapshot] = useState<CreatorWalletSnapshot | null>(initialSnapshot);
  const [refreshing, setRefreshing] = useState(false);

  if (!snapshot) {
    return (
      <section className="space-y-6">
        <CreatorWorkspacePageHeader
          title="Wallet"
          description="Track settled clip earnings and campaign settlement history."
        />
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

  const { balances, estimatedPendingSantim, activeApprovedClipsCount, ledgerEntries } = snapshot;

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
        description="Track settled clip earnings and campaign settlement history."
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

      {/* Primary Settled Balance Hero Card */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-6">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-copy-secondary">Settled Balance</p>
          <p className="font-mono text-3xl font-bold tracking-tight tabular-nums text-copy-primary sm:text-4xl">
            {formatEtb(balances.availableSantim)}
          </p>
          <p className="text-xs text-copy-muted">
            Read-only record of settled creator earnings across closed campaigns.
          </p>
        </div>
      </section>

      {/* Secondary Balance Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <p className="text-sm font-medium text-copy-secondary">Total Earned</p>
          <p className="font-mono text-2xl font-bold tabular-nums text-copy-primary">
            {formatEtb(balances.totalEarnedSantim)}
          </p>
          <p className="text-xs text-copy-muted">
            Lifetime settled earnings from completed campaigns
          </p>
        </div>
      </section>

      {/* Settlement History */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-copy-primary">Earnings &amp; Settlement History</h2>
        </div>

        {ledgerEntries.length === 0 ? (
          <EmptyHistoryState message="No settled campaign earnings yet. Approved clips are credited when a campaign closes." />
        ) : (
          <div className="space-y-3">
            {ledgerEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-success/15 text-success">
                    <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-copy-primary">
                      {ledgerTitle(entry)}
                    </p>
                    <p className="text-xs text-copy-muted">
                      {formatDateTime(entry.createdAt)}
                    </p>
                  </div>
                </div>

                <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-success">
                  +{formatEtb(entry.amountSantim)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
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
