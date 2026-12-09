import "server-only";

import { randomBytes } from "node:crypto";
import { CampaignReviewStatus, CampaignStatus, LedgerEntryType, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";
import { getBrandServiceFeePercent } from "@/lib/system-settings";

const campaignTypeSchema = z.enum(["CLIPPING", "MUSIC", "LOGO", "UGC"]);
const moderationModeSchema = z.enum(["MANUAL", "AUTO"]);
const optionalUrlSchema = z.union([z.url(), z.literal("")]).nullable().optional();
const optionalCoverUrlSchema = z.union([z.url({ protocol: /^https$/ }), z.literal("")]).nullable().optional();

const campaignFieldsSchema = z.object({
  title: z.string().trim().min(3).max(120),
  brief: z.string().trim().min(10).max(8000),
  assetsUrl: optionalUrlSchema,
  coverImageUrl: optionalCoverUrlSchema,
  type: campaignTypeSchema,
  moderationMode: moderationModeSchema.default("MANUAL"),
  budgetSantim: z.number().int().positive(),
  cpmSantim: z.number().int().nonnegative().nullable(),
  flatFeeSantim: z.number().int().nonnegative(),
  minViews: z.number().int().positive(),
  capPerPostSantim: z.number().int().positive().nullable(),
  capPerCreatorSantim: z.number().int().positive().nullable(),
  minEtSharePct: z.number().int().min(0).max(100),
  maxSubsPerDay: z.number().int().positive().nullable(),
  categories: z.array(z.string().trim().min(1).max(50)).max(30),
  languages: z.array(z.string().trim().min(1).max(50)).max(30),
  platforms: z.array(z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"])).max(3),
  endsAt: z.iso.datetime().transform((value) => new Date(value)),
  isFeatured: z.boolean(),
});

export const createCampaignSchema = campaignFieldsSchema.extend({
  brandId: z.string().min(1),
  rightsConfirmed: z.boolean(),
}).strict();

export const updateCampaignSchema = campaignFieldsSchema.partial().extend({
  rightsConfirmed: z.boolean().optional(),
  resubmit: z.boolean().optional(),
}).strict();

export const reviewCampaignSchema = z.object({
  status: z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED"]),
  explanation: z.string().trim().max(1000).optional(),
  rightsConfirmed: z.boolean().optional(),
}).strict().superRefine((value, context) => {
  if (!value.explanation) {
    context.addIssue({ code: "custom", path: ["explanation"], message: "An explanation is required." });
  }
});

export const verifyDepositSchema = z.object({
  depositRefCode: z.string().trim().min(4).max(40),
  amountSantim: z.number().int().positive(),
}).strict();

export class CampaignOperationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CampaignOperationError";
  }
}

export async function listAdminCampaigns() {
  const campaigns = await prisma.campaign.findMany({
    orderBy: [{ createdAt: "desc" }],
    include: {
      brand: {
        include: {
          memberships: {
            where: { role: "OWNER" },
            take: 1,
            orderBy: { createdAt: "asc" },
            include: { user: { select: { id: true, email: true, telegramUsername: true } } },
          },
        },
      },
      submittedBy: { select: { id: true, email: true, telegramUsername: true } },
      _count: { select: { submissions: true } },
      ledgerEntries: {
        where: { entryType: LedgerEntryType.BRAND_DEPOSIT },
        select: { depositRefCode: true, amountSantim: true },
      },
    },
  });

  return campaigns.map(({ brand, submittedBy, _count, ledgerEntries, ...campaign }) => {
    const owner = brand.memberships[0]?.user ?? null;
    return {
      ...campaign,
      brand: { id: brand.id, name: brand.name, owner },
      submitter: submittedBy ?? owner,
      submissionCount: _count.submissions,
      depositVerified: ledgerEntries.some(
        (entry) => entry.depositRefCode === campaign.depositRefCode && entry.amountSantim === campaign.budgetSantim,
      ),
    };
  });
}

