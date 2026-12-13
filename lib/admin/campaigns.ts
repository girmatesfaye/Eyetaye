import "server-only";

import { randomBytes } from "node:crypto";
import {
  CampaignReviewStatus,
  CampaignStatus,
  BrandWalletTxType,
  LedgerEntryType,
  // Enum for manual transfer proof review states.
  ManualTransferProofStatus,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { resolveCampaignFeeOnLockEvent } from "@/lib/campaigns/fee-lock";
// Helpers for bank receipt portal links and verification method validation.
import { getBankTransferInstructions } from "@/lib/brand/bank-instructions";
import {
  campaignReferencesArraySchema,
  optionalBioLinkUrlSchema,
  resolveBioLinkPatch,
  resolveBioLinkState,
} from "@/lib/campaigns/references";
import {
  buildBankReceiptLookupUrl,
  VERIFICATION_METHODS,
} from "@/lib/brand/transfer-proof";
import { getBrandServiceFeePercent } from "@/lib/system-settings";

const campaignTypeSchema = z.enum(["CLIPPING", "MUSIC", "LOGO", "UGC"]);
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
  moderationMode: moderationModeSchema.default("MANUAL"),
  budgetSantim: z.number().int().positive(),
  cpmSantim: z.number().int().nonnegative().nullable(),
  flatFeeSantim: z.number().int().nonnegative(),
  minViews: z.number().int().positive(),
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
  if (!value.explanation) {
    context.addIssue({ code: "custom", path: ["explanation"], message: "An explanation is required." });
  }
});

export const verifyDepositSchema = z.object({
  depositRefCode: z.string().trim().min(4).max(40),
  amountSantim: z.number().int().positive(),
  // Optional verification method and proof ID when confirming a brand-submitted transfer proof.
  verificationMethod: z
    .enum(VERIFICATION_METHODS.map((item) => item.value) as [string, ...string[]])
    .optional(),
  proofId: z.string().min(1).optional(),
}).strict();

// Validation schema for admin clarification requests or rejections on a submitted transfer proof.
export const reviewTransferProofSchema = z.object({
  action: z.enum(["NEEDS_CLARIFICATION", "REJECTED"]),
  adminNote: z.string().trim().min(3, "Please provide a clear reason for the brand.").max(500),
}).strict();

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
  // Include the latest manual transfer proof for admin verification and audit display.
  transferProofs: {
    orderBy: { createdAt: "desc" },
    take: 1,
    include: {
      reviewedBy: { select: { id: true, email: true } },
    },
  },
  // Include the latest linked wallet top-up so Brand Credit-funded campaigns show their verified bank receipt.
  walletTopUps: {
    orderBy: { createdAt: "desc" },
    take: 1,
    include: {
      reviewedBy: { select: { id: true, email: true } },
    },
  },
} satisfies Prisma.CampaignInclude;

type AdminCampaignRow = Prisma.CampaignGetPayload<{ include: typeof adminCampaignInclude }>;

