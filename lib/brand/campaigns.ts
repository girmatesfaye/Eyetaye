import "server-only";

import { randomBytes } from "node:crypto";
import {
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
  // Enum for tracking brand-submitted manual transfer proof statuses.
  ManualTransferProofStatus,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  isCampaignFeeLocked,
  resolveCampaignFeeOnLockEvent,
} from "@/lib/campaigns/fee-lock";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { getBankTransferInstructions } from "@/lib/brand/bank-instructions";
import {
  campaignReferencesArraySchema,
  optionalBioLinkUrlSchema,
  resolveBioLinkPatch,
  resolveBioLinkState,
} from "@/lib/campaigns/references";
// Helpers for normalizing bank transaction IDs and validating supported Ethiopian transfer channels.
import {
  normalizeBankTransactionId,
  TRANSFER_CHANNELS,
} from "@/lib/brand/transfer-proof";
import {
  canBrandEditCampaign,
  canBrandSubmitCampaign,
  computeBrandCampaignFinancials,
  computeBrandSubmissionMetrics,
  deriveBrandCampaignStage,
} from "@/lib/brand/campaigns-math";

const campaignTypeSchema = z.enum(["CLIPPING", "MUSIC", "LOGO", "UGC"]);
const moderationModeSchema = z.enum(["MANUAL", "AUTO"]);
const platformSchema = z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"]);
const optionalUrlSchema = z.union([z.url(), z.literal("")]).nullable().optional();
const optionalExampleVideoUrlSchema = z
  .union([z.url({ protocol: /^https$/ }).max(2048), z.literal("")])
  .nullable()
  .optional();
const optionalCoverUrlSchema = z
  .union([z.url({ protocol: /^https$/ }), z.literal("")])
  .nullable()
  .optional();

// Validation schema for brand-submitted manual bank transfer proof details.
export const submitBrandTransferProofSchema = z
  .object({
    channel: z.enum(TRANSFER_CHANNELS.map((item) => item.value) as [string, ...string[]]),
    bankTransactionId: z
      .string()
      .trim()
      .min(4, "Enter a valid bank transaction or FT reference ID.")
      .max(80, "Transaction ID must be 80 characters or fewer."),
    receiptUrl: optionalUrlSchema,
    senderName: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

const brandCampaignFieldsSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
  brief: z.string().trim().min(10, "Brief must be at least 10 characters.").max(8000),
  assetsUrl: optionalUrlSchema,
  exampleVideoUrl: optionalExampleVideoUrlSchema,
  coverImageUrl: optionalCoverUrlSchema,
  type: campaignTypeSchema,
  moderationMode: moderationModeSchema.default("MANUAL"),
  budgetSantim: z.number().int().positive("Budget must be greater than 0 ETB."),
  cpmSantim: z.number().int().nonnegative().nullable(),
  flatFeeSantim: z.number().int().nonnegative(),
  minViews: z.number().int().positive("Minimum views must be at least 1."),
  capPerPostSantim: z.number().int().positive().nullable(),
  capPerCreatorSantim: z.number().int().positive().nullable(),
  maxSubsPerDay: z.number().int().positive().nullable(),
  categories: z.array(z.string().trim().min(1).max(50)).max(30),
  languages: z.array(z.string().trim().min(1).max(50)).max(30),
  platforms: z.array(platformSchema).max(3),
  dosRules: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  dontsRules: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  requiresBioLink: z.boolean().default(false),
  bioLinkUrl: optionalBioLinkUrlSchema,
  references: campaignReferencesArraySchema.default([]),
  endsAt: z.iso.datetime().transform((value) => new Date(value)),
});

export const createBrandCampaignSchema = brandCampaignFieldsSchema
  .extend({
    rightsConfirmed: z.boolean().default(false),
    useBrandCredit: z.boolean().default(false),
  })
  .strict();

