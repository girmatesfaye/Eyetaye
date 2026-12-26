// Campaign settlement job calculating final payouts, ledger entries, and first-settlement referral bonuses.
import type { SocialAccount } from "@prisma/client";
import { computeCampaignSettlement } from "../../lib/ledger/settlement";
import { prisma } from "../../lib/prisma";
import type { SettleCampaignPayload } from "../../lib/queue";
import { creditReferralBonusIfEligible } from "../../lib/referrals";
import { socialStatsClients } from "../../lib/social/clients";
import {
  notifyAdminCampaignLeftover,
  notifyBrandLeftoverAvailable,
  notifyCampaignSettled,
  notifyUnfundedCampaignSettled,
} from "../../lib/telegram/notify";
import type { PgBoss } from "pg-boss";

const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;

async function ensureFreshSocialAccount(account: SocialAccount): Promise<SocialAccount> {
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

export async function runCampaignSettlementSweep(boss: PgBoss): Promise<number> {
  const now = new Date();
  const candidates = await prisma.campaign.findMany({
    where: {
      OR: [
        { status: "LIVE", endsAt: { lte: now } },
        { status: "SETTLING" },
      ],
    },
    select: { id: true, status: true },
  });

  let enqueued = 0;
  for (const campaign of candidates) {
    if (campaign.status === "LIVE") {
      const claimed = await prisma.campaign.updateMany({
        where: { id: campaign.id, status: "LIVE" },
        data: { status: "SETTLING", closeReason: "SCHEDULED" },
      });
      if (claimed.count === 0) continue;
    }

    await boss.send("settle-campaign", { campaignId: campaign.id } satisfies SettleCampaignPayload);
    enqueued += 1;
  }

  return enqueued;
}

export async function runSettleCampaign(campaignId: string): Promise<void> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      brandId: true,
      title: true,
      status: true,
      fundingMode: true,
      budgetSantim: true,
      platformFeePercent: true,
      flatFeeSantim: true,
      cpmSantim: true,
      minViews: true,
      capPerPostSantim: true,
      capPerCreatorSantim: true,
      walletTransactions: {
        where: { type: "DEBIT_TO_CAMPAIGN" },
        select: { id: true },
      },
      ledgerEntries: {
        where: { entryType: "BRAND_DEPOSIT" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { jamiSessionId: true },
      },
    },
  });

  if (!campaign) {
    console.warn("[settlement] Campaign not found; skipping.", { campaignId });
    return;
  }

  if (campaign.status === "CLOSED") {
    return;
  }

  if (campaign.status !== "SETTLING" && campaign.status !== "LIVE") {
    console.warn("[settlement] Campaign is not in a settleable status; skipping.", {
      campaignId,
      status: campaign.status,
    });
    return;
  }

  const approvedSubmissions = await prisma.submission.findMany({
    where: {
      campaignId: campaign.id,
      status: "APPROVED",
    },
    orderBy: [{ approvedAt: "asc" }, { submittedAt: "asc" }, { id: "asc" }],
    include: {
      socialAccount: true,
      user: {
        select: {
          id: true,
          telegramChatId: true,
          alertsEnabled: true,
        },
      },
    },
  });

  const refreshedAccounts = new Map<string, SocialAccount>();
  const settlementInputs = [];

  for (const submission of approvedSubmissions) {
    let finalViews = submission.baselineViews ?? 0;
    let etSharePct = submission.etSharePct ?? null;

    try {
      let account = refreshedAccounts.get(submission.socialAccountId) ?? submission.socialAccount;
      if (!refreshedAccounts.has(submission.socialAccountId)) {
        account = await ensureFreshSocialAccount(account);
        refreshedAccounts.set(submission.socialAccountId, account);
      }

      const client = socialStatsClients[submission.platform];
      const postId = submission.platformPostId ?? client.parsePostId(submission.postUrl);
      if (postId) {
        const stats = await client.fetchPostStats(account, postId);
        finalViews = stats.views;
        etSharePct = stats.etSharePct;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown stats error";
      console.warn("[settlement] Failed to fetch final stats; falling back to baseline.", {
        campaignId: campaign.id,
        submissionId: submission.id,
        platform: submission.platform,
        error: message,
      });
    }

    settlementInputs.push({
      id: submission.id,
      userId: submission.userId,
      baselineViews: submission.baselineViews,
      finalViews,
      etSharePct,
      approvedAt: submission.approvedAt,
      submittedAt: submission.submittedAt,
    });
  }

  const isUnfunded = campaign.fundingMode === "UNFUNDED";
  const settlement = isUnfunded
    ? {
        submissions: settlementInputs.map((item) => ({
          id: item.id,
          userId: item.userId,
          finalViews: item.finalViews,
          etSharePct: item.etSharePct,
          countableViews: Math.max(0, item.finalViews - (item.baselineViews ?? 0)),
          payoutSantim: 0,
        })),
        totalSpentSantim: 0,
        platformFeeSantim: 0,
        brandRefundSantim: 0,
      }
    : computeCampaignSettlement(campaign, settlementInputs);

  const fundingMethod = campaign.walletTransactions.length > 0
    ? "CREDIT"
    : campaign.ledgerEntries[0]?.jamiSessionId
      ? "JAMI"
      : "BANK";

  const committed = await prisma.$transaction(async (tx) => {
    const settledAt = new Date();
    const lockResult = await tx.campaign.updateMany({
      where: {
        id: campaign.id,
        status: { in: ["LIVE", "SETTLING"] },
      },
      data: {
        status: "CLOSED",
        spentSantim: settlement.totalSpentSantim,
        closedAt: settledAt,
        ...(settlement.brandRefundSantim > 0
          ? { leftoverResolution: "CREDITED_TO_WALLET" as const }
          : {}),
      },
    });

    if (lockResult.count === 0) {
      return false;
    }

    for (const item of settlement.submissions) {
      await tx.submission.update({
        where: { id: item.id },
        data: {
          finalViews: item.finalViews,
          etSharePct: item.etSharePct,
          payoutSantim: item.payoutSantim,
          status: "SETTLED",
          settledAt,
        },
      });
    }

    const earningEntries = settlement.submissions
      .filter((item) => item.payoutSantim > 0)
      .map((item) => ({
        brandId: campaign.brandId,
        actorId: "SYSTEM",
        campaignId: campaign.id,
        userId: item.userId,
        submissionId: item.id,
        entryType: "CREATOR_EARNING" as const,
        amountSantim: item.payoutSantim,
        note: `Campaign settlement payout (${item.countableViews.toLocaleString("en-US")} countable views).`,
      }));

    if (earningEntries.length > 0) {
      await tx.ledgerEntry.createMany({ data: earningEntries });
      for (const item of settlement.submissions) {
        if (item.payoutSantim > 0) {
          await creditReferralBonusIfEligible(tx, {
            referredUserId: item.userId,
            submissionId: item.id,
            campaignId: campaign.id,
          });
        }
      }
    }

    if (settlement.platformFeeSantim > 0) {
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          entryType: "PLATFORM_FEE",
          amountSantim: settlement.platformFeeSantim,
          note: `${campaign.platformFeePercent}% platform fee on settled creator payouts.`,
        },
      });
    }

    if (settlement.brandRefundSantim > 0) {
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          entryType: "BRAND_REFUND",
          amountSantim: -settlement.brandRefundSantim,
          note: "Unspent campaign budget returned to brand at close.",
        },
      });
      await tx.brandWalletTransaction.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          type: "CREDIT_FROM_CAMPAIGN",
          amountSantim: settlement.brandRefundSantim,
          fundingMethod,
          note: `Leftover budget auto-credited to Brand Credit from "${campaign.title}"`,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          entryType: "BRAND_CREDIT",
          amountSantim: settlement.brandRefundSantim,
          note: `Brand Credit auto-issued from ${fundingMethod}-funded campaign leftover.`,
        },
      });
    }

    return true;
  });

  if (!committed) {
    return;
  }

  if (isUnfunded) {
    const finalViewsByUserId = new Map<string, number>();
    for (const item of settlement.submissions) {
      finalViewsByUserId.set(item.userId, (finalViewsByUserId.get(item.userId) ?? 0) + item.finalViews);
    }
    const chatToViews = new Map<string, number>();
    for (const submission of approvedSubmissions) {
      if (submission.user.alertsEnabled && submission.user.telegramChatId) {
        chatToViews.set(
          submission.user.telegramChatId,
          finalViewsByUserId.get(submission.userId) ?? 0,
        );
      }
    }
    if (chatToViews.size > 0) {
      await Promise.allSettled(
        Array.from(chatToViews.entries()).map(([chatId, finalViews]) =>
          notifyUnfundedCampaignSettled(chatId, campaign.title, finalViews),
        ),
      );
    }
    return;
  }

  const earningUserIds = new Set(
    settlement.submissions.filter((item) => item.payoutSantim > 0).map((item) => item.userId),
  );
  const chatIds = new Set<string>();
  for (const submission of approvedSubmissions) {
    if (
      earningUserIds.has(submission.userId) &&
      submission.user.alertsEnabled &&
      submission.user.telegramChatId
    ) {
      chatIds.add(submission.user.telegramChatId);
    }
  }

  if (chatIds.size > 0) {
    await Promise.allSettled(
      Array.from(chatIds).map((chatId) => notifyCampaignSettled(chatId, campaign.title)),
    );
  }

  if (settlement.brandRefundSantim > 0) {
    await Promise.allSettled([
      notifyBrandLeftoverAvailable({
        brandId: campaign.brandId,
        campaignId: campaign.id,
        campaignTitle: campaign.title,
        amountSantim: settlement.brandRefundSantim,
        fundingMethod,
        autoCredited: true,
      }),
      notifyAdminCampaignLeftover({
        campaignTitle: campaign.title,
        amountSantim: settlement.brandRefundSantim,
        fundingMethod,
        autoCredited: true,
      }),
    ]);
  }
}

