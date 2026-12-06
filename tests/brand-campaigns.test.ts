import assert from "node:assert/strict";
import test from "node:test";
import {
  canBrandEditCampaign,
  canBrandSubmitCampaign,
  computeBrandCampaignFinancials,
  computeBrandSubmissionMetrics,
  deriveBrandCampaignStage,
} from "../lib/brand/campaigns-math";

test("deriveBrandCampaignStage covers all eight brand lifecycle states", () => {
  assert.equal(deriveBrandCampaignStage("DRAFT", "DRAFT"), "DRAFT");
  assert.equal(deriveBrandCampaignStage("DRAFT", "SUBMITTED"), "SUBMITTED");
  assert.equal(deriveBrandCampaignStage("DRAFT", "CHANGES_REQUESTED"), "CHANGES_REQUESTED");
  assert.equal(deriveBrandCampaignStage("DRAFT", "REJECTED"), "REJECTED");
  assert.equal(deriveBrandCampaignStage("DRAFT", "APPROVED"), "AWAITING_DEPOSIT");
  assert.equal(deriveBrandCampaignStage("LIVE", "APPROVED"), "LIVE");
  assert.equal(deriveBrandCampaignStage("SETTLING", "APPROVED"), "SETTLING");
  assert.equal(deriveBrandCampaignStage("CLOSED", "APPROVED"), "CLOSED");
});

test("canBrandEditCampaign and canBrandSubmitCampaign permit only draft and changes-requested drafts", () => {
  assert.equal(canBrandEditCampaign("DRAFT", "DRAFT"), true);
  assert.equal(canBrandEditCampaign("DRAFT", "CHANGES_REQUESTED"), true);
  assert.equal(canBrandSubmitCampaign("DRAFT", "DRAFT"), true);
  assert.equal(canBrandSubmitCampaign("DRAFT", "CHANGES_REQUESTED"), true);

  for (const [status, reviewStatus] of [
    ["DRAFT", "SUBMITTED"],
    ["DRAFT", "APPROVED"],
    ["DRAFT", "REJECTED"],
    ["LIVE", "APPROVED"],
    ["SETTLING", "APPROVED"],
    ["CLOSED", "APPROVED"],
  ] as const) {
    assert.equal(canBrandEditCampaign(status, reviewStatus), false);
    assert.equal(canBrandSubmitCampaign(status, reviewStatus), false);
  }
});

test("computeBrandCampaignFinancials derives funding and settlement from ledger entries", () => {
  const preClose = computeBrandCampaignFinancials(
    500_000,
    "KLP-ABC123",
    [
      { entryType: "BRAND_DEPOSIT", amountSantim: 500_000, depositRefCode: "KLP-ABC123" },
    ],
    "LIVE",
  );
  assert.equal(preClose.verifiedFundingSantim, 500_000);
  assert.equal(preClose.depositVerified, true);
  assert.equal(preClose.brandRefundSantim, null);

  const creditFunded = computeBrandCampaignFinancials(
    500_000,
    "KLP-CREDIT1",
    [{ entryType: "BRAND_CREDIT", amountSantim: -500_000, depositRefCode: null }],
    "LIVE",
  );
  assert.equal(creditFunded.verifiedFundingSantim, 500_000);
  assert.equal(creditFunded.depositVerified, true);

  const closed = computeBrandCampaignFinancials(
    500_000,
    "KLP-ABC123",
    [
      { entryType: "BRAND_DEPOSIT", amountSantim: 500_000, depositRefCode: "KLP-ABC123" },
      { entryType: "CREATOR_EARNING", amountSantim: 300_000, depositRefCode: null },
      { entryType: "PLATFORM_FEE", amountSantim: 30_000, depositRefCode: null },
      { entryType: "BRAND_REFUND", amountSantim: -170_000, depositRefCode: null },
    ],
    "CLOSED",
  );
  assert.equal(closed.creatorPayoutsSantim, 300_000);
  assert.equal(closed.platformFeeSantim, 30_000);
  assert.equal(closed.brandRefundSantim, 170_000);
  assert.equal(closed.totalSettledSpendSantim, 330_000);
});

test("computeBrandSubmissionMetrics aggregates approved/settled views and active creators", () => {
  const metrics = computeBrandSubmissionMetrics([
    { userId: "u1", status: "PENDING_REVIEW", baselineViews: 100, finalViews: 500 },
    { userId: "u2", status: "REJECTED", baselineViews: 50, finalViews: 200 },
    { userId: "u3", status: "APPROVED", baselineViews: 100, finalViews: 1_500 },
    { userId: "u3", status: "SETTLED", baselineViews: 200, finalViews: 1_200 },
    { userId: "u4", status: "SETTLED", baselineViews: 500, finalViews: 400 },
  ]);

  assert.equal(metrics.totalSubmissions, 5);
  assert.equal(metrics.approvedSubmissions, 3);
  assert.equal(metrics.activeCreators, 2);
  assert.equal(metrics.verifiedViews, 2_400);
});