export const updateBrandCampaignSchema = brandCampaignFieldsSchema
  .partial()
  .extend({
    rightsConfirmed: z.boolean().optional(),
  })
  .strict();

export const submitBrandCampaignSchema = z
  .object({
    rightsConfirmed: z.boolean().optional(),
  })
  .strict()
  .optional()
  .default({});

export class BrandOperationError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "BrandOperationError";
  }
}

export async function getAuthorizedBrandIds(userId: string): Promise<string[]> {
  const memberships = await prisma.brandMembership.findMany({
    where: {
      userId,
      role: { in: ["OWNER", "MEMBER"] },
    },
    orderBy: { createdAt: "asc" },
    select: { brandId: true },
  });
  return memberships.map((m) => m.brandId);
}

export async function requirePrimaryBrandId(userId: string): Promise<string> {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    throw new BrandOperationError("Active brand workspace membership required.", 403);
  }
  return brandIds[0];
}

function validatePricingAndSchedule(input: {
  budgetSantim: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  endsAt: Date;
}) {
  if ((input.cpmSantim ?? 0) <= 0 && input.flatFeeSantim <= 0) {
    throw new BrandOperationError(
      "Set a positive CPM rate or flat fee per approved post.",
      400,
    );
  }
  if (input.endsAt.getTime() <= Date.now()) {
    throw new BrandOperationError("Campaign end date must be in the future.", 400);
  }
}

export async function listBrandCampaigns(userId: string) {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    return [];
  }

  const campaigns = await prisma.campaign.findMany({
    where: { brandId: { in: brandIds } },
    orderBy: [{ createdAt: "desc" }],
    select: {
      id: true,
      brandId: true,
      title: true,
      type: true,
      status: true,
      reviewStatus: true,
      reviewNote: true,
      budgetSantim: true,
      spentSantim: true,
      platformFeePercent: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      platforms: true,
      depositRefCode: true,
      publicReportToken: true,
      rightsConfirmedAt: true,
      endsAt: true,
      createdAt: true,
      updatedAt: true,
      brand: {
        select: {
          id: true,
          name: true,
        },
      },
      submissions: {
        select: {
          userId: true,
          status: true,
          baselineViews: true,
          finalViews: true,
        },
      },
      ledgerEntries: {
        where: {
          entryType: {
            in: [
              LedgerEntryType.BRAND_DEPOSIT,
              LedgerEntryType.BRAND_CREDIT,
              LedgerEntryType.CREATOR_EARNING,
              LedgerEntryType.PLATFORM_FEE,
              LedgerEntryType.BRAND_REFUND,
            ],
          },
        },
        select: {
          entryType: true,
          amountSantim: true,
          depositRefCode: true,
        },
      },
    },
  });

  const liveFeePercent = await getBrandServiceFeePercent();

  return campaigns.map(({ submissions, ledgerEntries, ...campaign }) => {
    const financials = computeBrandCampaignFinancials(
      campaign.budgetSantim,
      campaign.depositRefCode,
      ledgerEntries,
      campaign.status,
    );
    const metrics = computeBrandSubmissionMetrics(submissions);
    const isFeeLocked = isCampaignFeeLocked({
      status: campaign.status,
      reviewStatus: campaign.reviewStatus,
      hasExistingFunding: financials.verifiedFundingSantim > 0,
    });

    return {
      ...campaign,
      platformFeePercent: isFeeLocked ? campaign.platformFeePercent : liveFeePercent,
      isFeeLocked,
      stage: deriveBrandCampaignStage(campaign.status, campaign.reviewStatus),
      verifiedFundingSantim: financials.verifiedFundingSantim,
      brandRefundSantim: financials.brandRefundSantim,
      depositVerified: financials.depositVerified,
      submissionCount: metrics.totalSubmissions,
      approvedSubmissions: metrics.approvedSubmissions,
      verifiedViews: metrics.verifiedViews,
      publicReportPath: `/report/${encodeURIComponent(campaign.publicReportToken)}`,
    };
  });
}

