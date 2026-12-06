// Server-side Brand Wallet, leftover-budget credit, cash refund request, and 14-day auto-credit fallback services.

import "server-only";

import { BrandRefundStatus, BrandWalletTxType, LedgerEntryType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";
import {
  AUTO_CREDIT_FALLBACK_DAYS,
  BrandFundingMethod,
  calculateRefundBreakdown,
} from "@/lib/brand/refunds-math";

export async function getBrandIdForUser(userId: string): Promise<string | null> {
  const membership = await prisma.brandMembership.findFirst({
    where: { userId },
    select: { brandId: true },
  });
  return membership?.brandId ?? null;
}

export async function getBrandWalletBalance(brandId: string): Promise<number> {
  const agg = await prisma.brandWalletTransaction.aggregate({
    where: { brandId },
    _sum: { amountSantim: true },
  });
  return Math.max(0, agg._sum.amountSantim ?? 0);
}

export async function getCampaignFundingMethod(
  campaignId: string,
): Promise<BrandFundingMethod> {
  const deposit = await prisma.ledgerEntry.findFirst({
    where: { campaignId, entryType: LedgerEntryType.BRAND_DEPOSIT },
    select: { jamiSessionId: true },
    orderBy: { createdAt: "desc" },
  });
  if (deposit?.jamiSessionId) {
    return "JAMI";
  }
  return "BANK";
}

export async function getCampaignLeftoverSantim(campaignId: string): Promise<number> {
  const agg = await prisma.ledgerEntry.aggregate({
    where: { campaignId, entryType: LedgerEntryType.BRAND_REFUND },
    _sum: { amountSantim: true },
  });
  return Math.abs(agg._sum.amountSantim ?? 0);
}

export async function moveCampaignLeftoverToWallet(params: {
  brandId: string;
  campaignId: string;
  actorId: string;
}) {
  const { brandId, campaignId, actorId } = params;

  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findFirst({
      where: { id: campaignId, brandId },
      select: { id: true, status: true, title: true },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.status !== "CLOSED") {
      throw new Error("Campaign must be closed before claiming leftover funds");
    }

    const existingRefund = await tx.brandRefundRequest.findUnique({
      where: { campaignId },
      select: { id: true },
    });
    if (existingRefund) {
      throw new Error("A cash refund request already exists for this campaign");
    }

    const existingCredit = await tx.brandWalletTransaction.findFirst({
      where: { campaignId, type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] } },
      select: { id: true },
    });
    if (existingCredit) {
      throw new Error("Leftover funds have already been moved to Brand Credit");
    }

    const refundAgg = await tx.ledgerEntry.aggregate({
      where: { campaignId, entryType: LedgerEntryType.BRAND_REFUND },
      _sum: { amountSantim: true },
    });
    const leftoverSantim = Math.abs(refundAgg._sum.amountSantim ?? 0);
    if (leftoverSantim <= 0) {
      throw new Error("No leftover funds available for this campaign");
    }

    return tx.brandWalletTransaction.create({
      data: {
        brandId,
        campaignId,
        type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
        amountSantim: leftoverSantim,
        note: `Leftover budget moved to Brand Credit from "${campaign.title}"`,
        actorId,
      },
    });
  });
}

export async function createBrandRefundRequest(params: {
  brandId: string;
  campaignId: string;
  actorId: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}) {
  const { brandId, campaignId, actorId, bankName, accountNumber, accountHolderName } = params;
  const jamiEnabled = await isFeatureEnabled(SYSCODES.JAMI_BRAND_CHECKOUT_ENABLED);
  const detectedMethod = await getCampaignFundingMethod(campaignId);
  const fundingMethod: BrandFundingMethod =
    detectedMethod === "JAMI" && jamiEnabled ? "JAMI" : detectedMethod;

  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findFirst({
      where: { id: campaignId, brandId },
      select: { id: true, status: true, title: true },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.status !== "CLOSED") {
      throw new Error("Campaign must be closed before requesting a refund");
    }

    const existingRefund = await tx.brandRefundRequest.findUnique({
      where: { campaignId },
      select: { id: true },
    });
    if (existingRefund) {
      throw new Error("A refund request already exists for this campaign");
    }

    const existingCredit = await tx.brandWalletTransaction.findFirst({
      where: { campaignId, type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] } },
      select: { id: true },
    });
    if (existingCredit) {
      throw new Error("Leftover funds were already moved to Brand Credit");
    }

    const refundAgg = await tx.ledgerEntry.aggregate({
      where: { campaignId, entryType: LedgerEntryType.BRAND_REFUND },
      _sum: { amountSantim: true },
    });
    const grossSantim = Math.abs(refundAgg._sum.amountSantim ?? 0);
    if (grossSantim <= 0) {
      throw new Error("No leftover funds available to refund");
    }

    const breakdown = calculateRefundBreakdown(grossSantim, fundingMethod);

    return tx.brandRefundRequest.create({
      data: {
        brandId,
        campaignId,
        fundingMethod,
        grossSantim: breakdown.grossSantim,
        feeSantim: breakdown.feeSantim,
        netSantim: breakdown.netSantim,
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim(),
        status: BrandRefundStatus.PENDING,
        adminNote: `Requested by user ${actorId}`,
      },
    });
  });
}

export async function runAutoCreditFallbackSweep(): Promise<number> {
  const cutoff = new Date(Date.now() - AUTO_CREDIT_FALLBACK_DAYS * 24 * 60 * 60 * 1000);
  const closedCampaigns = await prisma.campaign.findMany({
    where: {
      status: "CLOSED",
      endsAt: { lte: cutoff },
      refundRequests: { none: {} },
      walletTransactions: {
        none: {
          type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
        },
      },
    },
    select: { id: true, brandId: true, title: true },
    take: 50,
  });

  let creditedCount = 0;
  for (const c of closedCampaigns) {
    const leftover = await getCampaignLeftoverSantim(c.id);
    if (leftover <= 0) continue;

    await prisma.brandWalletTransaction.create({
      data: {
        brandId: c.brandId,
        campaignId: c.id,
        type: BrandWalletTxType.AUTO_CREDIT_14D,
        amountSantim: leftover,
        note: `14-day auto-credit from ended campaign "${c.title}"`,
        actorId: "SYSTEM",
      },
    });
    creditedCount += 1;
  }

  return creditedCount;
}
