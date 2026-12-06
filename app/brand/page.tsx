// Brand workspace overview page loading real DB campaigns, 30-day submission/spend series, platform mix, and top clips.
import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { formatEtb } from "@/lib/utils";
import { listBrandCampaigns } from "@/lib/brand/campaigns";
import {
  BrandOverviewDashboard,
  type BrandDailyPoint,
  type BrandPlatformStat,
  type BrandTopClip,
} from "@/components/brand/brand-overview-dashboard";

export const instant = false;

function formatDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatDayLabel(date: Date): string {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export default async function BrandWorkspacePage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const membership = await prisma.brandMembership.findFirst({
    where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } },
    include: { brand: true },
  });
  if (!membership) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-surface-border bg-surface p-8 text-center">
        <h1 className="text-xl font-bold text-copy-primary">No brand workspace found</h1>
        <p className="mt-2 text-sm text-copy-secondary">
          Your account has the BRAND role, but no BrandMembership record exists in the database for user{" "}
          <code className="font-mono text-xs">{session.userId}</code>.
        </p>
      </div>
    );
  }

  const campaigns = await listBrandCampaigns(session.userId);
  const leftoverCampaigns = campaigns.filter(
    (campaign) => campaign.status === "CLOSED" && (campaign.brandRefundSantim ?? 0) > 0,
  );
  const leftoverCampaignIds = leftoverCampaigns.map((campaign) => campaign.id);
  const [refundRequests, walletCredits] = leftoverCampaignIds.length > 0
    ? await Promise.all([
        prisma.brandRefundRequest.findMany({
          where: {
            campaignId: { in: leftoverCampaignIds },
            status: { in: ["PENDING", "PAID"] },
          },
          select: { campaignId: true },
        }),
        prisma.brandWalletTransaction.findMany({
          where: {
            campaignId: { in: leftoverCampaignIds },
            type: { in: ["CREDIT_FROM_CAMPAIGN", "AUTO_CREDIT_14D"] },
          },
          select: { campaignId: true },
        }),
      ])
    : [[], []];
  const actionedCampaignIds = new Set([
    ...refundRequests.map((request) => request.campaignId),
    ...walletCredits.map((transaction) => transaction.campaignId),
  ]);
  const unclaimedLeftovers = leftoverCampaigns.filter(
    (campaign) => !actionedCampaignIds.has(campaign.id),
  );
  const campaignIds = campaigns.map((c) => c.id);
  const titleById = new Map(campaigns.map((c) => [c.id, c.title]));

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setUTCHours(0, 0, 0, 0);
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);

  const buckets = new Map<string, BrandDailyPoint>();
  for (let i = 0; i < 30; i += 1) {
    const day = new Date(thirtyDaysAgo);
    day.setUTCDate(thirtyDaysAgo.getUTCDate() + i);
    const key = formatDayKey(day);
    buckets.set(key, {
      date: key,
      label: formatDayLabel(day),
      clipsSubmitted: 0,
      verifiedViews: 0,
      spendSantim: 0,
    });
  }

  let platformStats: BrandPlatformStat[] = [];
  let topClips: BrandTopClip[] = [];

  if (campaignIds.length > 0) {
    const [recentSubs, recentLedger, groupedPlatforms, approvedSubs] = await Promise.all([
      prisma.submission.findMany({
        where: {
          campaignId: { in: campaignIds },
          submittedAt: { gte: thirtyDaysAgo },
        },
        select: {
          submittedAt: true,
          status: true,
          baselineViews: true,
          finalViews: true,
        },
      }),
      prisma.ledgerEntry.findMany({
        where: {
          campaignId: { in: campaignIds },
          createdAt: { gte: thirtyDaysAgo },
          entryType: { in: ["CREATOR_EARNING", "PLATFORM_FEE"] },
        },
        select: {
          createdAt: true,
          amountSantim: true,
        },
      }),
      prisma.submission.groupBy({
        by: ["platform"],
        where: {
          campaignId: { in: campaignIds },
          status: { in: ["APPROVED", "SETTLED"] },
        },
        _count: { _all: true },
        _sum: {
          finalViews: true,
          baselineViews: true,
          payoutSantim: true,
        },
      }),
      prisma.submission.findMany({
        where: {
          campaignId: { in: campaignIds },
          status: { in: ["APPROVED", "SETTLED"] },
        },
        orderBy: [{ finalViews: "desc" }],
        take: 15,
        select: {
          id: true,
          campaignId: true,
          platform: true,
          postUrl: true,
          baselineViews: true,
          finalViews: true,
          payoutSantim: true,
          status: true,
        },
      }),
    ]);

    for (const sub of recentSubs) {
      const bucket = buckets.get(formatDayKey(sub.submittedAt));
      if (!bucket) continue;
      bucket.clipsSubmitted += 1;
      if (sub.status === "APPROVED" || sub.status === "SETTLED") {
        const gained = Math.max(0, (sub.finalViews ?? 0) - (sub.baselineViews ?? 0));
        bucket.verifiedViews += gained;
      }
    }

    for (const entry of recentLedger) {
      const bucket = buckets.get(formatDayKey(entry.createdAt));
      if (!bucket) continue;
      bucket.spendSantim += Math.max(0, entry.amountSantim);
    }

    platformStats = groupedPlatforms.map((row) => ({
      platform: row.platform,
      clips: row._count._all,
      views: Math.max(0, (row._sum.finalViews ?? 0) - (row._sum.baselineViews ?? 0)),
      payoutSantim: row._sum.payoutSantim ?? 0,
    }));

    topClips = approvedSubs
      .map((sub) => ({
        id: sub.id,
        campaignId: sub.campaignId,
        campaignTitle: titleById.get(sub.campaignId) ?? "Campaign",
        platform: sub.platform,
        postUrl: sub.postUrl,
        views: Math.max(0, (sub.finalViews ?? 0) - (sub.baselineViews ?? 0)),
        payoutSantim: sub.payoutSantim ?? 0,
        status: sub.status,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 5);
  }

  return (
    <>
      {unclaimedLeftovers.length > 0 && (
        <section aria-label="Unclaimed campaign balances" className="mb-8 border-y border-state-warning/40 bg-state-warning/10 px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-copy-primary">Campaign balances need your choice</h2>
              <p className="mt-1 text-xs text-copy-secondary">
                Keep the full amount as Brand Credit or request a manual bank refund.
              </p>
            </div>
            <Link href="/brand/wallet" className="text-xs font-semibold text-brand hover:underline">
              Open Brand Wallet
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-surface-border">
            {unclaimedLeftovers.map((campaign) => (
              <li key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="min-w-0 truncate text-sm font-medium text-copy-primary">{campaign.title}</span>
                <span className="flex items-center gap-3 text-sm">
                  <strong className="font-mono tabular-nums">{formatEtb(campaign.brandRefundSantim ?? 0)}</strong>
                  <Link href={`/brand/campaigns/${campaign.id}`} className="font-semibold text-brand hover:underline">
                    Choose
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <BrandOverviewDashboard
        brandName={membership.brand.name}
        campaigns={campaigns.map((c) => ({
          id: c.id,
          title: c.title,
          type: c.type,
          stage: c.stage,
          budgetSantim: c.budgetSantim,
          spentSantim: c.spentSantim,
          verifiedFundingSantim: c.verifiedFundingSantim,
          verifiedViews: c.verifiedViews,
        }))}
        dailySeries={Array.from(buckets.values())}
        platformStats={platformStats}
        topClips={topClips}
      />
    </>
  );
}
