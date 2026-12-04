// Unit tests for live submission view progress and estimated pending earnings math.
import assert from "node:assert/strict";
import test from "node:test";
import { estimateSubmissionEarningsSantim } from "../lib/campaigns/live-stats-math";

test("estimateSubmissionEarningsSantim returns 0 when current views are below minViews", () => {
  const result = estimateSubmissionEarningsSantim({
    baselineViews: 500,
    latestViews: 2_500,
    minViews: 5_000,
    flatFeeSantim: 10_000,
    cpmSantim: 5_000,
    capPerPostSantim: null,
  });

  assert.equal(result.meetsMinViews, false);
  assert.equal(result.viewsRemaining, 2_500);
  assert.equal(result.minViewsProgressPct, 50);
  assert.equal(result.estimatedSantim, 0);
});

test("estimateSubmissionEarningsSantim computes flatFee + CPM on gained views and enforces capPerPostSantim", () => {
  const result = estimateSubmissionEarningsSantim({
    baselineViews: 1_000,
    latestViews: 11_000,
    minViews: 5_000,
    flatFeeSantim: 10_000,
    cpmSantim: 5_000,
    capPerPostSantim: 45_000,
  });

  assert.equal(result.meetsMinViews, true);
  assert.equal(result.gainedViews, 10_000);
  assert.equal(result.minViewsProgressPct, 100);
  assert.equal(result.estimatedSantim, 45_000);
});

