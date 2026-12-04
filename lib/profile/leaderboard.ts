import "server-only";

import { prisma } from "@/lib/prisma";
import {
  buildCreatorLeaderboard,
  type CreatorLeaderboardSummary,
  type LeaderboardCreatorInput,
} from "./leaderboard-math";

/**
 * Fetches creator leaderboard standings without exposing any private PII
 * (no email, Telebirr phone, or Telegram chat ID).
 */
export async function getCreatorLeaderboard(
  currentUserId: string,
  limit = 10,
): Promise<CreatorLeaderboardSummary> {
  const creators = await prisma.user.findMany({
    where: {
      role: "CREATOR",
      isBanned: false,
    },
    select: {
      id: true,
      telegramUsername: true,
      socialAccounts: {
        where: { isActive: true },
        select: { platform: true, handle: true },
        orderBy: { createdAt: "asc" },
      },
      submissions: {
        where: { status: { in: ["APPROVED", "SETTLED"] } },
        select: {
          finalViews: true,
          latestViews: true,
          payoutSantim: true,
        },
      },
    },
  });

  const inputs: LeaderboardCreatorInput[] = creators.map((creator) => {
    const primaryHandle = creator.telegramUsername
      ? `@${creator.telegramUsername}`
      : creator.socialAccounts[0]?.handle ?? `Creator #${creator.id.slice(-4).toUpperCase()}`;

    const portfolioHandle =
      creator.telegramUsername ?? creator.socialAccounts[0]?.handle ?? null;

    const platforms = Array.from(
      new Set(creator.socialAccounts.map((acc) => acc.platform)),
    );

    let totalViews = 0;
    let earnedSantim = 0;
    for (const submission of creator.submissions) {
      totalViews += submission.finalViews ?? submission.latestViews ?? 0;
      earnedSantim += submission.payoutSantim ?? 0;
    }

    return {
      userId: creator.id,
      displayName: primaryHandle,
      portfolioHandle,
      platforms,
      totalViews,
      clipCount: creator.submissions.length,
      earnedSantim,
    };
  });

  return buildCreatorLeaderboard(inputs, currentUserId, limit);
}

/**
 * Public leaderboard query for the landing page (no auth required, safe DB fallback).
 */
export async function getPublicCreatorLeaderboard(
  limit = 5,
): Promise<CreatorLeaderboardSummary["topCreators"]> {
  try {
    const summary = await getCreatorLeaderboard("", limit);
    return summary.topCreators;
  } catch {
    return [];
  }
}

