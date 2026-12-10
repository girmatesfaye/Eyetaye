"use client";

import { useState } from "react";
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

function formatTxType(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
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
  const [tab, setTab] = useState<"transactions" | "refunds">(
    refundRequests.some((r) => r.status === "PENDING") ? "refunds" : "transactions",
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-surface-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTab("transactions")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              tab === "transactions"
                ? "bg-brand text-on-brand shadow-sm"
                : "text-copy-secondary hover:text-copy-primary",
            )}
          >
            <span>Credit history</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "transactions" ? "bg-white/20 text-white" : "bg-subtle text-copy-muted",
              )}
            >
              {transactions.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("refunds")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              tab === "refunds"
                ? "bg-brand text-on-brand shadow-sm"
                : "text-copy-secondary hover:text-copy-primary",
            )}
          >
            <span>Bank refunds</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                tab === "refunds" ? "bg-white/20 text-white" : "bg-subtle text-copy-muted",
              )}
            >
              {refundRequests.length}
            </span>
          </button>
        </div>
      </div>

      {tab === "transactions" ? (
        transactions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-surface-border bg-surface py-12 text-center">
            <Receipt className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-copy-primary">No credit activity yet</p>
            <p className="mt-1 text-xs text-copy-muted">
              Leftover campaign budgets and credit usage will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-surface-border rounded-2xl border border-surface-border bg-surface">
            {transactions.map((tx) => {
              const isCredit = tx.amountSantim >= 0;
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle/40"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl",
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
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-copy-primary">
                          {formatTxType(tx.type)}
                        </p>
                        {tx.fundingMethod && (
                          <Badge variant="outline" className="text-[11px]">
                            {tx.fundingMethod}
                          </Badge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-copy-muted">
                        {tx.campaign ? (
                          <Link
                            href={`/brand/campaigns/${tx.campaign.id}`}
                            className="inline-flex items-center gap-0.5 font-medium text-brand hover:underline"
                          >
                            {tx.campaign.title}
                            <ArrowUpRight className="size-3" aria-hidden="true" />
                          </Link>
                        ) : null}
                        {tx.note ? <span>{tx.note}</span> : null}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <p
                      className={cn(
                        "font-mono text-sm font-bold tabular-nums",
                        isCredit ? "text-emerald-700 dark:text-emerald-400" : "text-copy-primary",
                      )}
                    >
                      {isCredit ? `+${formatEtb(tx.amountSantim)}` : formatEtb(tx.amountSantim)}
                    </p>
                    <p className="mt-0.5 text-xs text-copy-muted">
                      {new Date(tx.createdAt).toLocaleDateString("en-ET", { dateStyle: "medium" })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : refundRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface py-12 text-center">
          <Landmark className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-copy-primary">No bank refund requests</p>
          <p className="mt-1 text-xs text-copy-muted">
            Withdraw available Brand Credit above or request a refund from a closed campaign.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {refundRequests.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl border border-surface-border bg-surface p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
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
                        "Brand Wallet withdrawal"
                      )}
                    </p>
                    <RefundStatusBadge status={req.status} />
                    <Badge variant="outline" className="text-[11px]">
                      {req.fundingMethod}
                    </Badge>
                  </div>
                  <p className="text-xs text-copy-secondary">
                    {req.bankName} · <span className="font-mono">{req.accountNumber}</span> ·{" "}
                    {req.accountHolderName}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-copy-muted">
                    Net payout
                  </p>
                  <p className="font-mono text-lg font-bold tabular-nums text-copy-primary">
                    {formatEtb(req.netSantim)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-copy-muted">
                <span>
                  Gross {formatEtb(req.grossSantim)}
                  {req.feeSantim > 0 ? ` · Fee ${formatEtb(req.feeSantim)}` : ""}
                  {req.providerRef ? ` · Ref: ${req.providerRef}` : ""}
                </span>
                <span>
                  {req.processedAt
                    ? `Processed ${new Date(req.processedAt).toLocaleDateString("en-ET", { dateStyle: "medium" })}`
                    : `Requested ${new Date(req.createdAt).toLocaleDateString("en-ET", { dateStyle: "medium" })}`}
                </span>
              </div>

              {req.adminNote && (
                <p className="rounded-lg bg-subtle px-3 py-2 text-xs text-copy-secondary">
                  Admin note: {req.adminNote}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

