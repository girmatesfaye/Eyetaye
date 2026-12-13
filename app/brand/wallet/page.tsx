// Brand Wallet page displaying Brand Credit balance, credit transactions, and manual bank refund requests.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Wallet } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";
import { BrandWalletActivity } from "@/components/brand/brand-wallet-activity";
import { BrandWalletWithdrawalForm } from "@/components/brand/brand-wallet-withdrawal-form";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";
import { BrandWalletTopUpCard } from "@/components/brand/brand-wallet-top-up-card";

export const instant = false;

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

  const pendingRefunds = refundRequests.filter((r) => r.status === "PENDING");
  const pendingRefundTotalSantim = pendingRefunds.reduce((sum, r) => sum + r.netSantim, 0);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Brand Wallet</h1>
          <p className="mt-1 text-sm text-copy-secondary">
            Manage Brand Credit for instant campaign funding and track bank refunds.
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

      {/* Balance + Pending Refunds Summary */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-brand/30 bg-brand-dim p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-on-brand">
                <Wallet className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand">
                  Available Brand Credit
                </p>
                <p className="mt-0.5 font-mono text-3xl font-bold tabular-nums text-copy-primary">
                  {formatEtb(balanceSantim)}
                </p>
              </div>
            </div>
            <p className="max-w-xs text-xs leading-5 text-copy-secondary">
              Apply credit directly when creating a campaign, or withdraw it to your bank account.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-surface-border bg-surface p-6">
          <div>
            <p className="text-xs font-medium text-copy-muted">Pending bank refunds</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-copy-primary">
              {formatEtb(pendingRefundTotalSantim)}
            </p>
          </div>
          <p className="mt-3 text-xs text-copy-muted">
            {pendingRefunds.length === 0
              ? "No pending bank transfers."
              : `${pendingRefunds.length} ${pendingRefunds.length === 1 ? "request" : "requests"} awaiting transfer.`}
          </p>
        </div>
      </section>

      <BrandWalletWithdrawalForm availableSantim={balanceSantim} />

      {/* Enables reusable bank top-ups when the trusted-transfer setting is active. */}
      <BrandWalletTopUpCard />

      <BrandWalletActivity
        transactions={transactions.map((tx) => ({
          id: tx.id,
          type: tx.type,
          amountSantim: tx.amountSantim,
          fundingMethod: tx.fundingMethod,
          note: tx.note,
          createdAt: tx.createdAt.toISOString(),
          campaign: tx.campaign,
        }))}
        refundRequests={refundRequests.map((req) => ({
          id: req.id,
          bankName: req.bankName,
          accountNumber: req.accountNumber,
          accountHolderName: req.accountHolderName,
          fundingMethod: req.fundingMethod,
          grossSantim: req.grossSantim,
          feeSantim: req.feeSantim,
          netSantim: req.netSantim,
          status: req.status,
          providerRef: req.providerRef,
          createdAt: req.createdAt.toISOString(),
          processedAt: req.processedAt ? req.processedAt.toISOString() : null,
          adminNote: req.adminNote,
          campaign: req.campaign,
        }))}
      />
    </div>
  );
}
