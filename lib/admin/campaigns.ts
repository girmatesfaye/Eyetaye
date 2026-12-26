import "server-only";

import { randomBytes } from "node:crypto";
import {
  CampaignFundingMode,
  CampaignReviewStatus,
  CampaignStatus,
  BrandWalletTxType,
  LedgerEntryType,
  Prisma,
} from "@prisma/client";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";
import { runSettleCampaign } from "@/worker/jobs/settlement";
import {
  campaignReferencesArraySchema,
  optionalBioLinkUrlSchema,
  resolveBioLinkPatch,
  resolveBioLinkState,
} from "@/lib/campaigns/references";
import { getBrandServiceFeePercent } from "@/lib/system-settings";

const campaignTypeSchema = z.enum(["CLIPPING", "MUSIC", "LOGO", "UGC"]);
const fundingModeSchema = z.enum(["PREPAID", "UNFUNDED"]);
const moderationModeSchema = z.enum(["MANUAL", "AUTO"]);
const optionalUrlSchema = z.union([z.url(), z.literal("")]).nullable().optional();
const optionalExampleVideoUrlSchema = z
  .union([z.url({ protocol: /^https$/ }).max(2048), z.literal("")])
  .nullable()
  .optional();
const optionalCoverUrlSchema = z.union([z.url({ protocol: /^https$/ }), z.literal("")]).nullable().optional();

const campaignFieldsSchema = z.object({
  title: z.string().trim().min(3).max(120),
  brief: z.string().trim().min(10).max(8000),
  assetsUrl: optionalUrlSchema,
  exampleVideoUrl: optionalExampleVideoUrlSchema,
  coverImageUrl: optionalCoverUrlSchema,
  type: campaignTypeSchema,
  fundingMode: fundingModeSchema.default("PREPAID"),
  perksSummary: z.string().trim().max(500).nullable().optional(),
  moderationMode: moderationModeSchema.default("MANUAL"),
  budgetSantim: z.number().int().nonnegative(),
  cpmSantim: z.number().int().nonnegative().nullable(),
  flatFeeSantim: z.number().int().nonnegative(),
  minViews: z.number().int().nonnegative(),
  capPerPostSantim: z.number().int().positive().nullable(),
  capPerCreatorSantim: z.number().int().positive().nullable(),
  maxSubsPerDay: z.number().int().positive().nullable(),
  categories: z.array(z.string().trim().min(1).max(50)).max(30),
  languages: z.array(z.string().trim().min(1).max(50)).max(30),
  platforms: z.array(z.enum(["TIKTOK", "INSTAGRAM", "YOUTUBE"])).max(3),
  dosRules: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  dontsRules: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  requiresBioLink: z.boolean().default(false),
  bioLinkUrl: optionalBioLinkUrlSchema,
  references: campaignReferencesArraySchema.default([]),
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
  if (value.status !== "APPROVED" && !value.explanation) {
    context.addIssue({ code: "custom", path: ["explanation"], message: "An explanation is required." });
  }
});

export class CampaignOperationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CampaignOperationError";
  }
}

const adminCampaignInclude = {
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
  submittedBy: { select: { id: true, email: true, telegramUsername: true, role: true } },
  _count: { select: { submissions: true } },
  references: {
    orderBy: { position: "asc" },
    select: { id: true, label: true, url: true, position: true },
  },
  ledgerEntries: {
    where: { entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] } },
    select: { entryType: true, depositRefCode: true, amountSantim: true },
  },
} satisfies Prisma.CampaignInclude;

type AdminCampaignRow = Prisma.CampaignGetPayload<{ include: typeof adminCampaignInclude }>;

function serializeAdminCampaign({ brand, submittedBy, _count, references, ledgerEntries, ...campaign }: AdminCampaignRow) {
  const owner = brand.memberships[0]?.user ?? null;
  let depositFundedSantim = 0;
  let creditFundedSantim = 0;
  for (const entry of ledgerEntries) {
    if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
      depositFundedSantim += entry.amountSantim;
    } else if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
      creditFundedSantim += Math.abs(entry.amountSantim);
    }
  }
  const totalFundedSantim = depositFundedSantim + creditFundedSantim;
  const depositVerified =
    campaign.fundingMode === "UNFUNDED" || totalFundedSantim >= campaign.budgetSantim;
  const fundingSource =
    creditFundedSantim > 0 && depositFundedSantim > 0
      ? ("MIXED" as const)
      : creditFundedSantim > 0
        ? ("BRAND_CREDIT" as const)
        : depositFundedSantim > 0
          ? ("JAMI_CHECKOUT" as const)
          : null;
  const submitter =
    submittedBy && submittedBy.role !== "ADMIN"
      ? {
          id: submittedBy.id,
          email: submittedBy.email,
          telegramUsername: submittedBy.telegramUsername,
        }
      : owner ??
        (submittedBy
          ? {
              id: submittedBy.id,
              email: submittedBy.email,
              telegramUsername: submittedBy.telegramUsername,
            }
          : null);
  return {
    ...campaign,
    brand: { id: brand.id, name: brand.name, owner },
    submitter,
    submissionCount: _count.submissions,
    references,
    depositVerified,
    fundingSource,
  };
}

