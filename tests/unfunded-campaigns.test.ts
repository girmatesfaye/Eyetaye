import assert from "node:assert/strict";
import test from "node:test";
import {
  computeBrandCampaignFinancials,
  deriveBrandCampaignStage,
} from "../lib/brand/campaigns-math";
import { shouldAutoCreditLeftover } from "../lib/brand/refunds-math";
import { hasActiveUnfundedAccess } from "../lib/brand/unfunded-access-math";
import { computeCampaignSettlement } from "../lib/ledger/settlement";
import { buildPublicCampaignReport } from "../lib/reports/public-report-math";

test("hasActiveUnfundedAccess checks credits and expiry against current time", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const future = new Date("2026-12-31T12:00:00Z");
  const past = new Date("2026-12-01T12:00:00Z");

  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 0, unfundedAccessExpiresAt: null },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 0, unfundedAccessExpiresAt: future },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: -1, unfundedAccessExpiresAt: future },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 2, unfundedAccessExpiresAt: null },
      now,
    ),
    true,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 1, unfundedAccessExpiresAt: future },
      now,
    ),
    true,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 1, unfundedAccessExpiresAt: past },
      now,
    ),
    false,
  );
  assert.equal(
    hasActiveUnfundedAccess(
      { unfundedCampaignCredits: 1, unfundedAccessExpiresAt: now },
      now,
    ),
    false,
  );
});

test("deriveBrandCampaignStage skips AWAITING_DEPOSIT when fundingMode is UNFUNDED", () => {
  assert.equal(deriveBrandCampaignStage("DRAFT", "DRAFT", "UNFUNDED"), "DRAFT");
  assert.equal(deriveBrandCampaignStage("DRAFT", "SUBMITTED", "UNFUNDED"), "SUBMITTED");
  assert.equal(
    deriveBrandCampaignStage("DRAFT", "CHANGES_REQUESTED", "UNFUNDED"),
    "CHANGES_REQUESTED",
  );
  assert.equal(deriveBrandCampaignStage("DRAFT", "REJECTED", "UNFUNDED"), "REJECTED");
  assert.equal(deriveBrandCampaignStage("DRAFT", "APPROVED", "UNFUNDED"), "LIVE");
  assert.equal(deriveBrandCampaignStage("DRAFT", "APPROVED", "PREPAID"), "AWAITING_DEPOSIT");
  assert.equal(deriveBrandCampaignStage("LIVE", "APPROVED", "UNFUNDED"), "LIVE");
  assert.equal(deriveBrandCampaignStage("SETTLING", "APPROVED", "UNFUNDED"), "SETTLING");
  assert.equal(deriveBrandCampaignStage("CLOSED", "APPROVED", "UNFUNDED"), "CLOSED");
});

test("shouldAutoCreditLeftover skips UNFUNDED campaigns even when closed and uncredited", () => {
  const closedAt = new Date("2026-12-10T10:00:00Z");

  assert.equal(
    shouldAutoCreditLeftover({
      closedAt,
      alreadyCredited: false,
      fundingMode: "UNFUNDED",
    }),
    false,
  );

  assert.equal(
    shouldAutoCreditLeftover({
      closedAt,
      alreadyCredited: false,
      fundingMode: "PREPAID",
    }),
    true,
  );
});

test("computeCampaignSettlement with budgetSantim = 0 produces zero payouts, fees, and refunds", () => {
  const result = computeCampaignSettlement(
    {
      budgetSantim: 0,
      platformFeePercent: 10,
      flatFeeSantim: 0,
      cpmSantim: 0,
      minViews: 1_000,
      capPerPostSantim: null,
      capPerCreatorSantim: null,
    },
    [
      {
        id: "sub-1",
        userId: "creator-1",
        baselineViews: 100,
        finalViews: 25_100,
        etSharePct: 80,
        approvedAt: new Date("2026-12-11T10:00:00Z"),
        submittedAt: new Date("2026-12-11T09:00:00Z"),
      },
    ],
  );

  assert.equal(result.maxCreatorSpendSantim, 0);
  assert.equal(result.totalCreatorPayoutSantim, 0);
  assert.equal(result.platformFeeSantim, 0);
  assert.equal(result.totalSpentSantim, 0);
  assert.equal(result.brandRefundSantim, 0);
  assert.equal(result.submissions.length, 1);
  assert.equal(result.submissions[0].countableViews, 25_000);
  assert.equal(result.submissions[0].payoutSantim, 0);
});

test("computeBrandCampaignFinancials and buildPublicCampaignReport handle UNFUNDED zero-budget campaigns", () => {
  const financials = computeBrandCampaignFinancials(0, "KLP-UNFUNDED", [], "CLOSED");
  assert.equal(financials.verifiedFundingSantim, 0);
  assert.equal(financials.depositVerified, true);
  assert.equal(financials.creatorPayoutsSantim, 0);
  assert.equal(financials.platformFeeSantim, 0);
  assert.equal(financials.brandRefundSantim, 0);
  assert.equal(financials.totalSettledSpendSantim, 0);

  const report = buildPublicCampaignReport({
    brandName: "Partner Brand",
    brandWebsite: "https://partner.example.com",
    title: "Unfunded Showcase",
    type: "CLIPPING",
    fundingMode: "UNFUNDED",
    status: "CLOSED",
    platforms: ["TIKTOK"],
    createdAt: new Date("2026-12-01T00:00:00Z"),
    endsAt: new Date("2026-12-15T00:00:00Z"),
    budgetSantim: 0,
    spentSantim: 0,
    platformFeePercent: 0,
    cpmSantim: null,
    flatFeeSantim: 0,
    minViews: 500,
    submissions: [
      {
        id: "sub-u1",
        userId: "user-u1",
        platform: "TIKTOK",
        handle: "@partner_clipper",
        postUrl: "https://www.tiktok.com/@partner_clipper/video/1",
        status: "SETTLED",
        baselineViews: 100,
        finalViews: 5_100,
        payoutSantim: 0,
        approvedAt: new Date("2026-12-02T10:00:00Z"),
        submittedAt: new Date("2026-12-02T09:00:00Z"),
      },
    ],
    ledgerEntries: [],
  });

  assert.equal(report.campaign.fundingMode, "UNFUNDED");
  assert.equal(report.metrics.budgetSantim, 0);
  assert.equal(report.metrics.budgetSpentSantim, 0);
  assert.equal(report.metrics.utilizationPct, 0);
  assert.equal(report.metrics.totalApprovedClips, 1);
  assert.equal(report.metrics.totalVerifiedViews, 5_000);
  assert.equal(report.financials.creatorPayoutsSantim, 0);
  assert.equal(report.financials.platformFeeSantim, 0);
  assert.equal(report.financials.unspentRefundSantim, 0);
  assert.equal(report.financials.depositedSantim, 0);
  assert.equal(report.financials.isSettled, true);
});