export async function listAdminBrands() {
  return prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function createAdminCampaign(input: z.infer<typeof createCampaignSchema>, userId: string) {
  const brand = await prisma.brand.findUnique({ where: { id: input.brandId }, select: { id: true } });
  if (!brand) throw new CampaignOperationError("Brand not found.", 404);

  const { brandId, rightsConfirmed, ...fields } = input;
  const platformFeePercent = await getBrandServiceFeePercent();
  const campaign = await prisma.campaign.create({
    data: {
      ...fields,
      assetsUrl: fields.assetsUrl || null,
      brandId,
      status: CampaignStatus.DRAFT,
      reviewStatus: CampaignReviewStatus.SUBMITTED,
      platformFeePercent,
      submittedById: userId,
      rightsConfirmedAt: rightsConfirmed ? new Date() : null,
      depositRefCode: `KLP-${randomBytes(5).toString("hex").toUpperCase()}`,
      publicReportToken: randomBytes(24).toString("base64url"),
    },
  });
  return campaign;
}

export async function updateAdminCampaign(
  id: string,
  input: z.infer<typeof updateCampaignSchema>,
) {
  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) throw new CampaignOperationError("Campaign not found.", 404);

  const fields = Object.keys(input).filter((key) => key !== "resubmit");
  if (campaign.status === CampaignStatus.LIVE) {
    if (fields.some((key) => key !== "endsAt" && key !== "isFeatured") || input.resubmit) {
      throw new CampaignOperationError("Only the end date and featured status can change while a campaign is live.", 400);
    }
  } else {
    if (campaign.status !== CampaignStatus.DRAFT || campaign.reviewStatus === CampaignReviewStatus.REJECTED) {
      throw new CampaignOperationError("This campaign can no longer be edited.", 409);
    }
    if (input.resubmit && campaign.reviewStatus !== CampaignReviewStatus.CHANGES_REQUESTED) {
      throw new CampaignOperationError("Only campaigns with requested changes can be resubmitted.", 400);
    }
  }

  const { rightsConfirmed, resubmit, ...updates } = input;
  const data: Prisma.CampaignUpdateInput = {
    ...updates,
    ...(updates.assetsUrl !== undefined ? { assetsUrl: updates.assetsUrl || null } : {}),
    ...(rightsConfirmed !== undefined ? { rightsConfirmedAt: rightsConfirmed ? new Date() : null } : {}),
    ...(resubmit ? { reviewStatus: CampaignReviewStatus.SUBMITTED, reviewNote: null } : {}),
  };

  return prisma.campaign.update({ where: { id }, data });
}

export async function reviewAdminCampaign(
  id: string,
  input: z.infer<typeof reviewCampaignSchema>,
  reviewerId: string,
) {
  const campaign = await prisma.campaign.findUnique({ where: { id } });
  if (!campaign) throw new CampaignOperationError("Campaign not found.", 404);
  if (campaign.status !== CampaignStatus.DRAFT || campaign.reviewStatus !== CampaignReviewStatus.SUBMITTED) {
    throw new CampaignOperationError("Only submitted draft campaigns can be reviewed.", 409);
  }

  return prisma.campaign.update({
    where: { id },
    data: {
      reviewStatus: input.status,
      reviewNote: input.explanation || null,
      reviewedAt: new Date(),
      reviewedById: reviewerId,
      ...(input.rightsConfirmed !== undefined
        ? { rightsConfirmedAt: input.rightsConfirmed ? new Date() : null }
        : {}),
    },
  });
}

export async function verifyAdminDeposit(
  id: string,
  input: z.infer<typeof verifyDepositSchema>,
  adminId: string,
) {
  const liveFeePercent = await getBrandServiceFeePercent();
  try {
    return await prisma.$transaction(async (transaction) => {
      const campaign = await transaction.campaign.findUnique({ where: { id } });
      if (!campaign) throw new CampaignOperationError("Campaign not found.", 404);
      if (campaign.status !== CampaignStatus.DRAFT) {
        throw new CampaignOperationError("Deposits can only be verified for draft campaigns.", 409);
      }
      if (input.depositRefCode !== campaign.depositRefCode || input.amountSantim !== campaign.budgetSantim) {
        throw new CampaignOperationError("The deposit reference and amount must match this campaign.", 400);
      }

      const existing = await transaction.ledgerEntry.findUnique({
        where: { depositRefCode: input.depositRefCode },
      });
      if (existing) {
        if (existing.campaignId === id && existing.amountSantim === input.amountSantim && existing.entryType === LedgerEntryType.BRAND_DEPOSIT) {
          return { entry: existing, alreadyVerified: true };
        }
        throw new CampaignOperationError("This deposit reference has already been used.", 409);
      }

      const priorFunding = await transaction.ledgerEntry.findFirst({
        where: {
          campaignId: id,
          entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
        },
        select: { id: true },
      });

      const feeDecision = resolveCampaignFeeOnLockEvent(
        {
          status: campaign.status,
          reviewStatus: campaign.reviewStatus,
          hasExistingFunding: Boolean(priorFunding),
          currentFeePercent: campaign.platformFeePercent,
        },
        liveFeePercent,
      );

      if (feeDecision.didLockNow) {
        await transaction.campaign.update({
          where: { id },
          data: { platformFeePercent: feeDecision.platformFeePercent },
        });
      }

      const entry = await transaction.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: adminId,
          campaignId: id,
          entryType: LedgerEntryType.BRAND_DEPOSIT,
          amountSantim: input.amountSantim,
          depositRefCode: input.depositRefCode,
          note: "Bank deposit verified by an administrator.",
        },
      });
      return { entry, alreadyVerified: false };
    });
  } catch (error) {
    if (error instanceof CampaignOperationError) throw error;
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new CampaignOperationError("This deposit reference has already been used.", 409);
    }
    throw error;
  }
}

