// Brand Wallet page displaying Brand Credit balance, credit transactions, and manual bank refund requests.

import Link from "next/link";
import { Fragment } from "react";
import { redirect } from "next/navigation";
import { ArrowUpRight, Plus, Wallet } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";
import { BrandWalletWithdrawalForm } from "@/components/brand/brand-wallet-withdrawal-form";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";

export const instant = false;

type WalletTransactionRow = {
  id: string;
  type: string;
  amountSantim: number;
  fundingMethod: string | null;
  actorId: string | null;
  note: string | null;
  createdAt: Date;
  campaign: { id: string; title: string } | null;
};

type RefundRequestRow = {
  id: string;
  campaignId: string | null;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  fundingMethod: string;
  grossSantim: number;
  feeSantim: number;
  netSantim: number;
  status: string;
  providerRef: string | null;
  createdAt: Date;
  processedAt: Date | null;
  adminNote: string | null;
  campaign: { id: string; title: string } | null;
};

export default async function BrandWalletPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const brandId = await getBrandIdForUser(session.userId);
  if (!brandId) redirect("/onboarding/company");

  const [balanceSantim, transactions, refundRequests] = await Promise.all([
    getBrandWalletBalance(brandId),
    prisma.brandWalletTransaction.findMany({
      where: { brandId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { campaign: { select: { id: true, title: true } } },
    }),
    prisma.brandRefundRequest.findMany({
      where: { brandId },
      orderBy: { createdAt: "desc" },
      take: 25,
      include: { campaign: { select: { id: true, title: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Brand Wallet</h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Track your EYETAYE Brand Credit balance, campaign credits, and manual bank refund requests.
          </p>
        </div>
        <Link
          href="/brand/campaigns/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition-opacity hover:opacity-90"
        >
          <Plus className="size-4" aria-hidden="true" />
          New campaign
        </Link>
      </header>

      {/* Brand Credit Balance Card */}
      <section className="rounded-2xl border border-brand/25 bg-brand-dim/10 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-11 place-items-center rounded-xl bg-brand text-on-brand">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-copy-muted">Available Brand Credit</p>
              <p className="mt-0.5 font-mono text-3xl font-bold tabular-nums text-copy-primary">
                {formatEtb(balanceSantim)}
              </p>
            </div>
          </div>
          <p className="max-w-sm text-xs text-copy-secondary">
            Brand Credit can be applied toward funding your next campaign without waiting for a bank transfer.
          </p>
        </div>
      </section>

      <BrandWalletWithdrawalForm availableSantim={balanceSantim} />

      {/* Manual Bank Refund Requests */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Manual bank refund requests</h2>
        {refundRequests.length === 0 ? (
          <p className="rounded-xl border border-surface-border bg-surface p-6 text-sm text-copy-muted">
            No bank refund requests yet. Closed campaigns with unspent budget can request a manual refund from their campaign page.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-border bg-surface">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-subtle text-xs uppercase text-copy-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-4 py-3 font-semibold">Bank account</th>
                  <th className="px-4 py-3 font-semibold">Funding</th>
                  <th className="px-4 py-3 text-right font-semibold">Gross / fee</th>
                  <th className="px-4 py-3 text-right font-semibold">Net payout</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {refundRequests.map((req: RefundRequestRow) => (
                  <Fragment key={req.id}>
                  <tr className="hover:bg-subtle/50">
                    <td className="px-4 py-3 font-medium">
                      {req.campaign ? (
                        <Link href={`/brand/campaigns/${req.campaign.id}`} className="inline-flex items-center gap-1 hover:text-brand">
                          {req.campaign.title}
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span>Brand Wallet withdrawal</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-copy-secondary">
                      {req.bankName} · {req.accountNumber} ({req.accountHolderName})
                    </td>
                    <td className="px-4 py-3 text-xs text-copy-secondary">{req.fundingMethod}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatEtb(req.grossSantim)} / {formatEtb(req.feeSantim)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {formatEtb(req.netSantim)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {req.status}
                      {req.providerRef ? <span className="ml-1.5 font-mono text-copy-muted">({req.providerRef})</span> : null}
                      {req.processedAt ? <span className="block font-normal text-copy-muted">Processed {new Date(req.processedAt).toLocaleDateString("en-ET")}</span> : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-copy-muted">
                      {new Date(req.createdAt).toLocaleDateString("en-ET")}
                    </td>
                  </tr>
                  {req.adminNote && (
                    <tr key={`${req.id}-note`}>
                      <td colSpan={7} className="px-4 pb-3 text-xs text-copy-muted">Admin note: {req.adminNote}</td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Brand Credit Transaction History */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Brand Credit history</h2>
        {transactions.length === 0 ? (
          <p className="rounded-xl border border-surface-border bg-surface p-6 text-sm text-copy-muted">
            No Brand Credit transactions yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-surface-border bg-surface">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-subtle text-xs uppercase text-copy-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Funding / actor</th>
                  <th className="px-4 py-3 font-semibold">Campaign</th>
                  <th className="px-4 py-3 font-semibold">Note</th>
                  <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {transactions.map((tx: WalletTransactionRow) => (
                  <tr key={tx.id} className="hover:bg-subtle/50">
                    <td className="px-4 py-3 text-xs font-semibold">{tx.type}</td>
                    <td className="px-4 py-3 text-xs text-copy-secondary">
                      {[tx.fundingMethod, tx.actorId ? `Actor ${tx.actorId}` : null].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {tx.campaign ? (
                        <Link href={`/brand/campaigns/${tx.campaign.id}`} className="inline-flex items-center gap-1 hover:text-brand">
                          {tx.campaign.title}
                          <ArrowUpRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="text-copy-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-copy-secondary">{tx.note ?? "—"}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {tx.amountSantim >= 0 ? `+${formatEtb(tx.amountSantim)}` : formatEtb(tx.amountSantim)}
                    </td>
                    <td className="px-4 py-3 text-xs text-copy-muted">
                      {new Date(tx.createdAt).toLocaleDateString("en-ET")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

