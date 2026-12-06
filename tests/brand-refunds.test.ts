import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateRefundBreakdown,
  shouldAutoCreditLeftover,
} from "../lib/brand/refunds-math";

test("Jami refunds deduct 7% and keep integer santim amounts", () => {
  assert.deepEqual(calculateRefundBreakdown(10_001, "JAMI"), {
    grossSantim: 10_001,
    feeSantim: 700,
    netSantim: 9_301,
    feePct: 7,
  });
});

test("Bank and Brand Credit refunds retain the full amount", () => {
  for (const fundingMethod of ["BANK", "CREDIT"] as const) {
    assert.deepEqual(calculateRefundBreakdown(10_001, fundingMethod), {
      grossSantim: 10_001,
      feeSantim: 0,
      netSantim: 10_001,
      feePct: 0,
    });
  }
});

test("refund breakdown clamps negative gross amounts to zero", () => {
  assert.deepEqual(calculateRefundBreakdown(-1, "JAMI"), {
    grossSantim: 0,
    feeSantim: 0,
    netSantim: 0,
    feePct: 7,
  });
});

test("14-day fallback becomes eligible from the actual close timestamp", () => {
  const closedAt = new Date("2026-11-01T10:00:00Z");
  assert.equal(shouldAutoCreditLeftover({
    closedAt,
    now: new Date("2026-11-15T09:59:59Z"),
    hasRefundRequest: false,
    alreadyCredited: false,
  }), false);
  assert.equal(shouldAutoCreditLeftover({
    closedAt,
    now: new Date("2026-11-15T10:00:00Z"),
    hasRefundRequest: false,
    alreadyCredited: false,
  }), true);
});

test("14-day fallback skips campaigns already requested or credited", () => {
  const params = {
    closedAt: new Date("2026-11-01T10:00:00Z"),
    now: new Date("2026-12-01T10:00:00Z"),
  };
  assert.equal(shouldAutoCreditLeftover({ ...params, hasRefundRequest: true, alreadyCredited: false }), false);
  assert.equal(shouldAutoCreditLeftover({ ...params, hasRefundRequest: false, alreadyCredited: true }), false);
  assert.equal(shouldAutoCreditLeftover({ ...params, hasRefundRequest: false, alreadyCredited: false, closedAt: null }), false);
});