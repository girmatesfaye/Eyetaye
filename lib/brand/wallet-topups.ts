// Server-side creation and proof submission for reusable Brand Credit top-ups.
import "server-only";

import { randomBytes } from "node:crypto";
import { BrandWalletTopUpStatus, CampaignReviewStatus, CampaignStatus, LedgerEntryType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getBrandIdForUser, getBrandWalletBalance } from "@/lib/brand/refunds";
import { normalizeBankTransactionId, TRANSFER_CHANNELS, isSafeHttpUrl } from "@/lib/brand/transfer-proof";

const channels = z.enum(TRANSFER_CHANNELS.map((item) => item.value) as [string, ...string[]]);

// Validates a reusable wallet top-up amount and optional campaign association.
export const createBrandWalletTopUpSchema = z.object({
  amountSantim: z.number().int().positive(),
  campaignId: z.string().min(1).optional(),
}).strict();

// Validates the unique bank transfer evidence submitted for a wallet top-up.
export const submitBrandWalletTopUpProofSchema = z.object({
  channel: channels,
  bankTransactionId: z.string().trim().min(4).max(80),
  receiptUrl: z.union([z.url(), z.literal("")]).nullable().optional(),
  senderName: z.string().trim().max(120).nullable().optional(),
}).strict();

export class BrandWalletTopUpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "BrandWalletTopUpError";
  }
}

// Lists a brand's pending and historical wallet top-ups without exposing other workspaces.
export async function listBrandWalletTopUps(userId: string, campaignId?: string) {
  const brandId = await getBrandIdForUser(userId);
  if (!brandId) throw new BrandWalletTopUpError("Brand workspace not found.", 403);
  return prisma.brandWalletTopUp.findMany({
    where: { brandId, ...(campaignId ? { campaignId } : {}) },
    orderBy: { createdAt: "desc" },
    take: 30,
    select: {
      id: true,
      campaignId: true,
      amountSantim: true,
      referenceCode: true,
      bankTransactionId: true,
      channel: true,
      receiptUrl: true,
      senderName: true,
      status: true,
      adminNote: true,
      verificationMethod: true,
      reviewedAt: true,
      createdAt: true,
      campaign: { select: { id: true, title: true } },
    },
  });
}

// Creates a pending top-up request without changing the spendable wallet balance.
export async function createBrandWalletTopUp(
  userId: string,
  input: z.infer<typeof createBrandWalletTopUpSchema>,
) {
  const brandId = await getBrandIdForUser(userId);
  if (!brandId) throw new BrandWalletTopUpError("Brand workspace not found.", 403);
  const balanceSantim = await getBrandWalletBalance(brandId);

  if (input.campaignId) {
    const campaign = await prisma.campaign.findFirst({
      where: { id: input.campaignId, brandId },
      select: {
        id: true,
        budgetSantim: true,
        status: true,
        reviewStatus: true,
        ledgerEntries: {
          where: { entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] } },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!campaign) throw new BrandWalletTopUpError("Campaign not found.", 404);
    if (campaign.status !== CampaignStatus.DRAFT || campaign.reviewStatus === CampaignReviewStatus.REJECTED) {
      throw new BrandWalletTopUpError("Only an unpublished campaign can be linked to a top-up.", 409);
    }
    if (campaign.ledgerEntries.length > 0 || input.amountSantim + balanceSantim < campaign.budgetSantim) {
      throw new BrandWalletTopUpError("Top-up amount plus available Brand Credit must cover the campaign budget.", 400);
    }
  }

  const existing = await prisma.brandWalletTopUp.findFirst({
    where: {
      brandId,
      campaignId: input.campaignId ?? null,
      status: { in: [BrandWalletTopUpStatus.AWAITING_TRANSFER, BrandWalletTopUpStatus.SUBMITTED, BrandWalletTopUpStatus.NEEDS_CLARIFICATION] },
    },
  });
  if (existing) return existing;

  return prisma.brandWalletTopUp.create({
    data: {
      brandId,
      campaignId: input.campaignId ?? null,
      requestedById: userId,
      amountSantim: input.amountSantim,
      referenceCode: `KLP-W-${randomBytes(5).toString("hex").toUpperCase()}`,
    },
  });
}

// Submits a transaction ID and optional receipt while claiming the ID globally.
export async function submitBrandWalletTopUpProof(
  userId: string,
  topUpId: string,
  input: z.infer<typeof submitBrandWalletTopUpProofSchema>,
) {
  const brandId = await getBrandIdForUser(userId);
  if (!brandId) throw new BrandWalletTopUpError("Brand workspace not found.", 403);
  const bankTransactionId = normalizeBankTransactionId(input.bankTransactionId);
  if (bankTransactionId.length < 4) {
    throw new BrandWalletTopUpError("Enter a valid bank transaction or FT reference ID.", 400);
  }
  const receiptUrl = input.receiptUrl?.trim() || null;
  if (receiptUrl && !isSafeHttpUrl(receiptUrl)) {
    throw new BrandWalletTopUpError("Receipt link must use HTTP or HTTPS.", 400);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const topUp = await tx.brandWalletTopUp.findFirst({
        where: { id: topUpId, brandId },
        select: { id: true, status: true, bankTransactionId: true },
      });
      if (!topUp) throw new BrandWalletTopUpError("Top-up request not found.", 404);
      if (topUp.status !== BrandWalletTopUpStatus.AWAITING_TRANSFER && topUp.status !== BrandWalletTopUpStatus.NEEDS_CLARIFICATION && topUp.status !== BrandWalletTopUpStatus.REJECTED) {
        throw new BrandWalletTopUpError("This top-up can no longer be changed.", 409);
      }

      // Claim IDs in one shared table so campaign proofs and wallet top-ups cannot reuse them.
      const [claim, legacyProof] = await Promise.all([
        tx.bankTransactionClaim.findUnique({ where: { bankTransactionId } }),
        tx.manualTransferProof.findUnique({ where: { bankTransactionId }, select: { id: true } }),
      ]);
      if ((claim && topUp.bankTransactionId !== bankTransactionId) || legacyProof) {
        throw new BrandWalletTopUpError("This bank transaction ID has already been submitted.", 409);
      }
      if (!claim) await tx.bankTransactionClaim.create({ data: { bankTransactionId } });

      return tx.brandWalletTopUp.update({
        where: { id: topUp.id },
        data: {
          bankTransactionId,
          channel: input.channel,
          receiptUrl,
          senderName: input.senderName?.trim() || null,
          status: BrandWalletTopUpStatus.SUBMITTED,
          adminNote: null,
          reviewedAt: null,
          reviewedById: null,
          verificationMethod: null,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof BrandWalletTopUpError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new BrandWalletTopUpError("This bank transaction ID has already been submitted.", 409);
    }
    throw error;
  }
}