export async function listAdminCampaigns() {
  const campaigns = await prisma.campaign.findMany({
    where: {
      NOT: {
        status: CampaignStatus.DRAFT,
        reviewStatus: CampaignReviewStatus.DRAFT,
      },
    },
    orderBy: [{ createdAt: "desc" }],
    include: adminCampaignInclude,
  });

  return campaigns.map(serializeAdminCampaign);
}

export async function getAdminCampaignById(id: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: adminCampaignInclude,
  });
  if (!campaign) throw new CampaignOperationError("Campaign not found.", 404);
  return serializeAdminCampaign(campaign);
}

export async function listAdminBrands() {
  return prisma.brand.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function createAdminCampaign(input: z.infer<typeof createCampaignSchema>, userId: string) {
  const brand = await prisma.brand.findUnique({
    where: { id: input.brandId },
    select: {
      id: true,
      memberships: {
        where: { role: "OWNER" },
        take: 1,
        orderBy: { createdAt: "asc" },
        select: { userId: true },
      },
    },
  });
  if (!brand) throw new CampaignOperationError("Brand not found.", 404);

  const {
    brandId,
    rightsConfirmed,
    references,
    requiresBioLink,
    bioLinkUrl,
    ...fields
  } = input;
  const bioLink = resolveBioLinkState({ requiresBioLink, bioLinkUrl });
  if (!bioLink.ok) {
    throw new CampaignOperationError(bioLink.error, 400);
  }
  const isUnfunded = fields.fundingMode === CampaignFundingMode.UNFUNDED;
  if (isUnfunded) {
    if (fields.budgetSantim !== 0 || fields.cpmSantim !== null || fields.flatFeeSantim !== 0) {
      throw new CampaignOperationError("Unfunded campaigns must have 0 budget and no cash payout rates.", 400);
    }
  } else if (fields.budgetSantim <= 0) {
    throw new CampaignOperationError("Budget must be greater than 0.", 400);
  }
  const platformFeePercent = isUnfunded ? 0 : await getBrandServiceFeePercent();
  const campaign = await prisma.campaign.create({
    data: {
      ...fields,
      perksSummary: isUnfunded ? fields.perksSummary?.trim() || null : null,
      assetsUrl: fields.assetsUrl || null,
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
      reviewStatus: CampaignReviewStatus.SUBMITTED,
      platformFeePercent,
      submittedById: brand.memberships[0]?.userId ?? userId,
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

  const { rightsConfirmed, resubmit, references, ...updates } = input;
  const bioLink = resolveBioLinkPatch(
    {
      requiresBioLink: campaign.requiresBioLink,
      bioLinkUrl: campaign.bioLinkUrl,
    },
    {
      requiresBioLink: input.requiresBioLink,
      bioLinkUrl: input.bioLinkUrl,
    },
  );
  if (!bioLink.ok) {
    throw new CampaignOperationError(bioLink.error, 400);
  }

  const data: Prisma.CampaignUpdateInput = {
    ...updates,
    requiresBioLink: bioLink.requiresBioLink,
    bioLinkUrl: bioLink.bioLinkUrl,
    ...(updates.assetsUrl !== undefined ? { assetsUrl: updates.assetsUrl || null } : {}),
    ...(rightsConfirmed !== undefined ? { rightsConfirmedAt: rightsConfirmed ? new Date() : null } : {}),
    ...(resubmit ? { reviewStatus: CampaignReviewStatus.SUBMITTED, reviewNote: null } : {}),
  };

  return prisma.$transaction(async (tx) => {
    if (references !== undefined) {
      await tx.campaignReference.deleteMany({ where: { campaignId: id } });
      if (references.length > 0) {
        await tx.campaignReference.createMany({
          data: references.map((ref, position) => ({
            campaignId: id,
            label: ref.label,
            url: ref.url,
            position,
          })),
        });
      }
    }
    return tx.campaign.update({ where: { id }, data });
  });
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

  return prisma.$transaction(async (tx) => {
    const updated = await tx.campaign.update({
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

    if (input.status === CampaignReviewStatus.APPROVED) {
      const rightsConfirmed = input.rightsConfirmed ?? Boolean(campaign.rightsConfirmedAt);
      if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
        if (rightsConfirmed && campaign.endsAt > new Date()) {
          await tx.campaign.update({
            where: { id },
            data: {
              status: CampaignStatus.LIVE,
              platformFeePercent: 0,
            },
          });
          return { ...updated, status: CampaignStatus.LIVE, platformFeePercent: 0 };
        }
        return updated;
      }

      const campaignFundingEntries = await tx.ledgerEntry.findMany({
        where: {
          brandId: campaign.brandId,
          campaignId: id,
          entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
        },
        select: { entryType: true, amountSantim: true },
      });
      let alreadyFundedSantim = 0;
      for (const entry of campaignFundingEntries) {
        if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
          alreadyFundedSantim += entry.amountSantim;
        } else if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
          alreadyFundedSantim += Math.abs(entry.amountSantim);
        }
      }
      const remainingToFundSantim = Math.max(0, campaign.budgetSantim - alreadyFundedSantim);
      const available = await tx.brandWalletTransaction.aggregate({
        where: { brandId: campaign.brandId },
        _sum: { amountSantim: true },
      });
      const hasFunding = remainingToFundSantim === 0 || (available._sum.amountSantim ?? 0) >= remainingToFundSantim;
      if (hasFunding && rightsConfirmed && campaign.endsAt > new Date()) {
        // Reserves reusable Brand Credit for any remaining unfunded balance and launches immediately.
        if (remainingToFundSantim > 0) {
          await tx.brandWalletTransaction.create({
            data: {
              brandId: campaign.brandId,
              campaignId: id,
              type: BrandWalletTxType.DEBIT_TO_CAMPAIGN,
              amountSantim: -remainingToFundSantim,
              fundingMethod: "CREDIT",
              note: `Campaign budget reserved: ${campaign.title}`,
              actorId: reviewerId,
            },
          });
          await tx.ledgerEntry.create({
            data: {
              brandId: campaign.brandId,
              actorId: reviewerId,
              campaignId: id,
              entryType: LedgerEntryType.BRAND_CREDIT,
              amountSantim: -remainingToFundSantim,
              note: "Funded from verified Brand Credit",
            },
          });
        }
        const feePercent = await getBrandServiceFeePercent();
        const feeDecision = resolveCampaignFeeOnLockEvent({
          status: CampaignStatus.DRAFT,
          reviewStatus: CampaignReviewStatus.APPROVED,
          hasExistingFunding: true,
          currentFeePercent: campaign.platformFeePercent,
        }, feePercent);
        await tx.campaign.update({
          where: { id },
          data: {
            status: CampaignStatus.LIVE,
            ...(feeDecision.didLockNow ? { platformFeePercent: feeDecision.platformFeePercent } : {}),
          },
        });
        return { ...updated, status: CampaignStatus.LIVE, platformFeePercent: feeDecision.platformFeePercent };
      }
    }

    // Restores pre-launch funding (Brand Credit or JamiDev deposit) to the reusable Brand Wallet when an admin rejects its campaign.
    if (input.status === CampaignReviewStatus.REJECTED) {
      if (campaign.fundingMode === CampaignFundingMode.UNFUNDED) {
        if (campaign.unfundedCreditConsumed) {
          await tx.brand.update({
            where: { id: campaign.brandId },
            data: { unfundedCampaignCredits: { increment: 1 } },
          });
          const updatedRejected = await tx.campaign.update({
            where: { id },
            data: { unfundedCreditConsumed: false },
          });
          return updatedRejected;
        }
        return updated;
      }

      const alreadyRestored = await tx.brandWalletTransaction.findFirst({
        where: { campaignId: id, type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN },
        select: { id: true },
      });
      if (!alreadyRestored) {
        const fundingEntries = await tx.ledgerEntry.findMany({
          where: {
            campaignId: id,
            entryType: { in: [LedgerEntryType.BRAND_CREDIT, LedgerEntryType.BRAND_DEPOSIT] },
          },
          select: { entryType: true, amountSantim: true },
        });
        let creditSantim = 0;
        let depositSantim = 0;
        for (const entry of fundingEntries) {
          if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
            creditSantim += Math.abs(entry.amountSantim);
          } else if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
            depositSantim += entry.amountSantim;
          }
        }
        const totalRestoreSantim = creditSantim + depositSantim;
        if (totalRestoreSantim > 0) {
          const fundingMethod = depositSantim > 0 && creditSantim === 0 ? "JAMI" : creditSantim > 0 && depositSantim === 0 ? "CREDIT" : "MIXED";
          await tx.brandWalletTransaction.create({
            data: {
              brandId: campaign.brandId,
              campaignId: id,
              type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
              amountSantim: totalRestoreSantim,
              fundingMethod,
              note: `Brand Credit restored after campaign rejection: ${campaign.title}`,
              actorId: reviewerId,
            },
          });
          await tx.ledgerEntry.create({
            data: {
              brandId: campaign.brandId,
              actorId: reviewerId,
              campaignId: id,
              entryType: LedgerEntryType.BRAND_CREDIT,
              amountSantim: totalRestoreSantim,
              note: "Pre-launch campaign funding returned to Brand Wallet after campaign rejection.",
            },
          });
        }
      }
    }
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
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
    if (current.status === CampaignStatus.LIVE) return current;

    if (current.fundingMode === CampaignFundingMode.UNFUNDED) {
      const result = await transaction.campaign.updateMany({
        where: { id, status: CampaignStatus.DRAFT, reviewStatus: CampaignReviewStatus.APPROVED },
        data: {
          status: CampaignStatus.LIVE,
          platformFeePercent: 0,
        },
      });
      if (result.count !== 1) {
        throw new CampaignOperationError("Campaign state changed. Reload and try again.", 409);
      }
      return {
        ...current,
        status: CampaignStatus.LIVE,
        platformFeePercent: 0,
      };
    }

    const fundingEntries = await transaction.ledgerEntry.findMany({
      where: {
        brandId: current.brandId,
        campaignId: current.id,
        entryType: { in: [LedgerEntryType.BRAND_DEPOSIT, LedgerEntryType.BRAND_CREDIT] },
      },
      select: { entryType: true, amountSantim: true },
    });
    let alreadyFundedSantim = 0;
    for (const entry of fundingEntries) {
      if (entry.entryType === LedgerEntryType.BRAND_DEPOSIT && entry.amountSantim > 0) {
        alreadyFundedSantim += entry.amountSantim;
      } else if (entry.entryType === LedgerEntryType.BRAND_CREDIT && entry.amountSantim < 0) {
        alreadyFundedSantim += Math.abs(entry.amountSantim);
      }
    }
    const remainingToFundSantim = Math.max(0, current.budgetSantim - alreadyFundedSantim);
    const verifiedFunding = remainingToFundSantim === 0;
    if (!verifiedFunding) {
      const walletBalance = await transaction.brandWalletTransaction.aggregate({
        where: { brandId: current.brandId },
        _sum: { amountSantim: true },
      });
      if ((walletBalance._sum.amountSantim ?? 0) < remainingToFundSantim) {
        throw new CampaignOperationError("Verified Brand Credit must cover the remaining campaign budget before publishing.", 400);
      }
      // Reserves previously verified top-ups atomically when an approved campaign is launched later.
      await transaction.brandWalletTransaction.create({
        data: {
          brandId: current.brandId,
          campaignId: current.id,
          type: BrandWalletTxType.DEBIT_TO_CAMPAIGN,
          amountSantim: -remainingToFundSantim,
          fundingMethod: "CREDIT",
          note: `Campaign budget reserved: ${current.title}`,
          actorId: "SYSTEM",
        },
      });
      await transaction.ledgerEntry.create({
        data: {
          brandId: current.brandId,
          campaignId: current.id,
          entryType: LedgerEntryType.BRAND_CREDIT,
          amountSantim: -remainingToFundSantim,
          note: "Funded from verified Brand Credit",
        },
      });
    }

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

  revalidateTag("public-campaigns", "max");
  return campaign;
}

export async function closeAdminCampaign(id: string) {
  const closed = await prisma.$transaction(async (transaction) => {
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
      data: {
        status: CampaignStatus.SETTLING,
        closeReason: "ADMIN",
      },
    });
    if (result.count !== 1) {
      throw new CampaignOperationError("Campaign state changed. Reload and try again.", 409);
    }
    return { ...current, status: CampaignStatus.SETTLING };
  });
  revalidateTag("public-campaigns", "max");

  // Run settlement immediately so admin-closed campaigns settle and return leftover budget
  // to the brand wallet right away without getting stuck in SETTLING.
  await runSettleCampaign(id);

  const settled = await prisma.campaign.findUnique({ where: { id } });
  return settled ?? closed;
}
