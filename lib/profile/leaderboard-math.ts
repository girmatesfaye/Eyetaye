export type LeaderboardCreatorInput = {
  userId: string;
  displayName: string;
  portfolioHandle: string | null;
  platforms: Array<"TIKTOK" | "INSTAGRAM" | "YOUTUBE">;
  totalViews: number;
  clipCount: number;
  earnedSantim: number;
};

export type LeaderboardEntry = LeaderboardCreatorInput & {
  rank: number;
  isCurrentUser: boolean;
};

export type CreatorLeaderboardSummary = {
  topCreators: LeaderboardEntry[];
  currentUser: {
    rank: number | null;
    totalRankedCreators: number;
    totalCreators: number;
    totalViews: number;
    clipCount: number;
    earnedSantim: number;
    viewsToNextRank: number | null;
    nextRank: number | null;
  };
};

/**
 * Computes a deterministic creator leaderboard ordered by verified views,
 * then settled/approved clip count, then total earnings.
 * Only creators with > 0 views or >= 1 approved/settled clip receive a numeric rank.
 */
export function buildCreatorLeaderboard(
  creators: LeaderboardCreatorInput[],
  currentUserId: string,
  limit = 10,
): CreatorLeaderboardSummary {
  const activeCreators = creators.filter(
    (creator) => creator.totalViews > 0 || creator.clipCount > 0,
  );

  const sorted = [...activeCreators].sort((a, b) => {
    if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
    if (b.clipCount !== a.clipCount) return b.clipCount - a.clipCount;
    if (b.earnedSantim !== a.earnedSantim) return b.earnedSantim - a.earnedSantim;
    return a.userId.localeCompare(b.userId);
  });

  const ranked: LeaderboardEntry[] = sorted.map((creator, index) => ({
    ...creator,
    rank: index + 1,
    isCurrentUser: creator.userId === currentUserId,
  }));

  const currentEntry = ranked.find((entry) => entry.isCurrentUser) ?? null;
  const fallbackUser = creators.find((creator) => creator.userId === currentUserId) ?? null;

  let viewsToNextRank: number | null = null;
  let nextRank: number | null = null;

  if (currentEntry && currentEntry.rank > 1) {
    const above = ranked[currentEntry.rank - 2];
    if (above) {
      nextRank = above.rank;
      viewsToNextRank = Math.max(1, above.totalViews - currentEntry.totalViews + 1);
    }
  } else if (!currentEntry && ranked.length > 0) {
    const lastRanked = ranked[ranked.length - 1];
    nextRank = lastRanked.rank;
    viewsToNextRank = Math.max(1, lastRanked.totalViews + 1);
  }

  return {
    topCreators: ranked.slice(0, Math.max(1, limit)),
    currentUser: {
      rank: currentEntry?.rank ?? null,
      totalRankedCreators: ranked.length,
      totalCreators: creators.length,
      totalViews: currentEntry?.totalViews ?? fallbackUser?.totalViews ?? 0,
      clipCount: currentEntry?.clipCount ?? fallbackUser?.clipCount ?? 0,
      earnedSantim: currentEntry?.earnedSantim ?? fallbackUser?.earnedSantim ?? 0,
      viewsToNextRank,
      nextRank,
    },
  };
}

