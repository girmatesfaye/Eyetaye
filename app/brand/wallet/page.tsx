// Brand Wallet page displaying Brand Credit balance, credit transactions, and manual bank refund requests.

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownToLine, ArrowUpRight, Plus, WalletCards } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";
import { BrandWalletActivity } from "@/components/brand/brand-wallet-activity";
import { BrandWalletWithdrawalForm } from "@/components/brand/brand-wallet-withdrawal-form";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";
import { BrandWalletTopUpCard } from "@/components/brand/brand-wallet-top-up-card";
import { getBankTransferInstructions } from "@/lib/brand/bank-instructions";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";

export const instant = false;

export default async function BrandWalletPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const brandId = await getBrandIdForUser(session.userId);
  if (!brandId) redirect("/onboarding/company");

  const [balanceSantim, transactions, refundRequests, topUpsEnabled] = await Promise.all([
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
    isFeatureEnabled(SYSCODES.TRUSTED_MANUAL_TRANSFER_ENABLED),
  ]);

  const pendingRefunds = refundRequests.filter((r) => r.status === "PENDING");
  const pendingRefundTotalSantim = pendingRefunds.reduce((sum, r) => sum + r.netSantim, 0);

  return (
    <article className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-surface-border pb-6">
        <section>
          <p className="text-xs font-medium uppercase tracking-wider text-copy-muted">Brand workspace</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-copy-primary">Wallet</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-copy-secondary">
            Your campaign credit, bank transfers, and payout history in one place.
          </p>
        </section>
        <Link
          href="/brand/campaigns/new"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-on-brand shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          <Plus className="size-4" aria-hidden="true" />
          New campaign
        </Link>
      </header>

      <section
        aria-labelledby="wallet-balance-heading"
        className="overflow-hidden rounded-3xl bg-brand p-6 text-on-brand shadow-sm sm:p-8"
      >
        <section className="grid gap-8 lg:grid-cols-2 lg:items-end" aria-label="Wallet balance and shortcuts">
          <section>
            <div className="flex items-center gap-2 text-sm font-medium text-on-brand/75">
              <WalletCards className="size-4" aria-hidden="true" />
              <h2 id="wallet-balance-heading">Available Brand Credit</h2>
            </div>
            <p className="mt-3 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">
              {formatEtb(balanceSantim)}
            </p>
            <p className="mt-2 text-sm text-on-brand/75">
              Use your credit for a campaign or send it to your bank.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="#add-credit"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-on-brand px-4 text-sm font-semibold text-brand transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-brand"
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" />
                Add credit
              </Link>
              <Link
                href="/brand/campaigns"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-on-brand/25 px-4 text-sm font-semibold text-on-brand transition-colors hover:bg-on-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-brand"
              >
                View campaigns
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </section>

          <aside className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1" aria-label="Wallet summaries">
            <section className="rounded-2xl border border-on-brand/15 bg-on-brand/10 p-4">
              <p className="text-xs font-medium text-on-brand/70">Pending bank payouts</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {formatEtb(pendingRefundTotalSantim)}
              </p>
              <p className="mt-1 text-xs text-on-brand/70">
                {pendingRefunds.length === 0
                  ? "No payout is being processed."
                  : `${pendingRefunds.length} ${pendingRefunds.length === 1 ? "request" : "requests"} with our team.`}
              </p>
            </section>
            <section className="rounded-2xl border border-on-brand/15 bg-on-brand/10 p-4">
              <p className="text-xs font-medium text-on-brand/70">Recent activity</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{transactions.length}</p>
              <p className="mt-1 text-xs text-on-brand/70">Latest credit movements</p>
            </section>
          </aside>
        </section>
      </section>

      <section aria-labelledby="wallet-actions-heading" className="space-y-3">
        <header className="flex flex-wrap items-end justify-between gap-2">
          <section>
            <h2 id="wallet-actions-heading" className="text-xl font-bold tracking-tight text-copy-primary">
              Manage your money
            </h2>
            <p className="mt-1 text-sm text-copy-secondary">Add Brand Credit or request a bank payout.</p>
          </section>
        </header>
        <section className="grid gap-4 lg:grid-cols-2 lg:items-start" aria-label="Add or withdraw Brand Credit">
          <BrandWalletTopUpCard
            initialEnabled={topUpsEnabled}
            initialInstructions={getBankTransferInstructions()}
            showWhenDisabled
            sideContent={<BrandWalletWithdrawalForm availableSantim={balanceSantim} bare />}
          />
        </section>
      </section>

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
    </article>
  );
}
