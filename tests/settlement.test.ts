import test from "node:test";
import assert from "node:assert/strict";
import { computeCampaignSettlement, type SettlementCampaignConfig } from "../lib/ledger/settlement";

function baseCampaign(overrides: Partial<SettlementCampaignConfig> = {}): SettlementCampaignConfig {
  return {
    budgetSantim: 110_000, // max creator spend = 100_000, max fee = 10_000
    platformFeePercent: 10,
    flatFeeSantim: 0,
    cpmSantim: 10_000, // 100 ETB per 1,000 views
    minViews: 1_000,
    capPerPostSantim: null,
    capPerCreatorSantim: null,
    minEtSharePct: 0,
    ...overrides,
  };
}

test("pays 0 santim when countable views are below minViews", () => {
  const result = computeCampaignSettlement(baseCampaign({ minViews: 2_000 }), [
    {
      id: "sub-1",
      userId: "user-1",
      baselineViews: 500,
      finalViews: 2_499, // countable = 1,999 < 2,000
      etSharePct: 80,
      approvedAt: new Date("2026-11-29T10:00:00Z"),
    },
  ]);

  assert.equal(result.submissions[0]?.payoutSantim, 0);
  assert.equal(result.totalCreatorPayoutSantim, 0);
  assert.equal(result.platformFeeSantim, 0);
  assert.equal(result.brandRefundSantim, 110_000);
});

test("pays 0 santim when Ethiopia audience share is below minEtSharePct, and skips check when etSharePct is null", () => {
  const result = computeCampaignSettlement(baseCampaign({ minEtSharePct: 50 }), [
    {
      id: "sub-1",
      userId: "user-1",
      baselineViews: 0,
      finalViews: 5_000,
      etSharePct: 49,
      approvedAt: new Date("2026-11-29T10:00:00Z"),
    },
    {
      id: "sub-2",
      userId: "user-2",
      baselineViews: 0,
      finalViews: 5_000,
      etSharePct: null,
      approvedAt: new Date("2026-11-29T10:01:00Z"),
    },
  ]);

  assert.equal(result.submissions[0]?.payoutSantim, 0);
  assert.equal(result.submissions[1]?.payoutSantim, 50_000);
  assert.equal(result.totalCreatorPayoutSantim, 50_000);
  assert.equal(result.platformFeeSantim, 5_000);
  assert.equal(result.brandRefundSantim, 110_000 - 55_000);
});

test("computes hybrid flatFee + CPM payout accurately", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ flatFeeSantim: 5_000, cpmSantim: 2_000, minViews: 1_000 }),
    [
      {
        id: "sub-1",
        userId: "user-1",
        baselineViews: 1_000,
        finalViews: 4_500, // countable = 3,500 -> CPM = 7,000 + flat 5,000 = 12,000
        etSharePct: 70,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
    ],
  );

  assert.equal(result.submissions[0]?.countableViews, 3_500);
  assert.equal(result.submissions[0]?.payoutSantim, 12_000);
  assert.equal(result.totalCreatorPayoutSantim, 12_000);
  assert.equal(result.platformFeeSantim, 1_200);
  assert.equal(result.totalSpentSantim, 13_200);
  assert.equal(result.brandRefundSantim, 110_000 - 13_200);
});

test("enforces capPerPostSantim", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ flatFeeSantim: 5_000, cpmSantim: 10_000, capPerPostSantim: 25_000 }),
    [
      {
        id: "sub-1",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 10_000, // raw = 5,000 + 100,000 = 105,000 -> clamped to 25,000
        etSharePct: 90,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
    ],
  );

  assert.equal(result.submissions[0]?.payoutSantim, 25_000);
  assert.equal(result.platformFeeSantim, 2_500);
  assert.equal(result.brandRefundSantim, 110_000 - 27_500);
});

