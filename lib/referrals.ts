// Creator referral attribution and atomic first-settlement referral bonus helpers.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const REFERRAL_COOKIE_NAME = "klipet_ref";
export const REFERRAL_BONUS_SANTIM = 5_000; // 50 ETB

export async function resolveReferrerUserId(
  rawCode: string | null | undefined,
  excludeUserId?: string,
): Promise<string | null> {
  const code = rawCode?.trim().replace(/^@/, "");
  if (!code || code.length > 100) return null;

  const referrer = await prisma.user.findFirst({
    where: {
      role: "CREATOR",
      isBanned: false,
      OR: [
        { telegramUsername: { equals: code, mode: "insensitive" } },
        { id: code },
      ],
    },
    select: { id: true },
  });

  if (!referrer) return null;
  if (excludeUserId && referrer.id === excludeUserId) return null;
  return referrer.id;
}

export async function creditReferralBonusIfEligible(
  tx: Prisma.TransactionClient,
  params: {
    referredUserId: string;
    submissionId: string;
    campaignId: string;
  },
): Promise<boolean> {
  const referredUser = await tx.user.findUnique({
    where: { id: params.referredUserId },
    select: { referredByUserId: true },
  });
  if (!referredUser?.referredByUserId || referredUser.referredByUserId === params.referredUserId) {
    return false;
  }

  const existingReward = await tx.referralReward.findUnique({
    where: { referredUserId: params.referredUserId },
    select: { id: true },
  });
  if (existingReward) return false;

  const entry = await tx.ledgerEntry.create({
    data: {
      campaignId: params.campaignId,
      userId: referredUser.referredByUserId,
      submissionId: params.submissionId,
      entryType: "CREATOR_EARNING",
      amountSantim: REFERRAL_BONUS_SANTIM,
      note: "Creator referral bonus (referred creator first paid settlement).",
    },
    select: { id: true },
  });

  await tx.referralReward.create({
    data: {
      referrerUserId: referredUser.referredByUserId,
      referredUserId: params.referredUserId,
      submissionId: params.submissionId,
      amountSantim: REFERRAL_BONUS_SANTIM,
      ledgerEntryId: entry.id,
    },
  });

  return true;
}