export async function publishAdminCampaign(id: string) {
  const liveFeePercent = await getBrandServiceFeePercent();
  const campaign = await prisma.$transaction(async (transaction) => {
    const current = await transaction.campaign.findUnique({ where: { id } });
    if (!current) throw new CampaignOperationError("Campaign not found.", 404);
    if (current.status !== CampaignStatus.DRAFT && current.status !== CampaignStatus.LIVE) {
      throw new CampaignOperationError("Only draft campaigns can be published.", 409);
    }
    if (current.reviewStatus !== CampaignReviewStatus.APPROVED) {
      throw new CampaignOperationError("Admin approval is required before publishing.", 400);
    }
    if (!current.rightsConfirmedAt) {
      throw new CampaignOperationError("Copyright and ownership confirmation is required before publishing.", 400);
    }
    if (current.endsAt <= new Date()) {
      throw new CampaignOperationError("The campaign end date must be in the future.", 400);
    }

    const verifiedFunding = await transaction.ledgerEntry.findFirst({
      where: {
        brandId: current.brandId,
        campaignId: current.id,
        OR: [
          {
            entryType: LedgerEntryType.BRAND_DEPOSIT,
            depositRefCode: current.depositRefCode,
            amountSantim: current.budgetSantim,
          },
          {
            entryType: LedgerEntryType.BRAND_CREDIT,
            amountSantim: -current.budgetSantim,
          },
        ],
      },
    });
    if (!verifiedFunding) {
      throw new CampaignOperationError("A verified campaign deposit is required before publishing.", 400);
    }

    if (current.status === CampaignStatus.LIVE) return current;

    const feeDecision = resolveCampaignFeeOnLockEvent(
      {
        status: current.status,
        reviewStatus: current.reviewStatus,
        hasExistingFunding: Boolean(verifiedFunding),
        currentFeePercent: current.platformFeePercent,
      },
      liveFeePercent,
    );

    const result = await transaction.campaign.updateMany({
      where: { id, status: CampaignStatus.DRAFT, reviewStatus: CampaignReviewStatus.APPROVED },
      data: {
        status: CampaignStatus.LIVE,
        ...(feeDecision.didLockNow
          ? { platformFeePercent: feeDecision.platformFeePercent }
          : {}),
      },
    });
    if (result.count !== 1) throw new CampaignOperationError("Campaign state changed. Reload and try again.", 409);
    return {
      ...current,
      status: CampaignStatus.LIVE,
      platformFeePercent: feeDecision.platformFeePercent,
    };
  });

  return campaign;
}

export async function closeAdminCampaign(id: string) {
  return prisma.$transaction(async (transaction) => {
    const current = await transaction.campaign.findUnique({ where: { id } });
    if (!current) throw new CampaignOperationError("Campaign not found.", 404);
    if (current.status === CampaignStatus.CLOSED) {
      throw new CampaignOperationError("Campaign is already closed.", 409);
    }
    if (current.status === CampaignStatus.SETTLING) {
      return current;
    }
    if (current.status !== CampaignStatus.LIVE) {
      throw new CampaignOperationError("Only live campaigns can be closed early.", 409);
    }

    const result = await transaction.campaign.updateMany({
      where: { id, status: CampaignStatus.LIVE },
      data: { status: CampaignStatus.SETTLING },
    });
    if (result.count !== 1) {
      throw new CampaignOperationError("Campaign state changed. Reload and try again.", 409);
    }
    return { ...current, status: CampaignStatus.SETTLING };
  });
}