function serializeAdminCampaign({ brand, submittedBy, _count, references, ledgerEntries, transferProofs, walletTopUps, ...campaign }: AdminCampaignRow) {
  const owner = brand.memberships[0]?.user ?? null;
  const latestProof = transferProofs[0] ?? null;
  const latestTopUp = walletTopUps[0] ?? null;
  const receiverAccountNumber = getBankTransferInstructions().accountNumber;
  const hasDirectDeposit = ledgerEntries.some(
    (entry) =>
      entry.entryType === LedgerEntryType.BRAND_DEPOSIT &&
      entry.depositRefCode === campaign.depositRefCode &&
      entry.amountSantim === campaign.budgetSantim,
  );
  const hasBrandCreditFunding = ledgerEntries.some(
    (entry) =>
      entry.entryType === LedgerEntryType.BRAND_CREDIT &&
      entry.amountSantim === -campaign.budgetSantim,
  );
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
    depositVerified: hasDirectDeposit || hasBrandCreditFunding,
    fundingSource: hasBrandCreditFunding
      ? ("BRAND_CREDIT" as const)
      : hasDirectDeposit
        ? ("BANK_DEPOSIT" as const)
        : null,
    // Serialized manual transfer proof with precomputed 1-click bank receipt lookup URL.
    transferProof: latestProof
      ? {
          id: latestProof.id,
          channel: latestProof.channel,
          bankTransactionId: latestProof.bankTransactionId,
          receiptUrl: latestProof.receiptUrl,
          senderName: latestProof.senderName,
          amountSantim: latestProof.amountSantim,
          status: latestProof.status,
          adminNote: latestProof.adminNote,
          verificationMethod: latestProof.verificationMethod,
          reviewedByEmail: latestProof.reviewedBy?.email ?? null,
          reviewedAt: latestProof.reviewedAt?.toISOString() ?? null,
          createdAt: latestProof.createdAt.toISOString(),
          bankReceiptLookupUrl: buildBankReceiptLookupUrl(
            latestProof.channel,
            latestProof.bankTransactionId,
            receiverAccountNumber,
          ),
        }
      : null,
    walletTopUp: latestTopUp
      ? {
          id: latestTopUp.id,
          channel: latestTopUp.channel,
          referenceCode: latestTopUp.referenceCode,
          bankTransactionId: latestTopUp.bankTransactionId,
          receiptUrl: latestTopUp.receiptUrl,
          senderName: latestTopUp.senderName,
          amountSantim: latestTopUp.amountSantim,
          status: latestTopUp.status,
          adminNote: latestTopUp.adminNote,
          verificationMethod: latestTopUp.verificationMethod,
          reviewedByEmail: latestTopUp.reviewedBy?.email ?? null,
          reviewedAt: latestTopUp.reviewedAt?.toISOString() ?? null,
          createdAt: latestTopUp.createdAt.toISOString(),
          bankReceiptLookupUrl:
            latestTopUp.channel && latestTopUp.bankTransactionId
              ? buildBankReceiptLookupUrl(
                  latestTopUp.channel,
                  latestTopUp.bankTransactionId,
                  receiverAccountNumber,
                )
              : null,
        }
      : null,
  };
}

