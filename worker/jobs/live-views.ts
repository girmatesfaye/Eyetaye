// Background pg-boss job that refreshes live verified view counts for approved clips and sends milestone alerts.
import type { SocialAccount } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { socialStatsClients } from "../../lib/social/clients";
import { notifyLowCampaignBudget, notifyMinViewsReached } from "../../lib/telegram/notify";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

async function ensureFreshAccount(account: SocialAccount): Promise<SocialAccount> {
  const isExpiring =
    account.tokenExpiresAt !== null &&
    account.tokenExpiresAt.getTime() <= Date.now() + TOKEN_REFRESH_BUFFER_MS;

  if (!isExpiring || !account.refreshTokenEnc) {
    return account;
  }

  const client = socialStatsClients[account.platform];
  await client.refreshAccessToken(account);
  return prisma.socialAccount.findUniqueOrThrow({ where: { id: account.id } });
}

export async function runLiveSubmissionViewsSync(): Promise<number> {
  const submissions = await prisma.submission.findMany({
    where: {
      status: "APPROVED",
      campaign: { status: "LIVE", endsAt: { gt: new Date() } },
    },
    take: 200,
    orderBy: [{ latestViewsAt: "asc" }, { submittedAt: "asc" }],
    include: {
      socialAccount: true,
      campaign: {
        select: {
          id: true,
          title: true,
          fundingMode: true,
          minViews: true,
          budgetSantim: true,
          spentSantim: true,
          lowBudgetAlertedAt: true,
        },
      },
      user: {
        select: {
          telegramChatId: true,
          alertsEnabled: true,
          campaignAlertsEnabled: true,
        },
      },
    },
  });

  const refreshedAccounts = new Map<string, SocialAccount>();
  let updated = 0;

  for (const submission of submissions) {
    try {
      let account = refreshedAccounts.get(submission.socialAccountId) ?? submission.socialAccount;
      if (!refreshedAccounts.has(submission.socialAccountId)) {
        account = await ensureFreshAccount(account);
        refreshedAccounts.set(submission.socialAccountId, account);
      }

      const client = socialStatsClients[submission.platform];
      const postId = submission.platformPostId ?? client.parsePostId(submission.postUrl);
      if (!postId) continue;

      const stats = await client.fetchPostStats(account, postId);
      const reachedMin = stats.views >= submission.campaign.minViews;
      const shouldNotifyMin =
        reachedMin &&
        submission.minViewsNotifiedAt === null &&
        submission.user.alertsEnabled &&
        submission.user.campaignAlertsEnabled &&
        Boolean(submission.user.telegramChatId);

      await prisma.submission.update({
        where: { id: submission.id },
        data: {
          latestViews: stats.views,
          latestViewsAt: new Date(),
          ...(shouldNotifyMin ? { minViewsNotifiedAt: new Date() } : {}),
        },
      });

      if (shouldNotifyMin) {
        await notifyMinViewsReached(
          submission.user.telegramChatId,
          submission.campaign.title,
          submission.campaign.minViews,
          submission.campaign.fundingMode,
        );
      }

      updated += 1;
    } catch (error) {
      console.warn("[live-views] Failed to refresh submission views.", {
        submissionId: submission.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Send one-time 80% budget claimed alerts for live campaigns nearing exhaustion.
  const lowBudgetCampaigns = await prisma.campaign.findMany({
    where: {
      status: "LIVE",
      fundingMode: "PREPAID",
      endsAt: { gt: new Date() },
      lowBudgetAlertedAt: null,
    },
    select: {
      id: true,
      title: true,
      brief: true,
      coverImageUrl: true,
      fundingMode: true,
      perksSummary: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      budgetSantim: true,
      spentSantim: true,
      platforms: true,
      endsAt: true,
      brand: { select: { name: true } },
    },
  });

  for (const campaign of lowBudgetCampaigns) {
    if (campaign.budgetSantim <= 0) continue;
    const remainingPct = ((campaign.budgetSantim - campaign.spentSantim) / campaign.budgetSantim) * 100;
    if (remainingPct > 20) continue;

    const claimed = await prisma.campaign.updateMany({
      where: { id: campaign.id, lowBudgetAlertedAt: null },
      data: { lowBudgetAlertedAt: new Date() },
    });
    if (claimed.count === 0) continue;

    const recipients = await prisma.user.findMany({
      where: {
        role: "CREATOR",
        isBanned: false,
        alertsEnabled: true,
        campaignAlertsEnabled: true,
        telegramChatId: { not: null },
        ...(campaign.platforms.length > 0
          ? { socialAccounts: { some: { isActive: true, platform: { in: campaign.platforms } } } }
          : {}),
      },
      take: 100,
      select: { telegramChatId: true },
    });

    for (const recipient of recipients) {
      await notifyLowCampaignBudget(recipient.telegramChatId, campaign);
    }
  }

  return updated;
}

