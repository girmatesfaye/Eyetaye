// Server-side Brand Wallet, leftover-budget credit, cash refund request, and 14-day auto-credit fallback services.

import "server-only";

import {
  BrandRefundStatus,
  BrandLeftoverResolution,
  BrandWalletTxType,
  LedgerEntryType,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  AUTO_CREDIT_FALLBACK_DAYS,
  BrandFundingMethod,
  calculateRefundBreakdown,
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
      select: { id: true, status: true, title: true, leftoverResolution: true },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.status !== "CLOSED") {
      throw new Error("Campaign must be closed before claiming leftover funds");
    }
    if (campaign.leftoverResolution !== null) {
      throw new Error("This campaign's leftover balance has already been resolved");
    }

    const existingRefund = await tx.brandRefundRequest.findFirst({
      where: { campaignId, status: { in: [BrandRefundStatus.PENDING, BrandRefundStatus.PAID] } },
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

export async function createBrandRefundRequest(params: {
  brandId: string;
  campaignId: string;
  actorId: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}) {
  const { brandId, campaignId, actorId, bankName, accountNumber, accountHolderName } = params;
  const detectedMethod = await getCampaignFundingMethod(campaignId);
  const fundingMethod: BrandFundingMethod = detectedMethod;

  return prisma.$transaction(async (tx) => {
    const campaign = await tx.campaign.findFirst({
      where: { id: campaignId, brandId },
      select: { id: true, status: true, title: true, leftoverResolution: true },
    });
    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.status !== "CLOSED") {
      throw new Error("Campaign must be closed before requesting a refund");
    }
    if (campaign.leftoverResolution !== null) {
      throw new Error("This campaign's leftover balance has already been resolved");
    }

    const existingRefund = await tx.brandRefundRequest.findFirst({
      where: { campaignId, status: { in: [BrandRefundStatus.PENDING, BrandRefundStatus.PAID] } },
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

    const claimed = await tx.campaign.updateMany({
      where: { id: campaignId, leftoverResolution: null },
      data: { leftoverResolution: BrandLeftoverResolution.REFUND_REQUESTED },
    });
    if (claimed.count !== 1) {
      throw new Error("This campaign's leftover balance has already been resolved");
    }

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
        requestedById: actorId,
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function createBrandWalletWithdrawalRequest(params: {
  brandId: string;
  actorId: string;
  amountSantim: number;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
}) {
  const { brandId, actorId, amountSantim, bankName, accountNumber, accountHolderName } = params;
  if (!Number.isSafeInteger(amountSantim) || amountSantim <= 0) {
    throw new Error("Withdrawal amount must be a positive whole number of santim");
  }

  return prisma.$transaction(async (tx) => {
    const balance = await tx.brandWalletTransaction.aggregate({
      where: { brandId },
      _sum: { amountSantim: true },
    });
    const availableSantim = balance._sum.amountSantim ?? 0;
    if (amountSantim > availableSantim) {
      throw new Error("Withdrawal amount exceeds your available Brand Credit");
    }

    const request = await tx.brandRefundRequest.create({
      data: {
        brandId,
        campaignId: null,
        fundingMethod: "CREDIT",
        grossSantim: amountSantim,
        feeSantim: 0,
        netSantim: amountSantim,
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolderName: accountHolderName.trim(),
        status: BrandRefundStatus.PENDING,
        requestedById: actorId,
      },
    });

    await tx.brandWalletTransaction.create({
      data: {
        brandId,
        type: BrandWalletTxType.DEBIT_REFUND_PAYOUT,
        amountSantim: -amountSantim,
        note: `Brand Credit reserved for bank withdrawal request ${request.id}`,
        actorId,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        brandId,
        actorId,
        brandRefundRequestId: request.id,
        entryType: LedgerEntryType.BRAND_CREDIT,
        amountSantim: -amountSantim,
        note: `Brand Credit reserved for bank withdrawal request ${request.id}`,
      },
    });

    return request;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function cancelBrandRefundRequest(params: {
  refundRequestId: string;
  adminId: string;
  adminNote: string;
}) {
  return prisma.$transaction(async (tx) => {
    const request = await tx.brandRefundRequest.findFirst({
      where: { id: params.refundRequestId, status: BrandRefundStatus.PENDING },
      select: {
        id: true,
        brandId: true,
        campaignId: true,
        fundingMethod: true,
        grossSantim: true,
        netSantim: true,
      },
    });
    if (!request) return null;

    const changed = await tx.brandRefundRequest.updateMany({
      where: { id: request.id, status: BrandRefundStatus.PENDING },
      data: {
        status: BrandRefundStatus.CANCELLED,
        adminNote: params.adminNote,
        processedById: params.adminId,
        processedAt: new Date(),
      },
    });
    if (changed.count !== 1) return null;

    if (request.campaignId) {
      await tx.campaign.updateMany({
        where: {
          id: request.campaignId,
          leftoverResolution: BrandLeftoverResolution.REFUND_REQUESTED,
        },
        data: { leftoverResolution: null },
      });
    } else if (request.fundingMethod === "CREDIT") {
      await tx.brandWalletTransaction.create({
        data: {
          brandId: request.brandId,
          type: BrandWalletTxType.CREDIT_REFUND_REVERSAL,
          amountSantim: request.grossSantim,
          note: `Brand Credit restored after refund request ${request.id} was cancelled.`,
          actorId: params.adminId,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: request.brandId,
          actorId: params.adminId,
          brandRefundRequestId: request.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: request.grossSantim,
          note: `Brand Credit restored after refund request cancellation: ${params.adminNote}`,
        },
      });
    }
    return request;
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
  const cutoff = new Date(Date.now() - AUTO_CREDIT_FALLBACK_DAYS * 24 * 60 * 60 * 1000);
  const closedCampaigns = await prisma.campaign.findMany({
    where: {
      status: "CLOSED",
      closedAt: { lte: cutoff },
      refundRequests: { none: { status: { in: [BrandRefundStatus.PENDING, BrandRefundStatus.PAID] } } },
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
          status: "CLOSED",
          leftoverResolution: null,
          closedAt: { lte: cutoff },
          refundRequests: { none: { status: { in: [BrandRefundStatus.PENDING, BrandRefundStatus.PAID] } } },
          walletTransactions: {
            none: {
              type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
            },
          },
        },
        select: { id: true, brandId: true, title: true, closedAt: true },
      });
      if (!current) return null;

      const alreadyCredited = await tx.brandWalletTransaction.findFirst({
        where: {
          campaignId: c.id,
          type: { in: [BrandWalletTxType.CREDIT_FROM_CAMPAIGN, BrandWalletTxType.AUTO_CREDIT_14D] },
        },
        select: { id: true },
      });
      const hasRefundRequest = await tx.brandRefundRequest.findFirst({
        where: { campaignId: c.id, status: { in: [BrandRefundStatus.PENDING, BrandRefundStatus.PAID] } },
        select: { id: true },
      });
      if (!shouldAutoCreditLeftover({
        closedAt: current.closedAt,
        now: new Date(),
        hasRefundRequest: Boolean(hasRefundRequest),
        alreadyCredited: Boolean(alreadyCredited),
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
          note: `14-day auto-credit from ended campaign "${current.title}"`,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId: current.brandId,
          actorId: "SYSTEM",
          campaignId: current.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: leftoverSantim,
          note: `14-day system auto-credit from ${fundingMethod}-funded campaign.`,
        },
      });
      return { ...current, amountSantim: leftoverSantim, fundingMethod };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (credited) creditedCampaigns.push(credited);
  }

  return creditedCampaigns;
}
