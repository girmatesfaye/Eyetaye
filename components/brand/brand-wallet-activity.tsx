"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Receipt } from "lucide-react";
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

const TRANSACTION_LABEL: Record<string, string> = {
  CREDIT_FROM_CAMPAIGN: "Campaign leftover returned",
  DEBIT_TO_CAMPAIGN: "Applied to a campaign",
  AUTO_CREDIT_14D: "Campaign leftover returned",
};

const FUNDING_LABEL: Record<string, string> = {
  JAMI: "JamiDev",
  CREDIT: "Brand Credit",
  BANK: "Bank",
  MIXED: "Credit + JamiDev",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-ET", { dateStyle: "medium" });
}

export function BrandWalletActivity({
  transactions,
}: {
  transactions: SerializedWalletTransaction[];
}) {
  return (
    <section className="space-y-5 rounded-3xl border border-surface-border bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Wallet history</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-copy-primary">Credit activity</h2>
          <p className="mt-1 text-sm text-copy-secondary">
            Follow every Brand Credit return and campaign funding deduction.
          </p>
        </div>
        <span className="rounded-full bg-subtle px-3 py-1 font-mono text-xs font-semibold tabular-nums text-copy-muted">
          {transactions.length} {transactions.length === 1 ? "entry" : "entries"}
        </span>
      </div>

      {transactions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-surface-border bg-surface px-6 py-12 text-center">
          <Receipt className="mx-auto size-8 text-copy-muted/60" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-copy-primary">No credit activity yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-copy-secondary">
            When a closed campaign returns unused budget or you apply Brand Credit to a campaign, it shows up here.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-surface-border overflow-hidden rounded-2xl border border-surface-border bg-base">
          {transactions.map((tx) => {
            const isCredit = tx.amountSantim >= 0;
            const label = TRANSACTION_LABEL[tx.type] ?? tx.type.replaceAll("_", " ").toLowerCase();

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
                    {tx.campaign || tx.note ? (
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
                        {tx.note ? <span>{tx.note}</span> : null}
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
    </section>
  );
}