export async function createBrandCampaign(
  userId: string,
  input: z.infer<typeof createBrandCampaignSchema>,
) {
  const brandId = await requirePrimaryBrandId(userId);
  validatePricingAndSchedule({
    budgetSantim: input.budgetSantim,
    cpmSantim: input.cpmSantim,
    flatFeeSantim: input.flatFeeSantim,
    endsAt: input.endsAt,
  });

  const {
    rightsConfirmed,
    useBrandCredit,
    references,
    requiresBioLink,
    bioLinkUrl,
    ...fields
  } = input;
  const bioLink = resolveBioLinkState({ requiresBioLink, bioLinkUrl });
  if (!bioLink.ok) {
    throw new BrandOperationError(bioLink.error, 400);
  }
  const initialFeePercent = await getBrandServiceFeePercent();

  // Atomically validate and deduct Brand Credit when funding from wallet.
  const campaign = await prisma.$transaction(async (tx) => {
    if (useBrandCredit) {
      const agg = await tx.brandWalletTransaction.aggregate({
        where: { brandId },
        _sum: { amountSantim: true },
      });
      const balanceSantim = agg._sum.amountSantim ?? 0;
      if (balanceSantim < fields.budgetSantim) {
        throw new BrandOperationError(
          "Insufficient Brand Credit for this campaign budget. Lower the budget or use Bank Deposit.",
          400,
        );
      }
    }

    const created = await tx.campaign.create({
      data: {
        ...fields,
        assetsUrl: fields.assetsUrl || null,
        exampleVideoUrl: fields.exampleVideoUrl || null,
        coverImageUrl: fields.coverImageUrl || null,
        requiresBioLink: bioLink.requiresBioLink,
        bioLinkUrl: bioLink.bioLinkUrl,
        ...(references.length > 0
          ? {
            references: {
              create: references.map((ref, position) => ({
                label: ref.label,
                url: ref.url,
                position,
              })),
            },
          }
          : {}),
        brandId,
        status: CampaignStatus.DRAFT,
        reviewStatus: CampaignReviewStatus.DRAFT,
        platformFeePercent: initialFeePercent,
        submittedById: userId,
        rightsConfirmedAt: rightsConfirmed ? new Date() : null,
        depositRefCode: `KLP-${randomBytes(5).toString("hex").toUpperCase()}`,
        publicReportToken: randomBytes(24).toString("base64url"),
      },
      select: {
        id: true,
        brandId: true,
        title: true,
        brief: true,
        assetsUrl: true,
        exampleVideoUrl: true,
        coverImageUrl: true,
        type: true,
        status: true,
        moderationMode: true,
        reviewStatus: true,
        reviewNote: true,
        budgetSantim: true,
        spentSantim: true,
        platformFeePercent: true,
        cpmSantim: true,
        flatFeeSantim: true,
        minViews: true,
        capPerPostSantim: true,
        capPerCreatorSantim: true,
        maxSubsPerDay: true,
        categories: true,
        languages: true,
        platforms: true,
        dosRules: true,
        dontsRules: true,
        requiresBioLink: true,
        bioLinkUrl: true,
        references: {
          orderBy: { position: "asc" },
          select: {
            id: true,
            label: true,
            url: true,
            position: true,
          },
        },
        depositRefCode: true,
        publicReportToken: true,
        rightsConfirmedAt: true,
        endsAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (useBrandCredit) {
      await tx.brandWalletTransaction.create({
        data: {
          brandId,
          campaignId: created.id,
          type: "DEBIT_TO_CAMPAIGN",
          amountSantim: -fields.budgetSantim,
          fundingMethod: "CREDIT",
          note: `Funded campaign: ${fields.title}`,
          actorId: userId,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId,
          actorId: userId,
          entryType: "BRAND_CREDIT",
          campaignId: created.id,
          amountSantim: -fields.budgetSantim,
          note: "Funded via Brand Credit",
        },
      });
    }

    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  return {
    ...campaign,
    stage: deriveBrandCampaignStage(campaign.status, campaign.reviewStatus),
    publicReportPath: `/report/${encodeURIComponent(campaign.publicReportToken)}`,
  };
}

export async function getBrandCampaignDetail(userId: string, campaignId: string) {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const campaign = await prisma.campaign.findFirst({
    where: {
      id: campaignId,
      brandId: { in: brandIds },
    },
    select: {
      id: true,
      brandId: true,
      title: true,
      brief: true,
      assetsUrl: true,
      exampleVideoUrl: true,
      coverImageUrl: true,
      type: true,
      status: true,
      moderationMode: true,
      reviewStatus: true,
      reviewNote: true,
      reviewedAt: true,
      budgetSantim: true,
      spentSantim: true,
      platformFeePercent: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      capPerPostSantim: true,
      capPerCreatorSantim: true,
      maxSubsPerDay: true,
      categories: true,
      languages: true,
      platforms: true,
      dosRules: true,
      dontsRules: true,
      requiresBioLink: true,
      bioLinkUrl: true,
      references: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          label: true,
          url: true,
          position: true,
        },
      },
      depositRefCode: true,
      publicReportToken: true,
      rightsConfirmedAt: true,
      endsAt: true,
      createdAt: true,
      updatedAt: true,
      brand: {
        select: {
          id: true,
          name: true,
          website: true,
        },
      },
      submissions: {
        select: {
          userId: true,
          status: true,
          baselineViews: true,
          finalViews: true,
        },
      },
      ledgerEntries: {
        where: {
          entryType: {
            in: [
              LedgerEntryType.BRAND_DEPOSIT,
              LedgerEntryType.BRAND_CREDIT,
              LedgerEntryType.CREATOR_EARNING,
              LedgerEntryType.PLATFORM_FEE,
              LedgerEntryType.BRAND_REFUND,
            ],
          },
        },
        select: {
          entryType: true,
          amountSantim: true,
          depositRefCode: true,
        },
      },
      // Fetch the most recent manual transfer proof submitted for this campaign.
      transferProofs: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          channel: true,
          bankTransactionId: true,
          receiptUrl: true,
          senderName: true,
          amountSantim: true,
          status: true,
          adminNote: true,
          verificationMethod: true,
          reviewedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!campaign) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const { submissions, ledgerEntries, transferProofs, ...rest } = campaign;
  const latestTransferProof = transferProofs[0] ?? null;
  const financials = computeBrandCampaignFinancials(
    campaign.budgetSantim,
    campaign.depositRefCode,
    ledgerEntries,
    campaign.status,
  );
  const metrics = computeBrandSubmissionMetrics(submissions);
  const isFeeLocked = isCampaignFeeLocked({
    status: campaign.status,
    reviewStatus: campaign.reviewStatus,
    hasExistingFunding: financials.verifiedFundingSantim > 0,
  });
  const effectiveFeePercent = isFeeLocked
    ? campaign.platformFeePercent
    : await getBrandServiceFeePercent();
  const utilizationPct =
    campaign.budgetSantim > 0
      ? Math.min(100, Math.round((campaign.spentSantim / campaign.budgetSantim) * 100))
      : 0;

  return {
    ...rest,
    platformFeePercent: effectiveFeePercent,
    isFeeLocked,
    stage: deriveBrandCampaignStage(campaign.status, campaign.reviewStatus),
    canEdit: canBrandEditCampaign(campaign.status, campaign.reviewStatus),
    canSubmit: canBrandSubmitCampaign(campaign.status, campaign.reviewStatus),
    publicReportPath: `/report/${encodeURIComponent(campaign.publicReportToken)}`,
    bankInstructions: getBankTransferInstructions(),
    funding: {
      depositRefCode: campaign.depositRefCode,
      budgetSantim: campaign.budgetSantim,
      verifiedFundingSantim: financials.verifiedFundingSantim,
      depositVerified: financials.depositVerified,
    },
    // Latest manual transfer proof status and details for brand visibility.
    transferProof: latestTransferProof
      ? {
        id: latestTransferProof.id,
        channel: latestTransferProof.channel,
        bankTransactionId: latestTransferProof.bankTransactionId,
        receiptUrl: latestTransferProof.receiptUrl,
        senderName: latestTransferProof.senderName,
        amountSantim: latestTransferProof.amountSantim,
        status: latestTransferProof.status,
        adminNote: latestTransferProof.adminNote,
        verificationMethod: latestTransferProof.verificationMethod,
        reviewedAt: latestTransferProof.reviewedAt?.toISOString() ?? null,
        createdAt: latestTransferProof.createdAt.toISOString(),
        updatedAt: latestTransferProof.updatedAt.toISOString(),
      }
      : null,
    performance: {
      totalSubmissions: metrics.totalSubmissions,
      approvedSubmissions: metrics.approvedSubmissions,
      activeCreators: metrics.activeCreators,
      verifiedViews: metrics.verifiedViews,
      spentSantim: campaign.spentSantim,
      utilizationPct,
    },
    settlement: {
      isSettled: campaign.status === "CLOSED",
      creatorPayoutsSantim: financials.creatorPayoutsSantim,
      platformFeeSantim: financials.platformFeeSantim,
      brandRefundSantim: financials.brandRefundSantim,
      totalSettledSpendSantim: financials.totalSettledSpendSantim,
    },
  };
}

export async function updateBrandCampaign(
  userId: string,
  campaignId: string,
  input: z.infer<typeof updateBrandCampaignSchema>,
) {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const existing = await prisma.campaign.findFirst({
    where: {
      id: campaignId,
      brandId: { in: brandIds },
    },
    select: {
      id: true,
      status: true,
      reviewStatus: true,
      budgetSantim: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      capPerPostSantim: true,
      capPerCreatorSantim: true,
      maxSubsPerDay: true,
      endsAt: true,
      requiresBioLink: true,
      bioLinkUrl: true,
      ledgerEntries: {
        where: { entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] } },
        select: { id: true },
        take: 1,
      },
      transferProofs: {
        where: { status: { in: [ManualTransferProofStatus.SUBMITTED, ManualTransferProofStatus.NEEDS_CLARIFICATION] } },
        select: { id: true },
        take: 1,
      },
      walletTopUps: {
        where: { status: { in: ["SUBMITTED", "NEEDS_CLARIFICATION"] } },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!existing) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  if (!canBrandEditCampaign(existing.status, existing.reviewStatus)) {
    throw new BrandOperationError(
      "Campaigns can only be edited while in Draft or Changes Requested state.",
      409,
    );
  }

  const nextBudget = input.budgetSantim ?? existing.budgetSantim;
  const nextCpm = input.cpmSantim !== undefined ? input.cpmSantim : existing.cpmSantim;
  const nextFlatFee = input.flatFeeSantim ?? existing.flatFeeSantim;
  const nextEndsAt = input.endsAt ?? existing.endsAt;

  // Prevent changing campaign price terms after a payment proof or wallet allocation exists.
  const fundingInReview = existing.ledgerEntries.length > 0 || existing.transferProofs.length > 0 || existing.walletTopUps.length > 0;
  const financialTermsChanged = nextBudget !== existing.budgetSantim || nextCpm !== existing.cpmSantim || nextFlatFee !== existing.flatFeeSantim ||
    (input.minViews !== undefined && input.minViews !== existing.minViews) ||
    (input.capPerPostSantim !== undefined && input.capPerPostSantim !== existing.capPerPostSantim) ||
    (input.capPerCreatorSantim !== undefined && input.capPerCreatorSantim !== existing.capPerCreatorSantim) ||
    (input.maxSubsPerDay !== undefined && input.maxSubsPerDay !== existing.maxSubsPerDay);
  if (fundingInReview && financialTermsChanged) {
    throw new BrandOperationError("Campaign budget and payout terms are locked while funding is being reviewed.", 409);
  }

  validatePricingAndSchedule({
    budgetSantim: nextBudget,
    cpmSantim: nextCpm,
    flatFeeSantim: nextFlatFee,
    endsAt: nextEndsAt,
  });

  const {
    rightsConfirmed,
    references,
    requiresBioLink: _ignoredRequiresBioLink,
    bioLinkUrl: _ignoredBioLinkUrl,
    ...updates
  } = input;
  const bioLink = resolveBioLinkPatch(
    {
      requiresBioLink: existing.requiresBioLink,
      bioLinkUrl: existing.bioLinkUrl,
    },
    {
      requiresBioLink: input.requiresBioLink,
      bioLinkUrl: input.bioLinkUrl,
    },
  );
  if (!bioLink.ok) {
    throw new BrandOperationError(bioLink.error, 400);
  }

  const data: Prisma.CampaignUpdateInput = {
    ...updates,
    requiresBioLink: bioLink.requiresBioLink,
    bioLinkUrl: bioLink.bioLinkUrl,
    ...(updates.assetsUrl !== undefined ? { assetsUrl: updates.assetsUrl || null } : {}),
    ...(updates.exampleVideoUrl !== undefined
      ? { exampleVideoUrl: updates.exampleVideoUrl || null }
      : {}),
    ...(updates.coverImageUrl !== undefined
      ? { coverImageUrl: updates.coverImageUrl || null }
      : {}),
    ...(rightsConfirmed !== undefined
      ? { rightsConfirmedAt: rightsConfirmed ? new Date() : null }
      : {}),
  };

  const updated = await prisma.$transaction(async (tx) => {
    if (references !== undefined) {
      await tx.campaignReference.deleteMany({
        where: { campaignId: existing.id },
      });
      if (references.length > 0) {
        await tx.campaignReference.createMany({
          data: references.map((ref, position) => ({
            campaignId: existing.id,
            label: ref.label,
            url: ref.url,
            position,
          })),
        });
      }
    }

    return tx.campaign.update({
      where: { id: existing.id },
      data,
      select: {
        id: true,
        brandId: true,
        title: true,
        brief: true,
        assetsUrl: true,
        exampleVideoUrl: true,
        coverImageUrl: true,
        type: true,
        status: true,
        moderationMode: true,
        reviewStatus: true,
        reviewNote: true,
        budgetSantim: true,
        spentSantim: true,
        platformFeePercent: true,
        cpmSantim: true,
        flatFeeSantim: true,
        minViews: true,
        capPerPostSantim: true,
        capPerCreatorSantim: true,
        maxSubsPerDay: true,
        categories: true,
        languages: true,
        platforms: true,
        dosRules: true,
        dontsRules: true,
        requiresBioLink: true,
        bioLinkUrl: true,
        references: {
          orderBy: { position: "asc" },
          select: {
            id: true,
            label: true,
            url: true,
            position: true,
          },
        },
        depositRefCode: true,
        publicReportToken: true,
        rightsConfirmedAt: true,
        endsAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  });

  return {
    ...updated,
    stage: deriveBrandCampaignStage(updated.status, updated.reviewStatus),
    publicReportPath: `/report/${encodeURIComponent(updated.publicReportToken)}`,
  };
}

export async function submitBrandCampaign(
  userId: string,
  campaignId: string,
  input: z.infer<typeof submitBrandCampaignSchema>,
) {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const existing = await prisma.campaign.findFirst({
    where: {
      id: campaignId,
      brandId: { in: brandIds },
    },
    select: {
      id: true,
      title: true,
      brief: true,
      status: true,
      reviewStatus: true,
      budgetSantim: true,
      platformFeePercent: true,
      cpmSantim: true,
      flatFeeSantim: true,
      minViews: true,
      endsAt: true,
      rightsConfirmedAt: true,
      ledgerEntries: {
        where: {
          entryType: {
            in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT],
          },
        },
        select: { id: true },
        take: 1,
      },
      transferProofs: {
        where: {
          status: {
            in: [
              ManualTransferProofStatus.SUBMITTED,
              ManualTransferProofStatus.NEEDS_CLARIFICATION,
              ManualTransferProofStatus.VERIFIED,
            ],
          },
        },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!existing) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  if (!canBrandSubmitCampaign(existing.status, existing.reviewStatus)) {
    throw new BrandOperationError(
      "Only Draft or Changes Requested campaigns can be submitted for review.",
      409,
    );
  }

  if (existing.title.trim().length < 3 || existing.brief.trim().length < 10) {
    throw new BrandOperationError(
      "Campaign title and brief are required before submitting.",
      400,
    );
  }

  validatePricingAndSchedule({
    budgetSantim: existing.budgetSantim,
    cpmSantim: existing.cpmSantim,
    flatFeeSantim: existing.flatFeeSantim,
    endsAt: existing.endsAt,
  });

  const rightsConfirmed =
    input.rightsConfirmed === true ||
    (input.rightsConfirmed !== false && existing.rightsConfirmedAt !== null);

  if (!rightsConfirmed) {
    throw new BrandOperationError(
      "You must confirm content rights and ownership before submitting for review.",
      400,
    );
  }

  // Require campaign funding or an active manual transfer proof before submitting for admin review.
  if (existing.ledgerEntries.length === 0 && existing.transferProofs.length === 0) {
    throw new BrandOperationError(
      "Fund this campaign or upload a manual transfer proof before submitting for review.",
      400,
    );
  }

  // Lock fee rate on first submission (DRAFT -> SUBMITTED) if not already funded;
  // CHANGES_REQUESTED resubmissions and already-funded campaigns keep their locked snapshot.
  const liveFeePercent = await getBrandServiceFeePercent();
  const feeDecision = resolveCampaignFeeOnLockEvent(
    {
      status: existing.status,
      reviewStatus: existing.reviewStatus,
      hasExistingFunding: existing.ledgerEntries.length > 0,
      currentFeePercent: existing.platformFeePercent,
    },
    liveFeePercent,
  );

  const updated = await prisma.campaign.update({
    where: { id: existing.id },
    data: {
      reviewStatus: CampaignReviewStatus.SUBMITTED,
      reviewNote: null,
      submittedById: userId,
      rightsConfirmedAt: existing.rightsConfirmedAt ?? new Date(),
      ...(feeDecision.didLockNow
        ? { platformFeePercent: feeDecision.platformFeePercent }
        : {}),
    },
    select: {
      id: true,
      platformFeePercent: true,
      status: true,
      reviewStatus: true,
      reviewNote: true,
      rightsConfirmedAt: true,
      updatedAt: true,
    },
  });

  return {
    ...updated,
    stage: deriveBrandCampaignStage(updated.status, updated.reviewStatus),
  };
}

// Records or updates a brand's manual bank transfer proof with unique transaction ID enforcement.
export async function submitBrandTransferProof(
  userId: string,
  campaignId: string,
  input: z.infer<typeof submitBrandTransferProofSchema>,
) {
  const brandIds = await getAuthorizedBrandIds(userId);
  if (brandIds.length === 0) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const normalizedTxId = normalizeBankTransactionId(input.bankTransactionId);
  if (normalizedTxId.length < 4) {
    throw new BrandOperationError("Enter a valid bank transaction or FT reference ID.", 400);
  }

  const normalizedReceiptUrl =
    input.receiptUrl && input.receiptUrl.trim() ? input.receiptUrl.trim() : null;
  const normalizedSenderName =
    input.senderName && input.senderName.trim() ? input.senderName.trim() : null;

  try {
    return await prisma.$transaction(async (transaction) => {
      const campaign = await transaction.campaign.findFirst({
        where: {
          id: campaignId,
          brandId: { in: brandIds },
        },
        select: {
          id: true,
          brandId: true,
          status: true,
          budgetSantim: true,
          depositRefCode: true,
          ledgerEntries: {
            where: {
              entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
            },
            select: {
              entryType: true,
              amountSantim: true,
              depositRefCode: true,
            },
          },
          transferProofs: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { id: true, status: true, bankTransactionId: true },
          },
        },
      });

      if (!campaign) {
        throw new BrandOperationError("Campaign not found.", 404);
      }
      if (campaign.status !== CampaignStatus.DRAFT) {
        throw new BrandOperationError("Transfer proofs can only be submitted for draft campaigns.", 409);
      }

      const financials = computeBrandCampaignFinancials(
        campaign.budgetSantim,
        campaign.depositRefCode,
        campaign.ledgerEntries,
        campaign.status,
      );
      if (financials.depositVerified) {
        throw new BrandOperationError("This campaign deposit is already verified.", 409);
      }

      const latestProof = campaign.transferProofs[0] ?? null;
      // Claim bank IDs across wallet top-ups and legacy campaign proofs.
      const [claim, duplicate, duplicateTopUp] = await Promise.all([
        transaction.bankTransactionClaim.findUnique({ where: { bankTransactionId: normalizedTxId } }),
        transaction.manualTransferProof.findUnique({
          where: { bankTransactionId: normalizedTxId },
          select: { id: true, campaignId: true },
        }),
        transaction.brandWalletTopUp.findUnique({ where: { bankTransactionId: normalizedTxId }, select: { id: true } }),
      ]);
      if ((claim && latestProof?.bankTransactionId !== normalizedTxId) || duplicateTopUp) {
        throw new BrandOperationError(
          "This bank transaction ID has already been submitted.",
          409,
        );
      }
      if (duplicate && duplicate.campaignId !== campaign.id) {
        throw new BrandOperationError("This bank transaction ID has already been submitted for another campaign.", 409);
      }
      if (latestProof && latestProof.status === ManualTransferProofStatus.VERIFIED) {
        throw new BrandOperationError("This transfer proof has already been verified.", 409);
      }

      const data = {
        channel: input.channel,
        bankTransactionId: normalizedTxId,
        receiptUrl: normalizedReceiptUrl,
        senderName: normalizedSenderName,
        amountSantim: campaign.budgetSantim,
        status: ManualTransferProofStatus.SUBMITTED,
        submittedById: userId,
        adminNote: null,
        verificationMethod: null,
        reviewedById: null,
        reviewedAt: null,
      };

      const saved = latestProof
        ? await transaction.manualTransferProof.update({
          where: { id: latestProof.id },
          data,
        })
        : await transaction.manualTransferProof.create({
          data: {
            campaignId: campaign.id,
            brandId: campaign.brandId,
            ...data,
          },
        });

      if (!claim) {
        await transaction.bankTransactionClaim.create({ data: { bankTransactionId: normalizedTxId } });
      }

      return {
        id: saved.id,
        channel: saved.channel,
        bankTransactionId: saved.bankTransactionId,
        receiptUrl: saved.receiptUrl,
        senderName: saved.senderName,
        amountSantim: saved.amountSantim,
        status: saved.status,
        adminNote: saved.adminNote,
        verificationMethod: saved.verificationMethod,
        reviewedAt: saved.reviewedAt?.toISOString() ?? null,
        createdAt: saved.createdAt.toISOString(),
        updatedAt: saved.updatedAt.toISOString(),
      };
    });
  } catch (error) {
    if (error instanceof BrandOperationError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new BrandOperationError(
        "This bank transaction ID has already been submitted for another campaign.",
        409,
      );
    }
    throw error;
  }
}

