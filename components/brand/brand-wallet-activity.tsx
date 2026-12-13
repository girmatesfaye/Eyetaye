"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Landmark,
  Receipt,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn, formatEtb } from "@/lib/utils";

export interface SerializedWalletTransaction {
  id: string;
  type: string;
  amountSantim: number;
  fundingMethod: string | null;
  note: string | null;
  createdAt: string;
  campaign: { id: string; title: string } | null;
}

export interface SerializedRefundRequest {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  fundingMethod: string;
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
  status: string;
  providerRef: string | null;
  createdAt: string;
  processedAt: string | null;
  adminNote: string | null;
  campaign: { id: string; title: string } | null;
}

type ActivityTab = "transactions" | "refunds";

// Plain-language names for ledger events, so the history reads like a bank statement.
const TRANSACTION_LABEL: Record<string, string> = {
  BANK_TOP_UP: "Credit added",
  CREDIT_FROM_CAMPAIGN: "Campaign leftover returned",
  DEBIT_TO_CAMPAIGN: "Applied to a campaign",
  DEBIT_REFUND_PAYOUT: "Bank payout requested",
  AUTO_CREDIT_14D: "Campaign leftover returned",
  CREDIT_REFUND_REVERSAL: "Payout cancelled, credit returned",
};

const FUNDING_LABEL: Record<string, string> = {
  BANK: "Bank transfer",
  JAMI: "Jami",
  CREDIT: "Brand Credit",
  CBE: "CBE",
  TELEBIRR: "Telebirr",
  BOA: "Bank of Abyssinia",
  DASHEN: "Dashen Bank",
  AWASH: "Awash Bank",
  OTHER: "Other bank",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ET", { dateStyle: "medium" });
}

