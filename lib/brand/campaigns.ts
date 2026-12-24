import "server-only";

import { randomBytes } from "node:crypto";
import {
  CampaignFundingMode,
  CampaignReviewStatus,
  CampaignStatus,
  LedgerEntryType,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hasActiveUnfundedAccess } from "@/lib/brand/unfunded-access";
import {
  isCampaignFeeLocked,
  resolveCampaignFeeOnLockEvent,
} from "@/lib/campaigns/fee-lock";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import {
  campaignReferencesArraySchema,
  optionalBioLinkUrlSchema,
  resolveBioLinkPatch,
  resolveBioLinkState,
} from "@/lib/campaigns/references";
import {
  canBrandEditCampaign,
  canBrandSubmitCampaign,
  computeBrandCampaignFinancials,
  computeBrandSubmissionMetrics,
  deriveBrandCampaignStage,
} from "@/lib/brand/campaigns-math";

const campaignTypeSchema = z.enum(["CLIPPING", "MUSIC", "LOGO", "UGC"]);
const fundingModeSchema = z.enum(["PREPAID", "UNFUNDED"]);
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

const brandCampaignFieldsSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(120),
  brief: z.string().trim().min(10, "Brief must be at least 10 characters.").max(8000),
  assetsUrl: optionalUrlSchema,
  exampleVideoUrl: optionalExampleVideoUrlSchema,
  coverImageUrl: optionalCoverUrlSchema,
  type: campaignTypeSchema,
  fundingMode: fundingModeSchema.default("PREPAID"),
  perksSummary: z.string().trim().max(500).nullable().optional(),
  moderationMode: moderationModeSchema.default("MANUAL"),
  budgetSantim: z.number().int().nonnegative("Budget must be 0 or greater."),
  cpmSantim: z.number().int().nonnegative().nullable(),
  flatFeeSantim: z.number().int().nonnegative(),
  minViews: z.number().int().nonnegative("Minimum views must be 0 or greater."),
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
  fundingMode: CampaignFundingMode;
  budgetSantim: number;
  cpmSantim: number | null;
  flatFeeSantim: number;
  minViews?: number;
  capPerPostSantim?: number | null;
  capPerCreatorSantim?: number | null;
  endsAt: Date;
}) {
  if (input.fundingMode === "UNFUNDED") {
    if (input.budgetSantim !== 0) {
      throw new BrandOperationError("Unfunded campaigns must have a 0 ETB budget.", 400);
    }
    if (input.cpmSantim !== null || input.flatFeeSantim !== 0) {
      throw new BrandOperationError(
        "Unfunded campaigns cannot set CPM or flat fee payouts.",
        400,
      );
    }
    if (input.capPerPostSantim != null || input.capPerCreatorSantim != null) {
      throw new BrandOperationError(
        "Unfunded campaigns cannot set per-post or per-creator payout caps.",
        400,
      );
    }
  } else {
    if (input.minViews !== undefined && input.minViews < 1) {
      throw new BrandOperationError("Minimum views must be at least 1.", 400);
    }
    if (input.budgetSantim <= 0) {
      throw new BrandOperationError("Budget must be greater than 0 ETB.", 400);
    }
    if ((input.cpmSantim ?? 0) <= 0 && input.flatFeeSantim <= 0) {
      throw new BrandOperationError(
        "Set a positive CPM rate or flat fee per approved post.",
        400,
      );
    }
    if (input.flatFeeSantim > input.budgetSantim) {
      throw new BrandOperationError(
        "Flat fee per post cannot exceed the campaign budget.",
        400,
      );
    }
    if (
      input.capPerPostSantim != null &&
      input.capPerPostSantim > input.budgetSantim
    ) {
      throw new BrandOperationError(
        "Per-post payout cap cannot exceed the campaign budget.",
        400,
      );
    }
    if (
      input.capPerCreatorSantim == null ||
      input.capPerCreatorSantim <= 0
    ) {
      throw new BrandOperationError(
        "Set a maximum payout per creator so multiple creators can share the budget.",
        400,
      );
    }
    if (input.capPerCreatorSantim > Math.floor(input.budgetSantim / 2)) {
      throw new BrandOperationError(
        "Per-creator payout cap cannot exceed 50% of the campaign budget.",
        400,
      );
    }
    if (
      input.capPerPostSantim != null &&
      input.capPerCreatorSantim != null &&
      input.capPerPostSantim > input.capPerCreatorSantim
    ) {
      throw new BrandOperationError(
        "Per-post payout cap cannot exceed the per-creator payout cap.",
        400,
      );
    }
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
      coverImageUrl: true,
      type: true,
      fundingMode: true,
      perksSummary: true,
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
      stage: deriveBrandCampaignStage(
        campaign.status,
        campaign.reviewStatus,
        campaign.fundingMode,
      ),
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
    fundingMode: input.fundingMode,
    budgetSantim: input.budgetSantim,
    cpmSantim: input.cpmSantim,
    flatFeeSantim: input.flatFeeSantim,
    minViews: input.minViews,
    capPerPostSantim: input.capPerPostSantim,
    capPerCreatorSantim: input.capPerCreatorSantim,
    endsAt: input.endsAt,
  });

  if (input.fundingMode === "UNFUNDED") {
    if (input.useBrandCredit) {
      throw new BrandOperationError(
        "Brand Credit cannot be used with Community (Unfunded) campaigns.",
        400,
      );
    }
    const brand = await prisma.brand.findUnique({
      where: { id: brandId },
      select: {
        unfundedCampaignCredits: true,
        unfundedAccessExpiresAt: true,
      },
    });
    if (!brand || !hasActiveUnfundedAccess(brand)) {
      throw new BrandOperationError(
        "Active Partner Pass required to create Community (Unfunded) campaigns.",
        403,
      );
    }
  }

  const {
    rightsConfirmed,
    useBrandCredit,
    references,
    requiresBioLink,
    bioLinkUrl,
    perksSummary,
    ...fields
  } = input;
  const bioLink = resolveBioLinkState({ requiresBioLink, bioLinkUrl });
  if (!bioLink.ok) {
    throw new BrandOperationError(bioLink.error, 400);
  }
  const initialFeePercent =
    input.fundingMode === "UNFUNDED" ? 0 : await getBrandServiceFeePercent();

  // Atomically validate and deduct available Brand Credit (full or partial) when funding from wallet.
  const campaign = await prisma.$transaction(async (tx) => {
    let creditAppliedSantim = 0;
    if (useBrandCredit) {
      const agg = await tx.brandWalletTransaction.aggregate({
        where: { brandId },
        _sum: { amountSantim: true },
      });
      const balanceSantim = agg._sum.amountSantim ?? 0;
      creditAppliedSantim = Math.min(balanceSantim, fields.budgetSantim);
      if (creditAppliedSantim <= 0) {
        throw new BrandOperationError(
          "No Brand Credit available to apply.",
          400,
        );
      }
    }

    const created = await tx.campaign.create({
      data: {
        ...fields,
        minViews: fields.fundingMode === "UNFUNDED" ? 0 : fields.minViews,
        perksSummary:
          fields.fundingMode === "UNFUNDED" ? perksSummary?.trim() || null : null,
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
        fundingMode: true,
        perksSummary: true,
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

    if (creditAppliedSantim > 0) {
      await tx.brandWalletTransaction.create({
        data: {
          brandId,
          campaignId: created.id,
          type: "DEBIT_TO_CAMPAIGN",
          amountSantim: -creditAppliedSantim,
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
          amountSantim: -creditAppliedSantim,
          note:
            creditAppliedSantim >= fields.budgetSantim
              ? "Funded via Brand Credit"
              : "Partial funding via Brand Credit",
        },
      });
    }

    return created;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  return {
    ...campaign,
    stage: deriveBrandCampaignStage(
      campaign.status,
      campaign.reviewStatus,
      campaign.fundingMode,
    ),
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
      fundingMode: true,
      perksSummary: true,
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
    },
  });

  if (!campaign) {
    throw new BrandOperationError("Campaign not found.", 404);
  }

  const { submissions, ledgerEntries, ...rest } = campaign;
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
    stage: deriveBrandCampaignStage(
      campaign.status,
      campaign.reviewStatus,
      campaign.fundingMode,
    ),
    canEdit: canBrandEditCampaign(campaign.status, campaign.reviewStatus),
    canSubmit:
      canBrandSubmitCampaign(campaign.status, campaign.reviewStatus) &&
      (campaign.fundingMode === "UNFUNDED" || financials.depositVerified),
    publicReportPath: `/report/${encodeURIComponent(campaign.publicReportToken)}`,
    funding: {
      depositRefCode: campaign.depositRefCode,
      budgetSantim: campaign.budgetSantim,
      verifiedFundingSantim: financials.verifiedFundingSantim,
      depositVerified: financials.depositVerified,
    },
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
      brandId: true,
      fundingMode: true,
      perksSummary: true,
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
      brand: {
        select: {
          unfundedCampaignCredits: true,
          unfundedAccessExpiresAt: true,
        },
      },
      ledgerEntries: {
        where: { entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] } },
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

  if (
    input.fundingMode !== undefined &&
    input.fundingMode !== existing.fundingMode &&
    existing.reviewStatus !== CampaignReviewStatus.DRAFT
  ) {
    throw new BrandOperationError(
      "Campaign funding mode cannot be changed after leaving Draft.",
      409,
    );
  }

  const nextFundingMode = input.fundingMode ?? existing.fundingMode;
  if (nextFundingMode === "UNFUNDED" && !hasActiveUnfundedAccess(existing.brand)) {
    throw new BrandOperationError(
      "Active Partner Pass required for Community (Unfunded) campaigns.",
      403,
    );
  }

  const nextBudget = input.budgetSantim ?? existing.budgetSantim;
  const nextCpm = input.cpmSantim !== undefined ? input.cpmSantim : existing.cpmSantim;
  const nextFlatFee = input.flatFeeSantim ?? existing.flatFeeSantim;
  const nextCapPerPost =
    input.capPerPostSantim !== undefined
      ? input.capPerPostSantim
      : existing.capPerPostSantim;
  const nextCapPerCreator =
    input.capPerCreatorSantim !== undefined
      ? input.capPerCreatorSantim
      : existing.capPerCreatorSantim;
  const nextEndsAt = input.endsAt ?? existing.endsAt;

  // Prevent changing campaign price terms after funding exists.
  const fundingInReview = existing.ledgerEntries.length > 0;
  const financialTermsChanged = nextBudget !== existing.budgetSantim || nextCpm !== existing.cpmSantim || nextFlatFee !== existing.flatFeeSantim ||
    (input.minViews !== undefined && input.minViews !== existing.minViews) ||
    (input.capPerPostSantim !== undefined && input.capPerPostSantim !== existing.capPerPostSantim) ||
    (input.capPerCreatorSantim !== undefined && input.capPerCreatorSantim !== existing.capPerCreatorSantim) ||
    (input.maxSubsPerDay !== undefined && input.maxSubsPerDay !== existing.maxSubsPerDay);
  if (fundingInReview && financialTermsChanged) {
    throw new BrandOperationError("Campaign budget and payout terms are locked while funding is being reviewed.", 409);
  }

  validatePricingAndSchedule({
    fundingMode: nextFundingMode,
    budgetSantim: nextBudget,
    cpmSantim: nextCpm,
    flatFeeSantim: nextFlatFee,
    minViews: nextFundingMode === "UNFUNDED" ? 0 : (input.minViews ?? existing.minViews),
    capPerPostSantim: nextCapPerPost,
    capPerCreatorSantim: nextCapPerCreator,
    endsAt: nextEndsAt,
  });

  const {
    rightsConfirmed,
    references,
    requiresBioLink: _ignoredRequiresBioLink,
    bioLinkUrl: _ignoredBioLinkUrl,
    perksSummary,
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
    ...(nextFundingMode === "UNFUNDED" ? { minViews: 0 } : {}),
    ...(nextFundingMode === "PREPAID"
      ? { perksSummary: null }
      : perksSummary !== undefined
        ? { perksSummary: perksSummary?.trim() || null }
        : {}),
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
        fundingMode: true,
        perksSummary: true,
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
    stage: deriveBrandCampaignStage(
      updated.status,
      updated.reviewStatus,
      updated.fundingMode,
    ),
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
      brandId: true,
      title: true,
      brief: true,
      fundingMode: true,
      perksSummary: true,
      unfundedCreditConsumed: true,
      status: true,
      reviewStatus: true,
      budgetSantim: true,
      depositRefCode: true,
      platformFeePercent: true,
      cpmSantim: true,
      flatFeeSantim: true,
      capPerPostSantim: true,
      capPerCreatorSantim: true,
      minViews: true,
      endsAt: true,
      rightsConfirmedAt: true,
      brand: {
        select: {
          unfundedCampaignCredits: true,
          unfundedAccessExpiresAt: true,
        },
      },
      ledgerEntries: {
        where: {
          entryType: {
            in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT],
          },
        },
        select: { entryType: true, amountSantim: true, depositRefCode: true },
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
    fundingMode: existing.fundingMode,
    budgetSantim: existing.budgetSantim,
    cpmSantim: existing.cpmSantim,
    flatFeeSantim: existing.flatFeeSantim,
    capPerPostSantim: existing.capPerPostSantim,
    capPerCreatorSantim: existing.capPerCreatorSantim,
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

  const isUnfunded = existing.fundingMode === CampaignFundingMode.UNFUNDED;

  if (isUnfunded) {
    if (!existing.unfundedCreditConsumed && !hasActiveUnfundedAccess(existing.brand)) {
      throw new BrandOperationError(
        "Active Partner Pass with available credits is required to submit an unfunded campaign.",
        403,
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (!existing.unfundedCreditConsumed) {
        const decremented = await tx.brand.updateMany({
          where: {
            id: existing.brandId,
            unfundedCampaignCredits: { gt: 0 },
          },
          data: {
            unfundedCampaignCredits: { decrement: 1 },
          },
        });
        if (decremented.count === 0) {
          throw new BrandOperationError(
            "No unfunded campaign credits remaining.",
            400,
          );
        }
      }

      return tx.campaign.update({
        where: { id: existing.id },
        data: {
          reviewStatus: CampaignReviewStatus.SUBMITTED,
          reviewNote: null,
          submittedById: userId,
          rightsConfirmedAt: existing.rightsConfirmedAt ?? new Date(),
          unfundedCreditConsumed: true,
          platformFeePercent: 0,
        },
        select: {
          id: true,
          fundingMode: true,
          perksSummary: true,
          platformFeePercent: true,
          status: true,
          reviewStatus: true,
          reviewNote: true,
          rightsConfirmedAt: true,
          updatedAt: true,
        },
      });
    });

    return {
      ...updated,
      stage: deriveBrandCampaignStage(
        updated.status,
        updated.reviewStatus,
        updated.fundingMode,
      ),
    };
  }

  // Require full campaign funding (Brand Credit + JamiDev) before submitting for admin review.
  const funding = computeBrandCampaignFinancials(
    existing.budgetSantim,
    existing.depositRefCode,
    existing.ledgerEntries,
    existing.status,
  );
  if (!funding.depositVerified) {
    throw new BrandOperationError(
      "Fund this campaign before submitting for review.",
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
      fundingMode: true,
      perksSummary: true,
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
    stage: deriveBrandCampaignStage(
      updated.status,
      updated.reviewStatus,
      updated.fundingMode,
    ),
  };
}

export async function applyBrandCreditToCampaign(
  userId: string,
  campaignId: string,
) {
  const brandId = await requirePrimaryBrandId(userId);

  return prisma.$transaction(
    async (tx) => {
      const campaign = await tx.campaign.findFirst({
        where: { id: campaignId, brandId },
        select: {
          id: true,
          title: true,
          fundingMode: true,
          status: true,
          reviewStatus: true,
          budgetSantim: true,
          rightsConfirmedAt: true,
          endsAt: true,
        },
      });
      if (!campaign) {
        throw new BrandOperationError("Campaign not found.", 404);
      }
      if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
        throw new BrandOperationError(
          "Community (Unfunded) campaigns do not require funding.",
          400,
        );
      }
      if (campaign.status !== CampaignStatus.DRAFT) {
        throw new BrandOperationError(
          "Only draft or awaiting-deposit campaigns can be funded.",
          409,
        );
      }

      const ledgerEntries = await tx.ledgerEntry.findMany({
        where: {
          campaignId: campaign.id,
          entryType: {
            in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT],
          },
        },
        select: { entryType: true, amountSantim: true },
      });
      let alreadyFundedSantim = 0;
      for (const entry of ledgerEntries) {
        if (
          entry.entryType === LedgerEntryType.BRAND_DEPOSIT &&
          entry.amountSantim > 0
        ) {
          alreadyFundedSantim += entry.amountSantim;
        } else if (
          entry.entryType === LedgerEntryType.BRAND_CREDIT &&
          entry.amountSantim < 0
        ) {
          alreadyFundedSantim += Math.abs(entry.amountSantim);
        }
      }

      const remainingSantim = Math.max(
        0,
        campaign.budgetSantim - alreadyFundedSantim,
      );
      if (remainingSantim <= 0) {
        throw new BrandOperationError("Campaign is already fully funded.", 409);
      }

      const agg = await tx.brandWalletTransaction.aggregate({
        where: { brandId },
        _sum: { amountSantim: true },
      });
      const walletBalanceSantim = agg._sum.amountSantim ?? 0;
      if (walletBalanceSantim <= 0) {
        throw new BrandOperationError(
          "No Brand Credit available to apply.",
          400,
        );
      }

      const appliedSantim = Math.min(walletBalanceSantim, remainingSantim);
      const newRemainingSantim = remainingSantim - appliedSantim;

      await tx.brandWalletTransaction.create({
        data: {
          brandId,
          campaignId: campaign.id,
          type: "DEBIT_TO_CAMPAIGN",
          amountSantim: -appliedSantim,
          fundingMethod: "CREDIT",
          note: `Funded campaign: ${campaign.title}`,
          actorId: userId,
        },
      });
      await tx.ledgerEntry.create({
        data: {
          brandId,
          actorId: userId,
          entryType: LedgerEntryType.BRAND_CREDIT,
          campaignId: campaign.id,
          amountSantim: -appliedSantim,
          note:
            newRemainingSantim === 0
              ? "Funded via Brand Credit"
              : "Partial funding via Brand Credit",
        },
      });

      let publishedLive = false;
      if (
        newRemainingSantim === 0 &&
        campaign.reviewStatus === CampaignReviewStatus.APPROVED &&
        campaign.rightsConfirmedAt &&
        campaign.endsAt > new Date()
      ) {
        await tx.campaign.update({
          where: { id: campaign.id },
          data: { status: CampaignStatus.LIVE },
        });
        publishedLive = true;
      }

      return {
        appliedSantim,
        remainingSantim: newRemainingSantim,
        fullyFunded: newRemainingSantim === 0,
        publishedLive,
      };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

