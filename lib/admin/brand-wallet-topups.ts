// Admin verification, clarification, and campaign launch for reusable wallet top-ups.
import "server-only";

import {
  BrandWalletTopUpStatus,
  BrandWalletTxType,
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getBankTransferInstructions } from "@/lib/brand/bank-instructions";
import { buildBankReceiptLookupUrl, VERIFICATION_METHODS } from "@/lib/brand/transfer-proof";
import { CampaignOperationError } from "@/lib/admin/campaigns";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";

export const reviewBrandWalletTopUpSchema = z.object({
  action: z.enum(["VERIFY", "NEEDS_CLARIFICATION", "REJECTED"]),
  verificationMethod: z.enum(VERIFICATION_METHODS.map((item) => item.value) as [string, ...string[]]).optional(),
  campaignDecision: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED"]).optional(),
  campaignNote: z.string().trim().max(1000).optional(),
}).strict().superRefine((value, context) => {
  if (value.action === "NEEDS_CLARIFICATION" && (value.campaignNote?.length ?? 0) < 3) {
    context.addIssue({ code: "custom", path: ["campaignNote"], message: "Add a short clarification note." });
  }
  if (value.action !== "VERIFY" && value.campaignDecision) {
    context.addIssue({ code: "custom", path: ["campaignDecision"], message: "Campaign decisions can only be combined with verification." });
  }
  if (value.campaignDecision === "CHANGES_REQUESTED" && (value.campaignNote?.length ?? 0) < 3) {
    context.addIssue({ code: "custom", path: ["campaignNote"], message: "Add a short campaign change request." });
  }
});

// Lists pending top-ups with the campaign brief needed for one-pass admin review.
export async function listAdminBrandWalletTopUps(campaignId?: string) {
  const receiverAccountNumber = getBankTransferInstructions().accountNumber;
  const rows = await prisma.brandWalletTopUp.findMany({
    where: {
      status: { in: [BrandWalletTopUpStatus.SUBMITTED, BrandWalletTopUpStatus.NEEDS_CLARIFICATION] },
      ...(campaignId ? { campaignId } : {}),
    },
    orderBy: { createdAt: "asc" },
    include: {
      brand: { select: { id: true, name: true } },
      campaign: {
        select: {
          id: true,
          title: true,
          brief: true,
          type: true,
          moderationMode: true,
          budgetSantim: true,
          cpmSantim: true,
          flatFeeSantim: true,
          minViews: true,
          capPerPostSantim: true,
          capPerCreatorSantim: true,
          maxSubsPerDay: true,
          platforms: true,
          categories: true,
          languages: true,
          assetsUrl: true,
          exampleVideoUrl: true,
          coverImageUrl: true,
          dosRules: true,
          dontsRules: true,
          requiresBioLink: true,
          bioLinkUrl: true,
          references: { orderBy: { position: "asc" }, select: { id: true, label: true, url: true, position: true } },
          rightsConfirmedAt: true,
          endsAt: true,
          status: true,
          reviewStatus: true,
        },
      },
    },
  });
  return rows.map((row) => ({
    ...row,
    bankReceiptLookupUrl:
      row.channel && row.bankTransactionId
        ? buildBankReceiptLookupUrl(row.channel, row.bankTransactionId, receiverAccountNumber)
        : null,
  }));
}

// Allocates a fully funded approved campaign from Brand Credit and moves it live atomically.
async function launchCampaignFromWallet(
  tx: Prisma.TransactionClient,
  campaignId: string,
  actorId: string,
) {
  const campaign = await tx.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign || campaign.reviewStatus !== CampaignReviewStatus.APPROVED) return null;
  if (campaign.status === CampaignStatus.LIVE) return campaign.id;
  if (campaign.status !== CampaignStatus.DRAFT) return null;
  if (!campaign.rightsConfirmedAt || campaign.endsAt <= new Date()) return null;

  const existingFunding = await tx.ledgerEntry.findFirst({
    where: {
      brandId: campaign.brandId,
      campaignId,
      OR: [
        { entryType: LedgerEntryType.BRAND_DEPOSIT, depositRefCode: campaign.depositRefCode, amountSantim: campaign.budgetSantim },
        { entryType: LedgerEntryType.BRAND_CREDIT, amountSantim: -campaign.budgetSantim },
      ],
    },
  });
  if (!existingFunding) {
    const balance = await tx.brandWalletTransaction.aggregate({
      where: { brandId: campaign.brandId },
      _sum: { amountSantim: true },
    });
    if ((balance._sum.amountSantim ?? 0) < campaign.budgetSantim) return null;

    await tx.brandWalletTransaction.create({
      data: {
        brandId: campaign.brandId,
        campaignId,
        type: BrandWalletTxType.DEBIT_TO_CAMPAIGN,
        amountSantim: -campaign.budgetSantim,
        fundingMethod: "CREDIT",
        note: `Campaign budget reserved: ${campaign.title}`,
        actorId,
      },
    });
    await tx.ledgerEntry.create({
      data: {
        brandId: campaign.brandId,
        actorId,
        campaignId,
        entryType: LedgerEntryType.BRAND_CREDIT,
        amountSantim: -campaign.budgetSantim,
        note: "Funded from verified Brand Credit",
      },
    });
  }

  const liveFeePercent = await getBrandServiceFeePercent();
  const feeDecision = resolveCampaignFeeOnLockEvent({
    status: campaign.status,
    reviewStatus: campaign.reviewStatus,
    hasExistingFunding: Boolean(existingFunding),
    currentFeePercent: campaign.platformFeePercent,
  }, liveFeePercent);
  const changed = await tx.campaign.updateMany({
    where: { id: campaignId, status: CampaignStatus.DRAFT, reviewStatus: CampaignReviewStatus.APPROVED },
    data: {
      status: CampaignStatus.LIVE,
      ...(feeDecision.didLockNow ? { platformFeePercent: feeDecision.platformFeePercent } : {}),
    },
  });
  if (changed.count !== 1) throw new CampaignOperationError("Campaign state changed. Reload and retry.", 409);
  return campaignId;
}

