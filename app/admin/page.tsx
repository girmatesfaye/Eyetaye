// Admin operational overview page querying live queue counts, campaign lifecycle, and 30-day activity.
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import {
  AdminOverviewDashboard,
  type AdminDailyPoint,
} from "@/components/admin/admin-overview-dashboard";

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<p className="py-12 text-sm text-copy-muted">Loading admin overview…</p>}>
      <AdminOverviewContent />
    </Suspense>
  );
}

function formatDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

async function AdminOverviewContent() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN" || !session.twoFactorVerified) {
    redirect("/sign-in");
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);

  const [
    pendingCampaignReviews,
    draftCampaigns,
    liveCampaigns,
    settlingCampaigns,
    closedCampaigns,
    pendingModerations,
    openAppeals,
    pendingWithdrawals,
    pendingBrandRefunds,
    unclaimedBrandLeftovers,
    recentSubmissions,
    recentLedger,
  ] = await Promise.all([
    prisma.campaign.count({ where: { reviewStatus: "SUBMITTED" } }),
    prisma.campaign.count({ where: { status: "DRAFT" } }),
    prisma.campaign.count({ where: { status: "LIVE" } }),
    prisma.campaign.count({ where: { status: "SETTLING" } }),
    prisma.campaign.count({ where: { status: "CLOSED" } }),
    prisma.submission.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.appeal.count({ where: { status: "OPEN" } }),
    prisma.withdrawalRequest.aggregate({
      where: { status: "PENDING" },
      _count: { _all: true },
      _sum: { amountSantim: true },
    }),
    prisma.brandRefundRequest.aggregate({
      where: { status: "PENDING" },
      _count: { _all: true },
      _sum: { netSantim: true },
    }),
    prisma.campaign.findMany({
      where: {
        status: "CLOSED",
        refundRequests: { none: { status: { in: ["PENDING", "PAID"] } } },
        walletTransactions: {
          none: { type: { in: ["CREDIT_FROM_CAMPAIGN", "AUTO_CREDIT_14D"] } },
        },
        ledgerEntries: { some: { entryType: "BRAND_REFUND" } },
      },
      orderBy: { closedAt: "desc" },
      take: 8,
      select: {
        id: true,
        title: true,
        closedAt: true,
        brand: { select: { name: true } },
        ledgerEntries: {
          where: { entryType: { in: ["BRAND_REFUND", "BRAND_DEPOSIT"] } },
          select: { entryType: true, amountSantim: true, jamiSessionId: true },
        },
        walletTransactions: {
          where: { type: "DEBIT_TO_CAMPAIGN" },
          select: { id: true },
        },
      },
    }),
    prisma.submission.findMany({
      where: { submittedAt: { gte: thirtyDaysAgo } },
      select: { submittedAt: true, status: true },
    }),
    prisma.ledgerEntry.findMany({
      where: {
        createdAt: { gte: thirtyDaysAgo },
        entryType: { in: ["BRAND_DEPOSIT", "CREATOR_EARNING"] },
      },
      select: { createdAt: true, entryType: true, amountSantim: true },
    }),
  ]);

  const buckets = new Map<string, AdminDailyPoint>();
  for (let i = 0; i < 30; i += 1) {
    const day = new Date(thirtyDaysAgo);
    day.setUTCDate(thirtyDaysAgo.getUTCDate() + i);
    const key = formatDayKey(day);
    buckets.set(key, {
      date: key,
      label: formatDayLabel(day),
      submissionsApproved: 0,
      submissionsPending: 0,
      submissionsRejected: 0,
      creatorEarningsSantim: 0,
      depositsSantim: 0,
    });
  }

  for (const sub of recentSubmissions) {
    const bucket = buckets.get(formatDayKey(sub.submittedAt));
    if (!bucket) continue;
    if (sub.status === "APPROVED" || sub.status === "SETTLED") {
      bucket.submissionsApproved += 1;
    } else if (sub.status === "PENDING_REVIEW") {
      bucket.submissionsPending += 1;
    } else if (sub.status === "REJECTED") {
      bucket.submissionsRejected += 1;
    }
  }

  for (const entry of recentLedger) {
    const bucket = buckets.get(formatDayKey(entry.createdAt));
    if (!bucket) continue;
    if (entry.entryType === "BRAND_DEPOSIT") {
      bucket.depositsSantim += Math.max(0, entry.amountSantim);
    } else if (entry.entryType === "CREATOR_EARNING") {
      bucket.creatorEarningsSantim += Math.max(0, entry.amountSantim);
    }
  }

  return (
    <AdminOverviewDashboard
      data={{
        pendingCampaignReviews,
        pendingModerations,
        openAppeals,
        pendingWithdrawalCount: pendingWithdrawals._count._all,
        pendingWithdrawalSantim: pendingWithdrawals._sum.amountSantim ?? 0,
        pendingBrandRefundCount: pendingBrandRefunds._count._all,
        pendingBrandRefundSantim: pendingBrandRefunds._sum.netSantim ?? 0,
        unclaimedBrandLeftovers: unclaimedBrandLeftovers
          .map((campaign) => {
            const amountSantim = Math.abs(
              campaign.ledgerEntries
                .filter((entry) => entry.entryType === "BRAND_REFUND")
                .reduce((sum, entry) => sum + entry.amountSantim, 0),
            );
            const deposit = campaign.ledgerEntries.find((entry) => entry.entryType === "BRAND_DEPOSIT");
            return {
              id: campaign.id,
              title: campaign.title,
              brandName: campaign.brand.name,
              amountSantim,
              fundingMethod: campaign.walletTransactions.length > 0
                ? "CREDIT"
                : deposit?.jamiSessionId
                  ? "JAMI"
                  : "BANK",
              closedAt: campaign.closedAt?.toISOString() ?? null,
            };
          })
          .filter((campaign) => campaign.amountSantim > 0),
        lifecycle: {
          draft: draftCampaigns,
          live: liveCampaigns,
          settling: settlingCampaigns,
          closed: closedCampaigns,
        },
        dailySeries: Array.from(buckets.values()),
      }}
    />
  );
}