test("enforces capPerCreatorSantim across multiple posts by the same creator", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ cpmSantim: 10_000, capPerCreatorSantim: 35_000 }),
    [
      {
        id: "sub-late",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 3_000, // 30,000 raw -> clamped to remaining 15,000
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T11:00:00Z"),
      },
      {
        id: "sub-early",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 2_000, // 20,000 raw -> approved earlier, gets full 20,000
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
      {
        id: "sub-third",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 2_000, // remaining creator cap = 0
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T12:00:00Z"),
      },
    ],
  );

  assert.deepEqual(
    result.submissions.map((s) => ({ id: s.id, payout: s.payoutSantim })),
    [
      { id: "sub-early", payout: 20_000 },
      { id: "sub-late", payout: 15_000 },
      { id: "sub-third", payout: 0 },
    ],
  );
  assert.equal(result.totalCreatorPayoutSantim, 35_000);
});

test("prioritizes earlier approved submissions on partial budget exhaustion without exceeding budget", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ budgetSantim: 100_000, cpmSantim: 10_000 }), // maxCreatorSpend = 90_909
    [
      {
        id: "sub-2",
        userId: "user-2",
        baselineViews: 0,
        finalViews: 5_000, // 50,000 raw -> clamped to 30,909
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:05:00Z"),
      },
      {
        id: "sub-1",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 6_000, // 60,000 raw -> gets 60,000
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
      {
        id: "sub-3",
        userId: "user-3",
        baselineViews: 0,
        finalViews: 2_000, // 0 left
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:10:00Z"),
      },
    ],
  );

  assert.deepEqual(
    result.submissions.map((s) => ({ id: s.id, payout: s.payoutSantim })),
    [
      { id: "sub-1", payout: 60_000 },
      { id: "sub-2", payout: 30_909 },
      { id: "sub-3", payout: 0 },
    ],
  );
  assert.equal(result.totalCreatorPayoutSantim, 90_909);
  assert.equal(result.platformFeeSantim, 9_090);
  assert.equal(result.totalSpentSantim, 99_999);
  assert.equal(result.brandRefundSantim, 1);
});

test("issues 100% unspent refund when no submissions qualify", () => {
  const result = computeCampaignSettlement(baseCampaign({ budgetSantim: 500_000 }), []);

  assert.equal(result.submissions.length, 0);
  assert.equal(result.totalCreatorPayoutSantim, 0);
  assert.equal(result.platformFeeSantim, 0);
  assert.equal(result.totalSpentSantim, 0);
  assert.equal(result.brandRefundSantim, 500_000);
});

test("unlocks full budget for creators and writes 0 platform fee at 0%", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ budgetSantim: 100_000, platformFeePercent: 0, cpmSantim: 10_000 }),
    [
      {
        id: "sub-1",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 12_000, // raw 120,000 -> capped at full 100,000 budget
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
    ],
  );

  assert.equal(result.maxCreatorSpendSantim, 100_000);
  assert.equal(result.totalCreatorPayoutSantim, 100_000);
  assert.equal(result.platformFeeSantim, 0);
  assert.equal(result.totalSpentSantim, 100_000);
  assert.equal(result.brandRefundSantim, 0);
});

test("computes 5% platform fee and creator pool cap accurately", () => {
  const result = computeCampaignSettlement(
    baseCampaign({ budgetSantim: 1_000_000, platformFeePercent: 5, cpmSantim: 10_000 }),
    [
      {
        id: "sub-1",
        userId: "user-1",
        baselineViews: 0,
        finalViews: 100_000, // raw 1,000,000 -> capped at floor(1,000,000 * 100 / 105) = 952,380
        etSharePct: 80,
        approvedAt: new Date("2026-11-29T10:00:00Z"),
      },
    ],
  );

  assert.equal(result.maxCreatorSpendSantim, 952_380);
  assert.equal(result.totalCreatorPayoutSantim, 952_380);
  assert.equal(result.platformFeeSantim, 47_619);
  assert.equal(result.totalSpentSantim, 999_999);
  assert.equal(result.brandRefundSantim, 1);
});

