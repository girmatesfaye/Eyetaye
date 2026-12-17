// Server-side Brand Wallet and leftover-budget immediate auto-credit services.

import "server-only";

import {
  BrandLeftoverResolution,
  BrandWalletTxType,
  CampaignFundingMode,
  LedgerEntryType,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  BrandFundingMethod,
  shouldAutoCreditLeftover,
} from "@/lib/brand/refunds-math";

export async function getBrandIdForUser(userId: string): Promise<string | null> {
  const membership = await prisma.brandMembership.findFirst({
    where: { userId, role: { in: ["OWNER", "MEMBER"] } },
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
  const creditFunding = await prisma.brandWalletTransaction.findFirst({
    where: { campaignId, type: BrandWalletTxType.DEBIT_TO_CAMPAIGN },
    select: { id: true },
  });
  if (creditFunding) {
    return "CREDIT";
  }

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

  const fundingMethod = await getCampaignFundingMethod(campaignId);
  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findFirst({
      where: { id: campaignId, brandId },
      select: {
        id: true,
        fundingMode: true,
        status: true,
        title: true,
        leftoverResolution: true,
      },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
      throw new Error("Community (Unfunded) campaigns have no leftover funds to transfer");
    }
    if (campaign.status !== "CLOSED") {
      throw new Error("Campaign must be closed before claiming leftover funds");
    }
    if (campaign.leftoverResolution !== null) {
      throw new Error("This campaign's leftover balance has already been resolved");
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

    const claimed = await tx.campaign.updateMany({
      where: { id: campaignId, leftoverResolution: null },
      data: { leftoverResolution: BrandLeftoverResolution.CREDITED_TO_WALLET },
    });
    if (claimed.count !== 1) {
      throw new Error("This campaign's leftover balance has already been resolved");
    }

    const walletTransaction = await tx.brandWalletTransaction.create({
      data: {
        brandId,
        campaignId,
        type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
        amountSantim: leftoverSantim,
        fundingMethod,
        note: `Leftover budget moved to Brand Credit from "${campaign.title}"`,
        actorId,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        brandId,
        actorId,
        campaignId,
        entryType: LedgerEntryType.BRAND_CREDIT,
        amountSantim: leftoverSantim,
        note: `Brand Credit issued from ${fundingMethod}-funded campaign leftover.`,
      },
    });
    return walletTransaction;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export interface AutoCreditedCampaign {
  id: string;
  brandId: string;
  title: string;
  amountSantim: number;
  fundingMethod: BrandFundingMethod;
}

export async function runAutoCreditFallbackSweep(): Promise<AutoCreditedCampaign[]> {
  const closedCampaigns = await prisma.campaign.findMany({
    where: {
      fundingMode: CampaignFundingMode.PREPAID,
      status: "CLOSED",
      closedAt: { not: null },
      leftoverResolution: null,
      walletTransactions: {
        none: {
          type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
        },
      },
    },
    select: { id: true, brandId: true, title: true, closedAt: true },
    take: 50,
  });

  const creditedCampaigns: AutoCreditedCampaign[] = [];
  for (const c of closedCampaigns) {
    const credited = await prisma.$transaction(async (tx) => {
      const current = await tx.campaign.findFirst({
        where: {
          id: c.id,
          fundingMode: CampaignFundingMode.PREPAID,
          status: "CLOSED",
          leftoverResolution: null,
          closedAt: { not: null },
          walletTransactions: {
            none: {
              type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
            },
          },
        },
        select: {
          id: true,
          brandId: true,
          title: true,
          closedAt: true,
          fundingMode: true,
        },
      });
      if (!current) return null;

      const alreadyCredited = await tx.brandWalletTransaction.findFirst({
        where: {
          campaignId: c.id,
          type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
        },
        select: { id: true },
      });
      if (!shouldAutoCreditLeftover({
        closedAt: current.closedAt,
        alreadyCredited: Boolean(alreadyCredited),
        fundingMode: current.fundingMode,
      })) return null;

      const refundAgg = await tx.ledgerEntry.aggregate({
        where: { campaignId: c.id, entryType: LedgerEntryType.BRAND_REFUND },
        _sum: { amountSantim: true },
      });
      const leftoverSantim = Math.abs(refundAgg._sum.amountSantim ?? 0);
      if (leftoverSantim <= 0) return null;

      const claimed = await tx.campaign.updateMany({
        where: { id: c.id, status: "CLOSED", leftoverResolution: null },
        data: { leftoverResolution: BrandLeftoverResolution.CREDITED_TO_WALLET },
      });
      if (claimed.count !== 1) return null;

      const walletFunding = await tx.brandWalletTransaction.findFirst({
        where: { campaignId: c.id, type: BrandWalletTxType.DEBIT_TO_CAMPAIGN },
        select: { id: true },
      });
      const deposit = await tx.ledgerEntry.findFirst({
        where: { campaignId: c.id, entryType: LedgerEntryType.BRAND_DEPOSIT },
        select: { jamiSessionId: true },
        orderBy: { createdAt: "desc" },
      });
      const fundingMethod: BrandFundingMethod = walletFunding
        ? "CREDIT"
        : deposit?.jamiSessionId
          ? "JAMI"
          : "BANK";
      await tx.brandWalletTransaction.create({
        data: {
          brandId: current.brandId,
          actorId: "SYSTEM",
          campaignId: current.id,
          type: BrandWalletTxType.AUTO_CREDIT_14D,
          amountSantim: leftoverSantim,
          fundingMethod,
          note: `Auto-credit from ended campaign "${current.title}"`,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: current.brandId,
          actorId: "SYSTEM",
          campaignId: current.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: leftoverSantim,
          note: `System auto-credit from ${fundingMethod}-funded campaign.`,
        },
      });
      return { ...current, amountSantim: leftoverSantim, fundingMethod };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (credited) creditedCampaigns.push(credited);
  }

  return creditedCampaigns;
}