// Verifies one wallet top-up and optionally approves and launches its linked campaign.
export async function reviewAdminBrandWalletTopUp(
  topUpId: string,
  input: z.infer<typeof reviewBrandWalletTopUpSchema>,
  adminId: string,
) {
  return prisma.$transaction(async (tx) => {
    const topUp = await tx.brandWalletTopUp.findUnique({
      where: { id: topUpId },
      include: { campaign: true, walletTransaction: true },
    });
    if (!topUp) throw new CampaignOperationError("Wallet top-up not found.", 404);

    if (input.action !== "VERIFY") {
      if (topUp.status !== BrandWalletTopUpStatus.SUBMITTED && topUp.status !== BrandWalletTopUpStatus.NEEDS_CLARIFICATION) {
        throw new CampaignOperationError("Only submitted top-ups can be reviewed.", 409);
      }
      const status = input.action === "REJECTED" ? BrandWalletTopUpStatus.REJECTED : BrandWalletTopUpStatus.NEEDS_CLARIFICATION;
      const updated = await tx.brandWalletTopUp.update({
        where: { id: topUp.id },
        data: {
          status,
          adminNote: input.campaignNote?.trim() || null,
          reviewedById: adminId,
          reviewedAt: new Date(),
        },
      });
      return { topUp: updated, publishedCampaignId: null };
    }

    if (!topUp.bankTransactionId || !topUp.channel) {
      throw new CampaignOperationError("This top-up has no submitted bank transfer proof.", 409);
    }
    if (topUp.status !== BrandWalletTopUpStatus.SUBMITTED && topUp.status !== BrandWalletTopUpStatus.NEEDS_CLARIFICATION && topUp.status !== BrandWalletTopUpStatus.VERIFIED) {
      throw new CampaignOperationError("Only submitted top-ups can be verified.", 409);
    }
    if (input.campaignDecision && !topUp.campaign) {
      throw new CampaignOperationError("This top-up is not linked to a campaign.", 400);
    }

    let updatedStatus = topUp.status;
    if (topUp.status !== BrandWalletTopUpStatus.VERIFIED) {
      await tx.brandWalletTopUp.update({
        where: { id: topUp.id },
        data: {
          status: BrandWalletTopUpStatus.VERIFIED,
          verificationMethod: input.verificationMethod ?? "MANUAL_CHECK",
          reviewedById: adminId,
          reviewedAt: new Date(),
          adminNote: null,
        },
      });
      updatedStatus = BrandWalletTopUpStatus.VERIFIED;
      await tx.brandWalletTransaction.create({
        data: {
          brandId: topUp.brandId,
          type: BrandWalletTxType.BANK_TOP_UP,
          amountSantim: topUp.amountSantim,
          fundingMethod: topUp.channel,
          topUpId: topUp.id,
          note: `Verified bank wallet top-up ${topUp.referenceCode} · ${topUp.bankTransactionId}`,
          actorId: adminId,
        },
      });
    }

    let publishedCampaignId: string | null = null;
    if (topUp.campaign && input.campaignDecision) {
      if (topUp.campaign.status !== CampaignStatus.DRAFT) {
        throw new CampaignOperationError("Only an unpublished campaign can be decided with a wallet top-up.", 409);
      }
      await tx.campaign.update({
        where: { id: topUp.campaign.id },
        data: {
          reviewStatus: input.campaignDecision,
          reviewNote: input.campaignNote?.trim() || null,
          reviewedAt: new Date(),
          reviewedById: adminId,
        },
      });
      if (input.campaignDecision === "APPROVED") {
        publishedCampaignId = await launchCampaignFromWallet(tx, topUp.campaign.id, adminId);
      }
    } else if (topUp.campaign?.reviewStatus === CampaignReviewStatus.APPROVED) {
      publishedCampaignId = await launchCampaignFromWallet(tx, topUp.campaign.id, adminId);
    }

    return { topUp: { ...topUp, status: updatedStatus }, publishedCampaignId };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
