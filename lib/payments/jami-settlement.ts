// Shared idempotent JamiDev campaign deposit settlement used by both webhook and checkout-status polling.
import {
  BrandWalletTxType,
  CampaignFundingMode,
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
} from "@prisma/client";
import { revalidateTag } from "next/cache";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";
import { prisma } from "@/lib/prisma";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { enqueueTelegramCampaignBroadcast } from "@/lib/telegram/enqueue";

export interface SettleJamiOrderInput {
  campaignId: string;
  orderId: string;
  sessionId: string | null;
  amountSantim: number | null;
}

export interface SettleJamiOrderResult {
  duplicate: boolean;
  notFound?: boolean;
  unfundedIgnored?: boolean;
  amountMismatch?: boolean;
  publishedCampaignId: string | null;
}

/**
 * Idempotently records a paid JamiDev order against a campaign and transitions
 * the campaign to SUBMITTED or LIVE when eligible.
 */
export async function settleJamiCampaignOrder(
  input: SettleJamiOrderInput,
): Promise<SettleJamiOrderResult> {
  const { campaignId, orderId, sessionId, amountSantim } = input;

  const outcome = await prisma.$transaction(async (tx) => {
    const existingByOrder = await tx.ledgerEntry.findUnique({
      where: { jamiOrderId: orderId },
      select: { id: true },
    });
    if (existingByOrder) {
      return { duplicate: true, publishedCampaignId: null as string | null };
    }

    const campaign = await tx.campaign.findUnique({
      where: { id: campaignId },
      select: {
        id: true,
        brandId: true,
        fundingMode: true,
        status: true,
        reviewStatus: true,
        platformFeePercent: true,
        rightsConfirmedAt: true,
        budgetSantim: true,
        depositRefCode: true,
        endsAt: true,
      },
    });
    if (!campaign) {
      return { duplicate: false, notFound: true, publishedCampaignId: null as string | null };
    }

    if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
      return {
        duplicate: false,
        unfundedIgnored: true,
        publishedCampaignId: null as string | null,
      };
    }

    const priorEntries = await tx.ledgerEntry.findMany({
      where: {
        campaignId: campaign.id,
        entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
      },
      select: { entryType: true, amountSantim: true, jamiOrderId: true, jamiSessionId: true },
    });
    const duplicatePayment = priorEntries.some(
      (entry) =>
        (orderId && entry.jamiOrderId === orderId) ||
        (sessionId && entry.jamiSessionId === sessionId),
    );
    if (duplicatePayment) {
      return { duplicate: true, publishedCampaignId: null as string | null };
    }

    let alreadyFundedSantim = 0;
    for (const entry of priorEntries) {
      if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
        alreadyFundedSantim += entry.amountSantim;
      } else if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
        alreadyFundedSantim += Math.abs(entry.amountSantim);
      }
    }
    const remainingSantim = Math.max(0, campaign.budgetSantim - alreadyFundedSantim);
    if (remainingSantim <= 0) {
      return { duplicate: true, publishedCampaignId: null as string | null };
    }

    if (typeof amountSantim === "number" && amountSantim < remainingSantim) {
      return {
        duplicate: false,
        amountMismatch: true,
        publishedCampaignId: null as string | null,
      };
    }

    const paidSantim = typeof amountSantim === "number" ? amountSantim : remainingSantim;
    const excessSantim = Math.max(0, paidSantim - remainingSantim);

    if (remainingSantim > 0) {
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          depositRefCode: campaign.depositRefCode,
          jamiSessionId: sessionId,
          jamiOrderId: orderId,
          entryType: LedgerEntryType.BRAND_DEPOSIT,
          amountSantim: remainingSantim,
          note: `JamiDev checkout order ${orderId}`,
        },
      });
    }

    // If the brand paid more than the campaign budget, credit the excess to Brand Wallet.
    if (excessSantim > 0) {
      await tx.brandWalletTransaction.create({
        data: {
          brandId: campaign.brandId,
          campaignId: campaign.id,
          type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
          amountSantim: excessSantim,
          fundingMethod: "JAMI",
          note: `Excess JamiDev payment from order ${orderId} credited to Brand Wallet`,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: "SYSTEM",
          campaignId: campaign.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: excessSantim,
          note: `Excess JamiDev payment from order ${orderId} credited to Brand Wallet`,
        },
      });
    }

    if (
      campaign.status === CampaignStatus.DRAFT &&
      (campaign.reviewStatus === CampaignReviewStatus.DRAFT ||
        campaign.reviewStatus === CampaignReviewStatus.CHANGES_REQUESTED) &&
      campaign.rightsConfirmedAt
    ) {
      const liveFeePercent = await getBrandServiceFeePercent();
      const feeDecision = resolveCampaignFeeOnLockEvent(
        {
          status: campaign.status,
          reviewStatus: campaign.reviewStatus,
          hasExistingFunding: true,
          currentFeePercent: campaign.platformFeePercent,
        },
        liveFeePercent,
      );
      await tx.campaign.update({
        where: { id: campaign.id },
        data: {
          reviewStatus: CampaignReviewStatus.SUBMITTED,
          reviewNote: null,
          ...(feeDecision.didLockNow
            ? { platformFeePercent: feeDecision.platformFeePercent }
            : {}),
        },
      });
      return { duplicate: false, publishedCampaignId: null as string | null };
    }

    if (
      campaign.status === CampaignStatus.DRAFT &&
      campaign.reviewStatus === CampaignReviewStatus.APPROVED &&
      campaign.rightsConfirmedAt &&
      campaign.endsAt > new Date()
    ) {
      const updated = await tx.campaign.updateMany({
        where: {
          id: campaign.id,
          status: CampaignStatus.DRAFT,
          reviewStatus: CampaignReviewStatus.APPROVED,
        },
        data: { status: CampaignStatus.LIVE },
      });

      return {
        duplicate: false,
        publishedCampaignId: updated.count === 1 ? campaign.id : null,
      };
    }

    return { duplicate: false, publishedCampaignId: null as string | null };
  });

  if (outcome.publishedCampaignId) {
    revalidateTag("public-campaigns", "max");
    try {
      await enqueueTelegramCampaignBroadcast(outcome.publishedCampaignId);
    } catch {
      // Deposit and LIVE transition are already committed; do not fail caller.
    }
  }

  return outcome;
}

