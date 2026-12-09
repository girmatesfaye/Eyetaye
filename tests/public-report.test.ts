import assert from "node:assert/strict";
import test from "node:test";
import { buildPublicCampaignReport } from "../lib/reports/public-report-math";

test("buildPublicCampaignReport computes exact ledger-backed fee split and unspent refund when CLOSED", () => {
  const report = buildPublicCampaignReport({
    brandName: "Habesha Coffee",
    brandWebsite: "https://habeshacoffee.et",
    title: "Addis Roast Launch",
    type: "CLIPPING",
    status: "CLOSED",
    platforms: ["TIKTOK", "INSTAGRAM"],
    createdAt: new Date("2026-11-01T00:00:00Z"),
    endsAt: new Date("2026-11-15T00:00:00Z"),
    budgetSantim: 1000000, // 10,000 ETB
    spentSantim: 550000,
    platformFeePercent: 10,
    cpmSantim: 5000,
    flatFeeSantim: 0,
    minViews: 1000,
    minEtSharePct: 50,
    submissions: [
      {
        id: "sub-1",
        userId: "user-1",
        platform: "TIKTOK",
        handle: "@clipper_one",
        postUrl: "https://www.tiktok.com/@clipper_one/video/1",
        status: "SETTLED",
        baselineViews: 500,
        finalViews: 20500,
        payoutSantim: 100000,
        approvedAt: new Date("2026-11-02T10:00:00Z"),
        submittedAt: new Date("2026-11-02T09:00:00Z"),
      },
      {
        id: "sub-2",
        userId: "user-1",
        platform: "INSTAGRAM",
        handle: "@clipper_one_ig",
        postUrl: "https://www.instagram.com/reel/abc",
        status: "SETTLED",
        baselineViews: 0,
        finalViews: 80000,
        payoutSantim: 400000,
        approvedAt: new Date("2026-11-03T10:00:00Z"),
        submittedAt: new Date("2026-11-03T09:00:00Z"),
      },
      {
        id: "sub-3",
        userId: "user-2",
        platform: "YOUTUBE",
        handle: "creator_two",
        postUrl: "https://youtube.com/shorts/xyz",
        status: "REJECTED",
        baselineViews: 100,
        finalViews: 99999,
        payoutSantim: 0,
        approvedAt: null,
        submittedAt: new Date("2026-11-04T09:00:00Z"),
      },
    ],
    ledgerEntries: [
      { entryType: "BRAND_DEPOSIT", amountSantim: 1000000 },
      { entryType: "CREATOR_EARNING", amountSantim: 100000 },
      { entryType: "CREATOR_EARNING", amountSantim: 400000 },
      { entryType: "PLATFORM_FEE", amountSantim: 50000 },
      { entryType: "BRAND_REFUND", amountSantim: -450000 },
    ],
  });

  assert.equal(report.metrics.totalApprovedClips, 2);
  assert.equal(report.metrics.activeCreators, 1);
  assert.equal(report.metrics.totalVerifiedViews, 100000);
  assert.equal(report.metrics.budgetSpentSantim, 550000);
  assert.equal(report.metrics.utilizationPct, 55);

  assert.equal(report.financials.creatorPayoutsSantim, 500000);
  assert.equal(report.financials.platformFeeSantim, 50000);
  assert.equal(report.financials.unspentRefundSantim, 450000);
  assert.equal(report.financials.isSettled, true);

  assert.equal(report.topClips.length, 2);
  assert.equal(report.topClips[0].id, "sub-2");
  assert.equal(report.topClips[0].verifiedViews, 80000);
  assert.equal(report.topClips[1].id, "sub-1");
  assert.equal(report.topClips[1].verifiedViews, 20000);

  // Ensure no userId or private fields are leaked on topClips
  assert.equal("userId" in report.topClips[0], false);
});

test("buildPublicCampaignReport keeps unspentRefundSantim null while LIVE", () => {
  const report = buildPublicCampaignReport({
    brandName: "Selam Sounds",
    brandWebsite: null,
    title: "New Single Promo",
    type: "MUSIC",
    status: "LIVE",
    platforms: ["TIKTOK"],
    createdAt: new Date("2026-11-20T00:00:00Z"),
    endsAt: new Date("2026-12-05T00:00:00Z"),
    budgetSantim: 500000,
    spentSantim: 0,
    platformFeePercent: 5,
    cpmSantim: 4000,
    flatFeeSantim: 2500,
    minViews: 500,
    minEtSharePct: 0,
    submissions: [
      {
        id: "sub-live-1",
        userId: "user-9",
        platform: "TIKTOK",
        handle: "@music_clipper",
        postUrl: "https://www.tiktok.com/@music_clipper/video/9",
        status: "APPROVED",
        baselineViews: 1200,
        finalViews: null,
        payoutSantim: 0,
        approvedAt: new Date("2026-11-21T08:00:00Z"),
        submittedAt: new Date("2026-11-21T07:00:00Z"),
      },
    ],
    ledgerEntries: [{ entryType: "BRAND_DEPOSIT", amountSantim: 500000 }],
  });

  assert.equal(report.metrics.totalApprovedClips, 1);
  assert.equal(report.metrics.activeCreators, 1);
  assert.equal(report.metrics.totalVerifiedViews, 0);
  assert.equal(report.financials.unspentRefundSantim, null);
  assert.equal(report.financials.isSettled, false);
});

test("public report recognizes Brand Credit campaign funding without calling it a bank deposit", () => {
  const report = buildPublicCampaignReport({
    brandName: "Credit Brand",
    brandWebsite: null,
    title: "Credit-funded campaign",
    type: "UGC",
    status: "LIVE",
    platforms: ["TIKTOK"],
    createdAt: new Date("2026-11-20T00:00:00Z"),
    endsAt: new Date("2026-12-05T00:00:00Z"),
    budgetSantim: 500_000,
    spentSantim: 0,
    platformFeePercent: 0,
    cpmSantim: 4000,
    flatFeeSantim: 0,
    minViews: 500,
    minEtSharePct: 0,
    submissions: [],
    ledgerEntries: [{ entryType: "BRAND_CREDIT", amountSantim: -500_000 }],
  });

  assert.equal(report.financials.depositedSantim, 500_000);
});

