import test from "node:test";
import assert from "node:assert/strict";
import { buildCreatorLeaderboard } from "../lib/profile/leaderboard-math";

test("buildCreatorLeaderboard ranks creators by views, clips, and earnings", () => {
  const result = buildCreatorLeaderboard(
    [
      {
        userId: "u-3",
        displayName: "@zero",
        portfolioHandle: "zero",
        platforms: [],
        totalViews: 0,
        clipCount: 0,
        earnedSantim: 0,
      },
      {
        userId: "u-2",
        displayName: "@hana",
        portfolioHandle: "hana",
        platforms: ["TIKTOK"],
        totalViews: 15_000,
        clipCount: 2,
        earnedSantim: 45_000,
      },
      {
        userId: "u-1",
        displayName: "@dawit",
        portfolioHandle: "dawit",
        platforms: ["YOUTUBE", "TIKTOK"],
        totalViews: 42_000,
        clipCount: 5,
        earnedSantim: 120_000,
      },
      {
        userId: "u-4",
        displayName: "@sara",
        portfolioHandle: "sara",
        platforms: ["INSTAGRAM"],
        totalViews: 15_000,
        clipCount: 3,
        earnedSantim: 50_000,
      },
    ],
    "u-2",
    3,
  );

  assert.equal(result.topCreators.length, 3);
  assert.deepEqual(
    result.topCreators.map((c) => [c.rank, c.userId, c.isCurrentUser]),
    [
      [1, "u-1", false],
      [2, "u-4", false],
      [3, "u-2", true],
    ],
  );
  assert.equal(result.currentUser.rank, 3);
  assert.equal(result.currentUser.totalRankedCreators, 3);
  assert.equal(result.currentUser.totalCreators, 4);
  assert.equal(result.currentUser.nextRank, 2);
  assert.equal(result.currentUser.viewsToNextRank, 1);
});

test("buildCreatorLeaderboard handles unranked current user", () => {
  const result = buildCreatorLeaderboard(
    [
      {
        userId: "u-1",
        displayName: "@top",
        portfolioHandle: "top",
        platforms: ["TIKTOK"],
        totalViews: 5_000,
        clipCount: 1,
        earnedSantim: 10_000,
      },
      {
        userId: "u-me",
        displayName: "@newbie",
        portfolioHandle: "newbie",
        platforms: [],
        totalViews: 0,
        clipCount: 0,
        earnedSantim: 0,
      },
    ],
    "u-me",
  );

  assert.equal(result.currentUser.rank, null);
  assert.equal(result.currentUser.totalRankedCreators, 1);
  assert.equal(result.currentUser.nextRank, 1);
  assert.equal(result.currentUser.viewsToNextRank, 5_001);
});