export async function listAdminCampaigns() {
  const campaigns = await prisma.campaign.findMany({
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
  const platformFeePercent = await getBrandServiceFeePercent();
  const campaign = await prisma.campaign.create({
    data: {
      ...fields,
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
      const funding = await tx.ledgerEntry.findFirst({
        where: {
          brandId: campaign.brandId,
          campaignId: id,
          OR: [
            { entryType: LedgerEntryType.BRAND_DEPOSIT, depositRefCode: campaign.depositRefCode, amountSantim: campaign.budgetSantim },
            { entryType: LedgerEntryType.BRAND_CREDIT, amountSantim: -campaign.budgetSantim },
          ],
        },
      });
      const available = await tx.brandWalletTransaction.aggregate({
        where: { brandId: campaign.brandId },
        _sum: { amountSantim: true },
      });
      const hasFunding = Boolean(funding) || (available._sum.amountSantim ?? 0) >= campaign.budgetSantim;
      const rightsConfirmed = input.rightsConfirmed ?? Boolean(campaign.rightsConfirmedAt);
      if (hasFunding && rightsConfirmed && campaign.endsAt > new Date()) {
        // Reserves reusable Brand Credit and launches immediately when a reviewed campaign is fully funded.
        if (!funding) {
          await tx.brandWalletTransaction.create({
            data: {
              brandId: campaign.brandId,
              campaignId: id,
              type: BrandWalletTxType.DEBIT_TO_CAMPAIGN,
              amountSantim: -campaign.budgetSantim,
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
              amountSantim: -campaign.budgetSantim,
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

    // Restores pre-launch Brand Credit to the reusable wallet when an admin rejects its campaign.
    if (input.status === CampaignReviewStatus.REJECTED) {
      const allocation = await tx.ledgerEntry.findFirst({
        where: { campaignId: id, entryType: LedgerEntryType.BRAND_CREDIT, amountSantim: { lt: 0 } },
      });
      if (allocation) {
        const amountSantim = Math.abs(allocation.amountSantim);
        await tx.brandWalletTransaction.create({
          data: {
            brandId: campaign.brandId,
            campaignId: id,
            type: BrandWalletTxType.CREDIT_FROM_CAMPAIGN,
            amountSantim,
            fundingMethod: "CREDIT",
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
            amountSantim,
            note: "Pre-launch Brand Credit returned to the wallet after campaign rejection.",
          },
        });
      }
    }
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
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

      // Mark any matching manual transfer proof as verified and attach its transaction ID to the ledger note.
      const targetProof = input.proofId
        ? await transaction.manualTransferProof.findFirst({
            where: { id: input.proofId, campaignId: id },
          })
        : await transaction.manualTransferProof.findFirst({
            where: {
              campaignId: id,
              status: { in: [ManualTransferProofStatus.SUBMITTED, ManualTransferProofStatus.NEEDS_CLARIFICATION] },
            },
            orderBy: { createdAt: "desc" },
          });

      const method = input.verificationMethod ?? "MANUAL_CHECK";
      if (targetProof) {
        await transaction.manualTransferProof.update({
          where: { id: targetProof.id },
          data: {
            status: ManualTransferProofStatus.VERIFIED,
            verificationMethod: method,
            reviewedById: adminId,
            reviewedAt: new Date(),
            adminNote: null,
          },
        });
      }

      const note = targetProof
        ? `Bank deposit verified by admin (${method}) for ${targetProof.channel} tx ${targetProof.bankTransactionId}.`
        : "Bank deposit verified by an administrator.";

      const entry = await transaction.ledgerEntry.create({
        data: {
          brandId: campaign.brandId,
          actorId: adminId,
          campaignId: id,
          entryType: LedgerEntryType.BRAND_DEPOSIT,
          amountSantim: input.amountSantim,
          depositRefCode: input.depositRefCode,
          note,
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
    if (current.status === CampaignStatus.LIVE) return current;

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
      const walletBalance = await transaction.brandWalletTransaction.aggregate({
        where: { brandId: current.brandId },
        _sum: { amountSantim: true },
      });
      if ((walletBalance._sum.amountSantim ?? 0) < current.budgetSantim) {
        throw new CampaignOperationError("Verified Brand Credit must cover the full campaign budget before publishing.", 400);
      }
      // Reserves previously verified top-ups atomically when an approved campaign is launched later.
      await transaction.brandWalletTransaction.create({
        data: {
          brandId: current.brandId,
          campaignId: current.id,
          type: BrandWalletTxType.DEBIT_TO_CAMPAIGN,
          amountSantim: -current.budgetSantim,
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
          amountSantim: -current.budgetSantim,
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
}

// Updates the latest manual transfer proof status to NEEDS_CLARIFICATION or REJECTED with an admin note.
export async function reviewAdminTransferProof(
  campaignId: string,
  input: z.infer<typeof reviewTransferProofSchema>,
  adminId: string,
) {
  return prisma.$transaction(async (transaction) => {
    const campaign = await transaction.campaign.findUnique({
      where: { id: campaignId },
      select: { id: true, status: true },
    });
    if (!campaign) throw new CampaignOperationError("Campaign not found.", 404);
    if (campaign.status !== CampaignStatus.DRAFT) {
      throw new CampaignOperationError("Transfer proofs can only be reviewed for draft campaigns.", 409);
    }

    const latestProof = await transaction.manualTransferProof.findFirst({
      where: { campaignId },
      orderBy: { createdAt: "desc" },
    });
    if (!latestProof) {
      throw new CampaignOperationError("No transfer proof has been submitted for this campaign.", 404);
    }
    if (latestProof.status === ManualTransferProofStatus.VERIFIED) {
      throw new CampaignOperationError("This transfer proof is already verified.", 409);
    }

    const nextStatus =
      input.action === "REJECTED"
        ? ManualTransferProofStatus.REJECTED
        : ManualTransferProofStatus.NEEDS_CLARIFICATION;

    const updated = await transaction.manualTransferProof.update({
      where: { id: latestProof.id },
      data: {
        status: nextStatus,
        adminNote: input.adminNote,
        reviewedById: adminId,
        reviewedAt: new Date(),
      },
    });

    return {
      id: updated.id,
      status: updated.status,
      adminNote: updated.adminNote,
      reviewedAt: updated.reviewedAt?.toISOString() ?? null,
    };
  });
}
