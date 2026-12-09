import "server-only";

import { prisma } from "@/lib/prisma";
import {
  buildPublicCampaignReport,
  type PublicCampaignReport,
} from "@/lib/reports/public-report-math";

export async function getPublicCampaignReport(
  publicReportToken: string,
): Promise<PublicCampaignReport | null> {
  const token = publicReportToken.trim();
  if (!token || token.length > 128) {
    return null;
  }

  const campaign = await prisma.campaign.findUnique({
    where: { publicReportToken: token },
    select: {
      title: true,
      type: true,
      status: true,
      platforms: true,
      createdAt: true,
      endsAt: true,
      budgetSantim: true,
      spentSantim: true,
      platformFeePercent: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      minEtSharePct: true,
      brand: {
        select: {
          name: true,
          website: true,
        },
      },
      submissions: {
        where: {
          status: { in: ["APPROVED", "SETTLED"] },
        },
        select: {
          id: true,
          userId: true,
          platform: true,
          postUrl: true,
          status: true,
          baselineViews: true,
          finalViews: true,
          payoutSantim: true,
          approvedAt: true,
          submittedAt: true,
          socialAccount: {
            select: {
              handle: true,
            },
          },
        },
      },
      ledgerEntries: {
        where: {
          entryType: {
            in: ["CREATOR_EARNING", "PLATFORM_FEE", "BRAND_REFUND", "BRAND_DEPOSIT", "BRAND_CREDIT"],
          },
        },
        select: {
          entryType: true,
          amountSantim: true,
        },
      },
    },
  });

  if (!campaign) {
    return null;
  }

  return buildPublicCampaignReport({
    brandName: campaign.brand.name,
    brandWebsite: campaign.brand.website,
    title: campaign.title,
    type: campaign.type,
    status: campaign.status,
    platforms: campaign.platforms,
    createdAt: campaign.createdAt,
    endsAt: campaign.endsAt,
    budgetSantim: campaign.budgetSantim,
    spentSantim: campaign.spentSantim,
    platformFeePercent: campaign.platformFeePercent,
    cpmSantim: campaign.cpmSantim,
    flatFeeSantim: campaign.flatFeeSantim,
    minViews: campaign.minViews,
    minEtSharePct: campaign.minEtSharePct,
    submissions: campaign.submissions.map((s) => ({
      id: s.id,
      userId: s.userId,
      platform: s.platform,
      handle: s.socialAccount.handle,
      postUrl: s.postUrl,
      status: s.status,
      baselineViews: s.baselineViews,
      finalViews: s.finalViews,
      payoutSantim: s.payoutSantim,
      approvedAt: s.approvedAt,
      submittedAt: s.submittedAt,
    })),
    ledgerEntries: campaign.ledgerEntries,
  });
}