function RefundStatusBadge({ status }: { status: string }) {
  if (status === "PAID") {
    return (
      <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="size-3" aria-hidden="true" />
        Paid
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge variant="outline" className="gap-1 border-error/40 bg-error/10 text-error">
        <XCircle className="size-3" aria-hidden="true" />
        Cancelled
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="gap-1 border-warning/40 bg-warning/10 text-warning">
      <Clock className="size-3" aria-hidden="true" />
      Pending
    </Badge>
  );
}

export function BrandWalletActivity({
  transactions,
  refundRequests,
}: {
  transactions: SerializedWalletTransaction[];
  refundRequests: SerializedRefundRequest[];
}) {
  const [tab, setTab] = useState<ActivityTab>(
    refundRequests.some((r) => r.status === "PENDING") ? "refunds" : "transactions",
  );
  const transactionsTabRef = useRef<HTMLButtonElement>(null);
  const refundsTabRef = useRef<HTMLButtonElement>(null);

  function moveTab(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next: ActivityTab = tab === "transactions" ? "refunds" : "transactions";
    setTab(next);
    (next === "transactions" ? transactionsTabRef : refundsTabRef).current?.focus();
  }

  const tabs: Array<{ id: ActivityTab; label: string; count: number; ref: typeof transactionsTabRef }> = [
    { id: "transactions", label: "Credit activity", count: transactions.length, ref: transactionsTabRef },
    { id: "refunds", label: "Bank payouts", count: refundRequests.length, ref: refundsTabRef },
  ];

  return (
    <section className="space-y-5 rounded-3xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Wallet history</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-copy-primary">Activity</h2>
          <p className="mt-1 text-sm text-copy-secondary">
            Follow every credit movement and bank payout.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Wallet activity"
          className="inline-flex rounded-xl border border-surface-border bg-subtle p-1"
        >
          {tabs.map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                ref={item.ref}
                type="button"
                role="tab"
                id={`wallet-tab-${item.id}`}
                aria-selected={isActive}
                aria-controls={`wallet-panel-${item.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={moveTab}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                  isActive
                    ? "bg-brand text-on-brand"
                    : "text-copy-secondary hover:text-copy-primary",
                )}
              >
                <span>{item.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                    isActive ? "bg-on-brand/20 text-on-brand" : "bg-subtle text-copy-muted",
                  )}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === "transactions" ? (
        <div
          role="tabpanel"
          id="wallet-panel-transactions"
          aria-labelledby="wallet-tab-transactions"
        >
          {transactions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-surface-border bg-surface px-6 py-12 text-center">
              <Receipt className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-copy-primary">No credit activity yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-copy-secondary">
                Add Brand Credit or fund a campaign, and every movement shows up here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-surface-border overflow-hidden rounded-2xl border border-surface-border bg-base">
              {transactions.map((tx) => {
                const isCredit = tx.amountSantim >= 0;
                const label = TRANSACTION_LABEL[tx.type] ?? tx.type.replaceAll("_", " ").toLowerCase();
                // The payout note contains an internal request id, so the row shows the plain label instead.
                const description = tx.type === "DEBIT_REFUND_PAYOUT" ? null : tx.note;

                return (
                  <li
                    key={tx.id}
                    className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg",
                          isCredit
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-subtle text-copy-secondary",
                        )}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="size-4" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="size-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="text-sm font-semibold text-copy-primary">{label}</p>
                          {tx.fundingMethod ? (
                            <span className="text-xs text-copy-muted">
                              via {FUNDING_LABEL[tx.fundingMethod] ?? tx.fundingMethod}
                            </span>
                          ) : null}
                        </div>
                        {tx.campaign || description ? (
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-copy-muted">
                            {tx.campaign ? (
                              <Link
                                href={`/brand/campaigns/${tx.campaign.id}`}
                                className="inline-flex items-center gap-0.5 font-medium text-brand hover:underline"
                              >
                                {tx.campaign.title}
                                <ArrowUpRight className="size-3" aria-hidden="true" />
                              </Link>
                            ) : null}
                            {description ? <span>{description}</span> : null}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pl-11 sm:flex-col sm:items-end sm:gap-0.5 sm:pl-0">
                      <p
                        className={cn(
                          "font-mono text-sm font-bold tabular-nums",
                          isCredit ? "text-emerald-700 dark:text-emerald-400" : "text-copy-primary",
                        )}
                      >
                        {isCredit ? `+${formatEtb(tx.amountSantim)}` : formatEtb(tx.amountSantim)}
                      </p>
                      <p className="text-xs text-copy-muted">{formatDate(tx.createdAt)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <div role="tabpanel" id="wallet-panel-refunds" aria-labelledby="wallet-tab-refunds">
          {refundRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-surface-border bg-surface px-6 py-12 text-center">
              <Landmark className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-copy-primary">No bank payouts yet</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-copy-secondary">
                Request a withdrawal above, or return a closed campaign&apos;s leftover budget to your
                bank.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {refundRequests.map((req) => (
                <li key={req.id} className="rounded-2xl border border-surface-border bg-base p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-copy-primary">
                          {req.campaign ? (
                            <Link
                              href={`/brand/campaigns/${req.campaign.id}`}
                              className="inline-flex items-center gap-1 hover:text-brand"
                            >
                              {req.campaign.title}
                              <ArrowUpRight className="size-3.5" aria-hidden="true" />
                            </Link>
                          ) : (
                            "Bank withdrawal"
                          )}
                        </p>
                        <RefundStatusBadge status={req.status} />
                      </div>
                      <p className="text-xs leading-5 text-copy-secondary">
                        {req.bankName},{" "}
                        <span className="font-mono">{req.accountNumber}</span>, {req.accountHolderName}
                      </p>
                      {req.campaign ? (
                        <p className="text-xs text-copy-muted">
                          Original funding: {FUNDING_LABEL[req.fundingMethod] ?? req.fundingMethod}
                        </p>
                      ) : null}
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-copy-muted">You receive</p>
                      <p className="font-mono text-lg font-bold tabular-nums text-copy-primary">
                        {formatEtb(req.netSantim)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-copy-muted">
                    <span className="flex flex-wrap gap-x-4 gap-y-1">
                      <span>Amount {formatEtb(req.grossSantim)}</span>
                      {req.feeSantim > 0 ? <span>Fee {formatEtb(req.feeSantim)}</span> : null}
                      {req.providerRef ? <span>Reference {req.providerRef}</span> : null}
                    </span>
                    <span>
                      {req.processedAt
                        ? `Paid ${formatDate(req.processedAt)}`
                        : `Requested ${formatDate(req.createdAt)}`}
                    </span>
                  </div>

                  {req.adminNote ? (
                    <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-copy-secondary">
                      <span className="font-semibold text-copy-primary">Message from us: </span>
                      {req.adminNote}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
