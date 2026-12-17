import "server-only";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  hasActiveUnfundedAccess,
  type BrandUnfundedAccessState,
} from "./unfunded-access-math";

export { hasActiveUnfundedAccess, type BrandUnfundedAccessState };

export class UnfundedAccessError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "UnfundedAccessError";
  }
}

export async function getBrandUnfundedAccessStatus(brandId: string) {
  const brand = await prisma.brand.findUnique({
    where: { id: brandId },
    select: {
      unfundedCampaignCredits: true,
      unfundedAccessExpiresAt: true,
    },
  });

  if (!brand) {
    throw new UnfundedAccessError("Brand workspace not found.", 404);
  }

  return {
    unfundedCampaignCredits: brand.unfundedCampaignCredits,
    unfundedAccessExpiresAt: brand.unfundedAccessExpiresAt,
    hasActiveAccess: hasActiveUnfundedAccess(brand),
  };
}

export async function redeemUnfundedAccessCode(
  brandId: string,
  userId: string,
  rawCode: string,
) {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    throw new UnfundedAccessError("Partner pass code is required.", 400);
  }

  const now = new Date();

  try {
    return await prisma.$transaction(
      async (tx) => {
        const codeRecord = await tx.unfundedAccessCode.findUnique({
          where: { code },
          select: {
            id: true,
            code: true,
            creditsGranted: true,
            maxRedemptions: true,
            usedCount: true,
            expiresAt: true,
            brandId: true,
            isRevoked: true,
          },
        });

        if (!codeRecord) {
          throw new UnfundedAccessError("Invalid partner pass code.", 404);
        }

        if (codeRecord.isRevoked) {
          throw new UnfundedAccessError("This partner pass code has been revoked.", 400);
        }

        if (codeRecord.expiresAt && codeRecord.expiresAt.getTime() <= now.getTime()) {
          throw new UnfundedAccessError("This partner pass code has expired.", 400);
        }

        if (codeRecord.usedCount >= codeRecord.maxRedemptions) {
          throw new UnfundedAccessError(
            "This partner pass code has reached its maximum redemptions.",
            400,
          );
        }

        if (codeRecord.brandId && codeRecord.brandId !== brandId) {
          throw new UnfundedAccessError(
            "This partner pass code is restricted to another brand.",
            403,
          );
        }

        const existingRedemption = await tx.unfundedCodeRedemption.findUnique({
          where: {
            codeId_brandId: {
              codeId: codeRecord.id,
              brandId,
            },
          },
          select: { id: true },
        });

        if (existingRedemption) {
          throw new UnfundedAccessError(
            "Your brand has already redeemed this partner pass code.",
            409,
          );
        }

        const brand = await tx.brand.findUnique({
          where: { id: brandId },
          select: {
            id: true,
            unfundedAccessExpiresAt: true,
          },
        });

        if (!brand) {
          throw new UnfundedAccessError("Brand workspace not found.", 404);
        }

        await tx.unfundedCodeRedemption.create({
          data: {
            codeId: codeRecord.id,
            brandId,
            redeemedByUserId: userId,
            creditsGranted: codeRecord.creditsGranted,
          },
        });

        await tx.unfundedAccessCode.update({
          where: { id: codeRecord.id },
          data: {
            usedCount: { increment: 1 },
          },
        });

        let nextExpiresAt = brand.unfundedAccessExpiresAt;
        if (codeRecord.expiresAt) {
          if (
            !brand.unfundedAccessExpiresAt ||
            codeRecord.expiresAt.getTime() > brand.unfundedAccessExpiresAt.getTime()
          ) {
            nextExpiresAt = codeRecord.expiresAt;
          }
        }

        const updatedBrand = await tx.brand.update({
          where: { id: brandId },
          data: {
            unfundedCampaignCredits: { increment: codeRecord.creditsGranted },
            unfundedAccessExpiresAt: nextExpiresAt,
          },
          select: {
            unfundedCampaignCredits: true,
            unfundedAccessExpiresAt: true,
          },
        });

        return {
          unfundedCampaignCredits: updatedBrand.unfundedCampaignCredits,
          unfundedAccessExpiresAt: updatedBrand.unfundedAccessExpiresAt,
          hasActiveAccess: hasActiveUnfundedAccess(updatedBrand, now),
          creditsAdded: codeRecord.creditsGranted,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof UnfundedAccessError) {
      throw error;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new UnfundedAccessError(
        "Your brand has already redeemed this partner pass code.",
        409,
      );
    }
    throw error;
  }
}
